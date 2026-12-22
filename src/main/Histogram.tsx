import type { CSSProperties } from 'react'
import type { Photo } from './shoots'

const COLOURS = ['#ff5a4a', '#5bd67a', '#5a8cff']

const line = (bars: number[]) =>
  `M0.75 150${bars.map((v, i) => `L${0.75 + i * 16} ${(150 - v * 1.32).toFixed(1)}`).join('')}V150H0.75Z`

/** The photo's own histogram, measured from the file by scripts/photos.mjs. */
export function Histogram({ photo }: { photo: Photo }) {
  return (
    <svg className="histogram" viewBox="0 0 497.5 150.75" aria-hidden>
      <path d="M1.25 0.5H496.25V149.5H1.25V0.5Z" fill="none" stroke="#fff" strokeOpacity="0.22" />
      {photo.hist.map((bars, i) => {
        const d = line(bars)
        return <path key={i} d={d} style={{ d: `path("${d}")` } as CSSProperties} fill={COLOURS[i]} fillOpacity="0.34" stroke={COLOURS[i]} strokeWidth="1.5" />
      })}
    </svg>
  )
}
