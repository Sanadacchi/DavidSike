import exifr from 'exifr'
import type { PhotoData } from '../main/content'

/*
 * Does in the browser what scripts/photos.mjs does on the computer: a 1600px copy,
 * a small thumbnail, the camera settings and a histogram. The original never
 * leaves David's phone or laptop, and the copies carry no location data.
 */

export type Developed = { data: PhotoData; photo: Blob; thumb: Blob }

const BINS = 32

function draw(from: CanvasImageSource, w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(w))
  c.height = Math.max(1, Math.round(h))
  const g = c.getContext('2d', { willReadFrequently: true })
  if (!g) throw new Error('no canvas')
  g.imageSmoothingQuality = 'high'
  g.drawImage(from, 0, 0, c.width, c.height)
  return c
}

/** Halves the size until it is close, which keeps fine detail clean. */
function shrink(from: HTMLCanvasElement, scale: number) {
  const w = from.width * scale
  const h = from.height * scale
  let c = from
  while (c.width / 2 > w) c = draw(c, c.width / 2, c.height / 2)
  return c.width === Math.round(w) ? c : draw(c, w, h)
}

async function webp(c: HTMLCanvasElement, quality: number): Promise<Blob> {
  const blob = await new Promise<Blob | null>((r) => c.toBlob(r, 'image/webp', quality))
  if (blob?.type === 'image/webp') return blob
  // Safari cannot write WebP by itself
  const { default: encode } = await import('@jsquash/webp/encode')
  const px = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
  return new Blob([await encode(px, { quality: quality * 100 })], { type: 'image/webp' })
}

function histogram(c: HTMLCanvasElement) {
  const { data } = c.getContext('2d')!.getImageData(0, 0, c.width, c.height)
  const h = [0, 1, 2].map(() => new Array<number>(BINS).fill(0))
  for (let i = 0; i < data.length; i += 4) for (let k = 0; k < 3; k++) h[k][data[i + k] >> 3]++
  // the same scale as scripts/photos.mjs
  const top = h.flat().sort((a, b) => b - a)[8] || 1
  return h.map((ch) => ch.map((v) => Math.round(Math.min(1, Math.pow(v / top, 0.85)) * 100)))
}

export async function develop(file: File): Promise<Developed> {
  const [bitmap, e] = await Promise.all([
    createImageBitmap(file, { imageOrientation: 'from-image' }),
    exifr.parse(file, ['ExposureTime', 'FNumber', 'ISO', 'FocalLength']).catch(() => null),
  ])
  const long = Math.max(bitmap.width, bitmap.height)
  // phones refuse very large canvases, so the first step already comes down
  const first = Math.min(1, 3200 / long)
  const full = draw(bitmap, bitmap.width * first, bitmap.height * first)
  bitmap.close()
  const big = shrink(full, Math.min(1, 1600 / Math.max(full.width, full.height)))
  const small = shrink(big, Math.min(1, 320 / Math.min(big.width, big.height)))
  const t = e?.ExposureTime
  return {
    photo: await webp(big, 0.82),
    thumb: await webp(small, 0.78),
    data: {
      w: big.width,
      h: big.height,
      f: 0.22,
      shutter: t ? (t < 1 ? `1/${Math.round(1 / t)}` : `${t}s`) : null,
      aperture: e?.FNumber ? `F${+e.FNumber.toFixed(1)}` : null,
      iso: e?.ISO ? String(e.ISO) : null,
      lens: e?.FocalLength ? `${Math.round(e.FocalLength)} mm` : null,
      hist: histogram(shrink(big, Math.min(1, 500 / Math.max(big.width, big.height)))),
    },
  }
}

export const base64 = (b: Blob) =>
  new Promise<string>((ok, no) => {
    const r = new FileReader()
    r.onload = () => ok(String(r.result).split(',')[1])
    r.onerror = no
    r.readAsDataURL(b)
  })

const slug = (s: string) => s.normalize('NFKD').replace(/[^A-Za-z0-9_-]+/g, '-').replace(/-+/g, '-').replace(/^[-_]+|-+$/g, '')

/** A free name. "-t" at the end is how thumbnails are named, so a photo cannot end that way. */
export function photoId(name: string, taken: (id: string) => boolean) {
  const base = (slug(name.replace(/\.[^.]+$/, '')).slice(0, 60) || 'photo').replace(/-t$/i, '-photo')
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`
    if (!taken(id)) return id
  }
}

export function shootId(title: string, taken: (id: string) => boolean) {
  const base = slug(title).toLowerCase().replace(/_/g, '-').slice(0, 50) || 'shoot'
  for (let n = 1; ; n++) {
    const id = n === 1 ? base : `${base}-${n}`
    if (!taken(id)) return id
  }
}
