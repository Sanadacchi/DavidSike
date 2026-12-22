import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { src, type Photo } from './shoots'

export type Box = { w: number; h: number }
export type Fit = 'cover' | 'auto' | 'contain'

/**
 * Where a photo sits in a box. `auto` fills the box with upright photos and
 * shows a photo whole when filling the box would cut too much of it away.
 */
function place(p: Photo, box: Box, fit: Fit, focus = p.f): CSSProperties {
  const ar = p.w / p.h
  const off = ar / (box.w / box.h)
  const whole = fit === 'contain' || (fit === 'auto' && (off > 1.35 || off < 0.74))
  const s = whole ? Math.min(box.w / p.w, box.h / p.h) : Math.max(box.w / p.w, box.h / p.h)
  const w = p.w * s
  const h = p.h * s
  const left = (box.w - w) / 2
  // keep the face about two fifths of the way down
  const top = whole ? (box.h - h) / 2 : Math.min(0, Math.max(box.h - h, box.h * 0.4 - focus * h))
  return { left, top, width: w, height: h }
}

type Layer = { key: number; photo: Photo; dir: number; ready: boolean }

/**
 * The picture on the camera screen. A new photo waits until it is decoded,
 * then wipes over the old one, so there is never an empty frame.
 */
export function Frame({ photo, dir, box, fit, film }: { photo: Photo; dir: number; box: Box; fit: Fit; film: boolean }) {
  const n = useRef(0)
  const [layers, setLayers] = useState<Layer[]>([{ key: 0, photo, dir: 0, ready: true }])
  const last = useRef(photo.id)

  useLayoutEffect(() => {
    if (last.current === photo.id) return
    last.current = photo.id
    const key = ++n.current
    let live = true
    const img = new Image()
    img.src = src(photo)
    const show = () => {
      if (!live) return
      setLayers((ls) => [...ls.slice(-1), { key, photo, dir, ready: true }])
    }
    img.decode().then(show, show)
    return () => {
      live = false
      // a quick second turn replaced this one before it arrived
      if (last.current === photo.id) last.current = ''
    }
  }, [photo, dir])

  // drop the covered photo once the wipe is over
  useEffect(() => {
    if (layers.length < 2) return
    const t = setTimeout(() => setLayers((ls) => ls.slice(-1)), 700)
    return () => clearTimeout(t)
  }, [layers])

  return (
    <div className="frame" style={{ width: box.w, height: box.h }}>
      {layers.map((l) => {
        const at = place(l.photo, box, fit)
        const from = place(l.photo, box, fit, Math.min(1, l.photo.f + 0.5))
        const drift = film ? ({ '--from': `${(from.top as number) - (at.top as number)}px` } as CSSProperties) : undefined
        return (
          <div key={l.key} className={`frame-layer${l.dir > 0 ? ' next' : l.dir < 0 ? ' prev' : ''}`}>
            <img className={film ? 'drift' : undefined} src={src(l.photo)} alt="" draggable={false} style={{ ...at, ...drift }} />
          </div>
        )
      })}
    </div>
  )
}
