/*
 * Cuts the straight-on render of the R50's back into the parts the upright
 * (phone) camera is put together from, so both cameras share the same light.
 * Run with: node scripts/tall-camera.mjs
 */
import sharp from 'sharp'

const SRC = 'design/r50-back-cutout.png'
const OUT = 'public/main'
const K = 1.32 // the numbers below were read off a 2000px wide copy
const box = (x0, y0, x1, y1) => ({ left: Math.round(x0 * K), top: Math.round(y0 * K), width: Math.round((x1 - x0) * K), height: Math.round((y1 - y0) * K) })
const save = (img, name) => img.webp({ quality: 92, alphaQuality: 100 }).toFile(`${OUT}/${name}.webp`)

// viewfinder, shoulders and top buttons
await save(sharp(SRC).extract(box(90, 45, 1910, 482)), 'tall-top')

// the frame round the screen, stretched to any height as a border image
const screen = box(160, 474, 1379, 1316)
const hole = box(223, 530, 1314, 1258)
await save(
  sharp(SRC).extract(screen).composite([{
    input: { create: { width: hole.width, height: hole.height, channels: 4, background: '#040405' } },
    left: hole.left - screen.left,
    top: hole.top - screen.top,
  }]),
  'tall-screen',
)

// the lower body: the clean right corner, mirrored for the left
const corner = await sharp(SRC).extract(box(1760, 1180, 1886, 1392)).png().toBuffer()
const m = await sharp(corner).metadata()
await save(
  sharp({ create: { width: m.width * 2, height: m.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } }).composite([
    { input: await sharp(corner).flop().toBuffer(), left: 0, top: 0 },
    { input: corner, left: m.width, top: 0 },
  ]),
  'tall-body',
)

// dial and buttons, faded into the body at their edges
const round = async (cx, cy, r, soft, name) => {
  const b = box(cx - r, cy - r, cx + r, cy + r)
  const s = b.width
  const mask = Buffer.from(`<svg width="${s}" height="${b.height}"><radialGradient id="g"><stop offset="${soft}" stop-color="#fff"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></radialGradient><rect width="100%" height="100%" fill="url(#g)"/></svg>`)
  await save(sharp(await sharp(SRC).extract(b).ensureAlpha().composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer()), name)
}
await round(1560.6, 810.6, 180, 0.955, 'tall-dial')
await round(1472, 1097, 58, 0.84, 'tall-play')
await round(1697, 1097, 58, 0.84, 'tall-q')
