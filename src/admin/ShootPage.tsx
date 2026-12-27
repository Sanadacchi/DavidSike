import { useEffect, useRef, useState, type DragEvent, type MouseEvent } from 'react'
import { MENU_SIZE, PHOTO_SECTIONS, SECTION_TITLES, menuPhotos, type PhotoSection, type ShootData } from '../main/content'
import { Picture, count, moved, withShoot, withShoots, without, type Edit, type Site } from './shared'

type Props = { shoot: ShootData; site: Site; edit: Edit; reading: boolean; onFiles: (f: File[]) => void }

const hasFiles = (e: DragEvent) => e.dataTransfer.types.includes('Files')

export function ShootPage({ shoot, site, edit, reading, onFiles }: Props) {
  const file = useRef<HTMLInputElement>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [drag, setDrag] = useState(-1)
  const [over, setOver] = useState(-1)
  const [dropping, setDropping] = useState(false)
  const menu = menuPhotos(site.content, shoot.section)
  const at = openId ? shoot.photos.indexOf(openId) : -1

  const remove = () => {
    if (shoot.photos.length && !window.confirm(`Remove ${shoot.title} and its ${count(shoot.photos.length)} from the site?`)) return
    edit('', (s) => ({ ...withShoots(s, s.content.shoots.filter((x) => x.id !== shoot.id)), photos: without(s.photos, shoot.photos) }))
    window.location.hash = ''
  }
  const move = (from: number, to: number) => edit('', (s) => withShoot(s, shoot.id, (x) => ({ ...x, photos: moved(x.photos, from, to) })))

  return (
    <div
      className={`shoot${dropping ? ' dropping' : ''}`}
      onDragOver={(e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        setDropping(true)
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropping(false)
      }}
      onDrop={(e) => {
        if (!hasFiles(e)) return
        e.preventDefault()
        setDropping(false)
        onFiles([...e.dataTransfer.files])
      }}
    >
      <a className="back" href="#">All shoots</a>
      <div className="shoot-head">
        <label className="title">
          <span>Name</span>
          <input
            value={shoot.title}
            maxLength={60}
            onFocus={(e) => shoot.title === 'New shoot' && e.target.select()}
            onChange={(e) => edit(`title ${shoot.id}`, (s) => withShoot(s, shoot.id, (x) => ({ ...x, title: e.target.value })))}
          />
        </label>
        <label>
          <span>Section</span>
          <select value={shoot.section} onChange={(e) => edit('', (s) => withShoot(s, shoot.id, (x) => ({ ...x, section: e.target.value as PhotoSection })))}>
            {PHOTO_SECTIONS.map((k) => <option key={k} value={k}>{SECTION_TITLES[k]}</option>)}
          </select>
        </label>
        <button type="button" className="solid" disabled={reading} onClick={() => file.current?.click()}>Add photos</button>
        <input
          ref={file}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          multiple
          hidden
          onChange={(e) => {
            onFiles([...(e.target.files ?? [])])
            e.target.value = ''
          }}
        />
      </div>

      {shoot.photos.length ? (
        <>
          <p className="hint">Drag to reorder. Open a photo to mark the face, move it or remove it.</p>
          <ol className="sheet">
            {shoot.photos.map((id, i) => (
              <li
                key={id}
                className={`${drag === i ? 'held' : ''}${over === i && drag !== i ? (drag < i ? ' after' : ' before') : ''}`}
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.effectAllowed = 'move'
                  e.dataTransfer.setData('text/plain', id)
                  setDrag(i)
                }}
                onDragOver={(e) => {
                  if (drag < 0) return
                  e.preventDefault()
                  setOver(i)
                }}
                onDrop={(e) => {
                  if (drag < 0) return
                  e.preventDefault()
                  move(drag, i)
                }}
                onDragEnd={() => (setDrag(-1), setOver(-1))}
              >
                <button type="button" onClick={() => setOpenId(id)} aria-label={`Photo ${i + 1}${i === 0 ? ', the cover' : ''}`}>
                  <span className="frame-pic">
                    <Picture id={id} />
                    {i === 0 && <Circle />}
                  </span>
                  <span className="frame-edge"><b>{i + 1}</b><span>{i === 0 ? 'Cover' : ''}{i === 0 && menu.includes(id) ? ', ' : ''}{menu.includes(id) ? 'In menu' : ''}</span></span>
                </button>
              </li>
            ))}
          </ol>
        </>
      ) : (
        <button type="button" className="empty" disabled={reading} onClick={() => file.current?.click()}>
          <strong>Add the first photos</strong>
          <span>Choose them here, or drop them anywhere on this page. Full-size JPGs are fine.</span>
        </button>
      )}

      <button type="button" className="danger" onClick={remove}>Remove this shoot</button>

      {openId && at >= 0 && (
        <PhotoDialog
          key={openId}
          id={openId}
          at={at}
          shoot={shoot}
          site={site}
          edit={edit}
          inMenu={menu.includes(openId)}
          onMove={(to) => move(at, to)}
          onGo={(i) => setOpenId(shoot.photos[i])}
          onClose={() => setOpenId(null)}
        />
      )}
    </div>
  )
}

