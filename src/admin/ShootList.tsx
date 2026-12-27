import { useState } from 'react'
import { SECTION_TITLES } from '../main/content'
import { shootId } from './develop'
import { Picture, count, moved, withShoots, type Edit, type Site } from './shared'

export function ShootList({ site, edit }: { site: Site; edit: Edit }) {
  const { shoots } = site.content
  const [drag, setDrag] = useState(-1)
  const [over, setOver] = useState(-1)

  const add = () => {
    const id = shootId('New shoot', (x) => shoots.some((s) => s.id === x))
    edit('', (s) => withShoots(s, [{ id, title: 'New shoot', section: 'portraits', photos: [] }, ...s.content.shoots]))
    window.location.hash = `shoot/${id}`
  }
  const move = (from: number, to: number) => edit('', (s) => withShoots(s, moved(s.content.shoots, from, to)))

  return (
    <>
      <div className="head">
        <h1>Shoots</h1>
        <button type="button" className="solid" onClick={add}>New shoot</button>
      </div>
      <p className="hint">The dial on the camera goes through them in this order. The first one is what visitors see first.</p>
      <ol className="shoots">
        {shoots.map((s, i) => (
          <li
            key={s.id}
            className={`${drag === i ? 'held' : ''}${over === i && drag !== i ? (drag < i ? ' after' : ' before') : ''}`}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.effectAllowed = 'move'
              e.dataTransfer.setData('text/plain', s.title)
              setDrag(i)
            }}
            onDragOver={(e) => {
              if (drag < 0) return
              e.preventDefault()
              setOver(i)
            }}
            onDrop={(e) => {
              e.preventDefault()
              if (drag >= 0) move(drag, i)
            }}
            onDragEnd={() => (setDrag(-1), setOver(-1))}
          >
            <a href={`#shoot/${s.id}`} draggable={false}>
              <span className="shoot-name">
                <strong>{s.title}</strong>
                <span>{SECTION_TITLES[s.section]}, {s.photos.length ? count(s.photos.length) : 'no photos yet, so it is not on the site'}</span>
              </span>
              <span className="film">
                {s.photos.slice(0, 8).map((id) => (
                  <Picture key={id} id={id} style={{ objectPosition: `50% ${site.photos[id].f * 100}%` }} />
                ))}
              </span>
            </a>
            <span className="moves">
              <button type="button" onClick={() => move(i, i - 1)} disabled={i === 0} aria-label={`Move ${s.title} up`}><Arrow turn={0} /></button>
              <button type="button" onClick={() => move(i, i + 1)} disabled={i === shoots.length - 1} aria-label={`Move ${s.title} down`}><Arrow turn={180} /></button>
            </span>
          </li>
        ))}
      </ol>
    </>
  )
}

const Arrow = ({ turn }: { turn: number }) => (
  <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden style={{ transform: `rotate(${turn}deg)` }}>
    <path d="M10 16V4M4.5 9.5L10 4L15.5 9.5" fill="none" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)
