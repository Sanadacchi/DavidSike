import type { NameLayout } from './NameStage'

/**
 * Draws the name exactly as the DOM laid it out (viewport coordinates),
 * mapped into a target rectangle of a 2D canvas.
 */
export function drawName(
  ctx: CanvasRenderingContext2D,
  layout: NameLayout,
  vw: number,
  vh: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
  color = '#0b0b0c',
) {
  const sx = dw / vw
  const sy = dh / vh
  ctx.save()
  ctx.translate(dx, dy)
  ctx.scale(sx, sy)
  ctx.fillStyle = color
  ctx.font = `${layout.weight} ${layout.fs}px ${layout.family}`
  ctx.textBaseline = 'alphabetic'
  ctx.textAlign = 'center'
  const m = ctx.measureText('David')
  const A = m.fontBoundingBoxAscent || layout.fs * 0.9
  const D = m.fontBoundingBoxDescent || layout.fs * 0.25
  // canvas can't set the "opsz" axis the page uses, so the display cut's
  // hairlines come out too thin: a hairline stroke brings them back
  ctx.strokeStyle = color
  ctx.lineWidth = layout.fs * 0.011
  ctx.lineJoin = 'round'
  for (const l of layout.letters) {
    const base = l.y + (l.h - (A + D)) / 2 + A
    ctx.fillText(l.ch, l.x + l.w / 2, base)
    ctx.strokeText(l.ch, l.x + l.w / 2, base)
  }
  ctx.restore()
}

/** Film grain + gentle vignette, the look of a print. */
let grainTile: HTMLCanvasElement | null = null
/** A 256px tile of mid-grey noise: tiled with "overlay" it adds grain without a per-pixel pass. */
function getGrainTile() {
  if (grainTile) return grainTile
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const g = c.getContext('2d')!
  const img = g.createImageData(256, 256)
  const d = img.data
  for (let i = 0; i < d.length; i += 4) {
    const v = 128 + (Math.random() - 0.5) * 255
    d[i] = d[i + 1] = d[i + 2] = v
    d[i + 3] = 255
  }
  g.putImageData(img, 0, 0)
  grainTile = c
  return c
}

export function grain(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, amount = 14) {
  const pat = ctx.createPattern(getGrainTile(), 'repeat')
  if (!pat) return
  ctx.save()
  ctx.globalCompositeOperation = 'overlay'
  // overlay on near-white paper moves values by a few levels, as the old ±amount/2 did
  ctx.globalAlpha = Math.min(1, amount / 12)
  ctx.fillStyle = pat
  ctx.fillRect(x, y, w, h)
  ctx.restore()
}

export function vignette(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, strength = 0.18) {
  const g = ctx.createRadialGradient(x + w / 2, y + h / 2, Math.min(w, h) * 0.5, x + w / 2, y + h / 2, Math.hypot(w, h) * 0.62)
  g.addColorStop(0, 'rgba(0,0,0,0)')
  g.addColorStop(1, `rgba(20,16,10,${strength})`)
  ctx.fillStyle = g
  ctx.fillRect(x, y, w, h)
}