/** The cover, ringed in grease pencil as on a real contact sheet. */
const Circle = () => (
  <svg className="pencil" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden>
    <path d="M58 5C28 1 5 18 4 48C3 80 24 97 54 96C83 95 97 74 96 46C95 20 76 4 44 7" vectorEffect="non-scaling-stroke" />
  </svg>
)

type DialogProps = {
  id: string
  at: number
  shoot: ShootData
  site: Site
  edit: Edit
  inMenu: boolean
  onMove: (to: number) => void
  onGo: (i: number) => void
  onClose: () => void
}

function PhotoDialog({ id, at, shoot, site, edit, inMenu, onMove, onGo, onClose }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    if (!ref.current?.open) ref.current?.showModal()
  }, [])
  // closing the dialog itself puts the focus back on the photo
  const close = () => ref.current?.close()
  const p = site.photos[id]
  const last = shoot.photos.length - 1
  const others = site.content.shoots.filter((s) => s.id !== shoot.id)

  const focus = (f: number) =>
    edit(`focus ${id}`, (s) => ({ ...s, photos: { ...s.photos, [id]: { ...s.photos[id], f: Math.round(Math.min(1, Math.max(0, f)) * 100) / 100 } } }))
  const mark = (e: MouseEvent<HTMLElement>) => {
    const r = e.currentTarget.getBoundingClientRect()
    focus((e.clientY - r.top) / r.height)
  }
  const showInMenu = () =>
    edit('', (s) => {
      const menu = [id, ...menuPhotos(s.content, shoot.section).filter((x) => x !== id)].slice(0, MENU_SIZE)
      return { ...s, content: { ...s.content, sections: { ...s.content.sections, [shoot.section]: { ...s.content.sections[shoot.section], menu } } } }
    })
  const remove = () => {
    edit('', (s) => ({ ...withShoot(s, shoot.id, (x) => ({ ...x, photos: x.photos.filter((y) => y !== id) })), photos: without(s.photos, [id]) }))
    onClose()
  }
  const sendTo = (to: string) => {
    edit('', (s) => withShoot(withShoot(s, shoot.id, (x) => ({ ...x, photos: x.photos.filter((y) => y !== id) })), to, (x) => ({ ...x, photos: [...x.photos, id] })))
    onClose()
  }

  // the same crop as the camera screen on the main page, 611 by 411
  const W = 244
  const H = 164
  const k = Math.max(W / p.w, H / p.h)
  const top = Math.min(0, Math.max(H - p.h * k, H * 0.4 - p.f * p.h * k))

  return (
    <dialog ref={ref} className="photo" onClose={onClose} onClick={(e) => e.target === ref.current && close()} aria-label={`Photo ${at + 1} of ${shoot.photos.length}`}>
      <div className="photo-in">
        <div className="photo-view">
          <div className="photo-mark" style={{ '--ar': p.w / p.h } as React.CSSProperties} onClick={mark}>
            <Picture id={id} size="photo" />
            <span className="mark-line" style={{ top: `${p.f * 100}%` }} />
          </div>
        </div>
        <div className="photo-side">
          <div className="photo-top">
            <h2>{at + 1} / {shoot.photos.length}</h2>
            <button type="button" className="plain" onClick={close}>Close</button>
          </div>
          <p className="photo-exif">{[p.shutter, p.aperture, p.iso && `ISO ${p.iso}`, p.lens].filter(Boolean).join('  ') || 'No camera settings in this file'}</p>

          <label className="field">
            <span>Face height</span>
            <input type="range" min={0} max={100} value={Math.round(p.f * 100)} onChange={(e) => focus(Number(e.target.value) / 100)} />
          </label>
          <div className="crop" style={{ width: W, height: H }}>
            <Picture id={id} size="photo" style={{ width: p.w * k, height: p.h * k, left: (W - p.w * k) / 2, top }} />
          </div>
          <p className="hint">Click the face in the photo. This is how the camera screen will crop it.</p>

          <div className="photo-do">
            <button type="button" onClick={() => onGo(at - 1)} disabled={at === 0}>Previous</button>
            <button type="button" onClick={() => onGo(at + 1)} disabled={at === last}>Next</button>
            <button type="button" onClick={() => onMove(at - 1)} disabled={at === 0}>Move earlier</button>
            <button type="button" onClick={() => onMove(at + 1)} disabled={at === last}>Move later</button>
            <button type="button" onClick={() => onMove(0)} disabled={at === 0}>Make cover</button>
            <button type="button" onClick={showInMenu} disabled={inMenu} title={`The menu shows ${MENU_SIZE} photos for ${SECTION_TITLES[shoot.section]}. The last one makes room.`}>{inMenu ? 'In menu' : 'Show in menu'}</button>
          </div>
          {others.length > 0 && (
            <label className="field">
              <span>Move to another shoot</span>
              <select value="" onChange={(e) => sendTo(e.target.value)}>
                <option value="" disabled>Choose a shoot</option>
                {others.map((s) => <option key={s.id} value={s.id}>{s.title}</option>)}
              </select>
            </label>
          )}
          <button type="button" className="danger" onClick={remove}>Remove photo</button>
        </div>
      </div>
    </dialog>
  )
}
