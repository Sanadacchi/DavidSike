/*
 * Turns David's originals into what the site serves:
 *   public/photos/<id>.webp    1600px on the long edge
 *   public/photos/<id>-t.webp  small thumbnail
 *   src/main/photos.json       size, focus point, EXIF and a real RGB histogram
 *
 * Run with: npm run photos   (add --force to redo files that already exist)
 *
 * Photos added in the admin panel have no original here. Their entries stay as
 * they are, and so do focus points that were changed in the panel.
 */
import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import exifr from 'exifr'

const SRC = 'photos-original'
const OUT = 'public/photos'
const BINS = 32
const force = process.argv.includes('--force')

// where the face (or the point of the picture) is, as a fraction of the height
const FOCUS = {
  IMG_2946: 0.36, IMG_2982: 0.32, IMG_3029: 0.16, IMG_3034: 0.17, IMG_3035: 0.17, IMG_3038: 0.17, IMG_3043: 0.18,
  IMG_3068: 0.25, IMG_3086: 0.32, IMG_2539: 0.18, IMG_2554: 0.25, IMG_2558: 0.25, IMG_2571: 0.4, IMG_2645: 0.16,
  IMG_2675: 0.25, IMG_2680: 0.3, IMG_2715: 0.26, IMG_2819: 0.14, IMG_2835: 0.38, IMG_2842: 0.36, IMG_2852: 0.27,
  IMG_2868: 0.16, IMG_2891: 0.36, '20250927_221258': 0.32, DSC01831: 0.4, DSC01839: 0.3, DSC01841: 0.32,
  DSC01842: 0.3, DSC01843: 0.3, DSC01846: 0.3, DSC01901: 0.42, DSC01904: 0.35, DSC01910: 0.36, DSC01948: 0.32,
  DSC02007: 0.32, DSC02014: 0.28, DSC02208: 0.32, DSC02224: 0.29, IMG_3580: 0.3, IMG_3598: 0.34, IMG_3659: 0.32,
  IMG_3719: 0.27, IMG_3761: 0.27, IMG_3821: 0.36, IMG_3876: 0.3, IMG_3900: 0.28, IMG_9554: 0.28, IMG_9590: 0.3,
  IMG_9638: 0.41, IMG_3892: 0.28, IMG_9854: 0.3, IMG_9857: 0.36, IMG_9859: 0.38,
}

const idOf = (file) =>
  path.basename(file).replace(/\.jpe?g$/i, '').replace('-Enhanced-NR', '').trim().replace(/\s+/g, '-')

async function histogram(file) {
  const { data, info } = await sharp(file).rotate().toColourspace('srgb').removeAlpha()
    .resize(500, 500, { fit: 'inside' }).raw().toBuffer({ resolveWithObject: true })
  const h = [0, 1, 2].map(() => new Array(BINS).fill(0))
  for (let i = 0; i < data.length; i += info.channels) for (let c = 0; c < 3; c++) h[c][data[i + c] >> 3]++
  // One scale for all channels. Clip the tallest bars, as a camera does, so one
  // flat background cannot squash everything else.
  const all = h.flat().sort((a, b) => b - a)
  const top = all[8] || 1
  return h.map((ch) => ch.map((v) => Math.round(Math.min(1, Math.pow(v / top, 0.85)) * 100)))
}

fs.mkdirSync(OUT, { recursive: true })
const files = fs.readdirSync(SRC, { recursive: true }).map(String).filter((f) => /\.jpe?g$/i.test(f)).sort()
const DB = 'src/main/photos.json'
const old = fs.existsSync(DB) ? JSON.parse(fs.readFileSync(DB, 'utf8')) : {}
const db = { ...old }
let bytes = 0
for (const rel of files) {
  if (/\(1\)\.jpg$/i.test(rel)) continue // an exact duplicate
  const file = path.join(SRC, rel)
  const id = idOf(rel)
  const big = path.join(OUT, `${id}.webp`)
  const small = path.join(OUT, `${id}-t.webp`)
  if (force || !fs.existsSync(big)) await sharp(file).rotate().resize(1600, 1600, { fit: 'inside' }).webp({ quality: 82, effort: 5 }).toFile(big)
  if (force || !fs.existsSync(small)) await sharp(file).rotate().resize(320, 320, { fit: 'outside' }).webp({ quality: 78 }).toFile(small)
  const m = await sharp(big).metadata()
  const e = (await exifr.parse(file, ['ExposureTime', 'FNumber', 'ISO', 'FocalLength']).catch(() => null)) ?? {}
  const t = e.ExposureTime
  db[id] = {
    w: m.width,
    h: m.height,
    f: old[id]?.f ?? FOCUS[id] ?? 0.22,
    shutter: t ? (t < 1 ? `1/${Math.round(1 / t)}` : `${t}s`) : null,
    aperture: e.FNumber ? `F${+e.FNumber.toFixed(1)}` : null,
    iso: e.ISO ? String(e.ISO) : null,
    lens: e.FocalLength ? `${Math.round(e.FocalLength)} mm` : null,
    hist: await histogram(file),
  }
  bytes += fs.statSync(big).size + fs.statSync(small).size
}
fs.writeFileSync(DB, JSON.stringify(db).replace(/("[^"]+":\{"w")/g, '\n$1') + '\n')
console.log(`${Object.keys(db).length} photos, ${(bytes / 1e6).toFixed(1)} MB`)
