import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import gsap from 'gsap'
import { FitText } from './FitText'
import { Frame } from './Frame'
import { Histogram } from './Histogram'
import { ModeDial } from './ModeDial'
import { camera, sheet, useLayout } from './layout'
import { SECTIONS, SHOOTS, sectionIndex, src, thumb, type Photo } from './shoots'
import { useTurn, useWheelStep } from './useTurn'
import './main.css'

type View = 'camera' | 'playback' | 'menu'
type At = { shoot: number; photo: number; dir: number }

const FILM_MS = 1700
const wrap = (n: number, m: number) => ((n % m) + m) % m
const hit = (x: number, y: number, r: number): CSSProperties => ({ left: x - r, top: y - r, width: r * 2, height: r * 2 })
const exif = (p: Photo) => [p.shutter, p.aperture, p.iso && `ISO ${p.iso}`].filter(Boolean).join('   ')

/** The address says where you are, so Back and shared links work. */
function readHash(): { view: View; shoot?: number; section?: number } {
  const h = window.location.hash.slice(1)
  if (h.startsWith('menu')) {
    const i = SECTIONS.findIndex((s) => s.id === h.split('/')[1])
    return { view: 'menu', section: i < 0 ? undefined : i }
  }
  const i = SHOOTS.findIndex((s) => `shoot/${s.id}` === h)
  return i < 0 ? { view: 'camera' } : { view: 'playback', shoot: i }
}

const go = (hash: string) => {
  if (hash) window.location.hash = hash
  else if (window.location.hash) {
    window.history.pushState(null, '', window.location.pathname + window.location.search)
    window.dispatchEvent(new HashChangeEvent('hashchange'))
  }
}

type Props = {
  /** false while the intro is still playing on top */
  entered: boolean
  onReplay: () => void
}

export default function MainPage({ entered, onReplay }: Props) {
  const l = useLayout()
  const root = useRef<HTMLElement>(null)
  const ring = useRef<HTMLDivElement>(null)
  const ringRot = useRef({ v: 0 })

  const [start] = useState(readHash)
  const [view, setView] = useState<View>(start.view)
  const [at, setAt] = useState<At>({ shoot: start.shoot ?? 0, photo: 0, dir: 0 })
  const [section, setSection] = useState(start.section ?? 0)
  const [film, setFilm] = useState(false)
  const [notes, setNotes] = useState(true)
  const [full, setFull] = useState(false)

  const shoot = SHOOTS[at.shoot]
  const photo = shoot.photos[at.photo]
  const count = shoot.photos.length
  const sec = SECTIONS[section]
  const inPlayback = view === 'playback'
  const zoomed = inPlayback && !l.sheet

  /* moving between views ------------------------------------------------ */

  useEffect(() => {
    const on = () => {
      const h = readHash()
      setView(h.view)
      setFilm(false)
      setFull(false)
      if (h.section !== undefined) setSection(h.section)
      const s = h.shoot
      if (s !== undefined) setAt((a) => (a.shoot === s ? a : { shoot: s, photo: 0, dir: 0 }))
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  const open = (s = at.shoot, p = s === at.shoot ? at.photo : 0) => {
    setAt({ shoot: s, photo: p, dir: 0 })
    go(`shoot/${SHOOTS[s].id}`)
  }
  const openMenu = (i = sectionIndex(shoot.section)) => {
    setSection(i)
    go(`menu/${SECTIONS[i].id}`)
  }
  const openSection = () => {
    const i = SHOOTS.findIndex((s) => s.section === sec.id)
    if (i >= 0) open(i, 0)
  }
  const chooseSection = useCallback((i: number) => {
    setSection(i)
    window.history.replaceState(null, '', `#menu/${SECTIONS[i].id}`)
  }, [])

  /* turning --------------------------------------------------------------- */

  const step = (dir: 1 | -1) => {
    setFilm(false)
    if (view === 'menu') return chooseSection(wrap(section + dir, SECTIONS.length))
    if (view === 'camera') return setAt({ shoot: wrap(at.shoot + dir, SHOOTS.length), photo: 0, dir })
    const p = at.photo + dir
    if (p >= 0 && p < count) return setAt({ ...at, photo: p, dir })
    // past either end, carry on into the next shoot
    const s = wrap(at.shoot + dir, SHOOTS.length)
    setAt({ shoot: s, photo: dir > 0 ? 0 : SHOOTS[s].photos.length - 1, dir })
    window.history.replaceState(null, '', `#shoot/${SHOOTS[s].id}`)
  }

  const turnRing = (v: number) => {
    const el = ring.current
    if (!el) return
    ringRot.current.v = v
    el.style.transform = `rotate(${v}deg)`
  }
  const grabRing = () => {
    gsap.killTweensOf([ring.current, ringRot.current])
    gsap.set(ring.current, { opacity: 1 })
  }
  // the ring turns, then the still one takes over so the lighting is right at rest
  const spinRing = (v: number) => {
    grabRing()
    gsap.to(ringRot.current, { v, duration: 0.5, ease: 'power3.out', onUpdate: () => turnRing(ringRot.current.v) })
    gsap.to(ring.current, { opacity: 0, duration: 0.25, delay: 0.4, onComplete: () => turnRing(0) })
  }
  const click = (dir: 1 | -1) => {
    // the dots on the ring line up every quarter turn
    spinRing((Math.round(ringRot.current.v / 90) + dir) * 90)
    step(dir)
  }

  const notch = useRef(0)
  const ringTurn = useTurn({
    onTurn: (d) => {
      grabRing()
      turnRing(ringRot.current.v + d)
      notch.current += d
      if (Math.abs(notch.current) > 60) {
        step(notch.current > 0 ? 1 : -1)
        notch.current = 0
      }
    },
    onEnd: (moved, e) => {
      notch.current = 0
      if (moved) return spinRing(Math.round(ringRot.current.v / 90) * 90)
      const r = e.currentTarget.getBoundingClientRect()
      click(e.clientX > r.left + r.width / 2 ? 1 : -1)
    },
  })

  const turnTo = (dir: 1 | -1) => (view === 'menu' ? step(dir) : click(dir))

  useWheelStep(root, (dir) => {
    if (entered) turnTo(dir)
  })

  const playFilm = () => {
    if (film) return setFilm(false)
    if (at.photo === count - 1) setAt({ ...at, photo: 0, dir: 1 })
    setFilm(true)
  }

  useEffect(() => {
    if (!film) return
    const t = setTimeout(() => {
      if (at.photo < count - 1) return setAt({ ...at, photo: at.photo + 1, dir: 0 })
      setFilm(false)
      if (view === 'camera') setAt({ ...at, photo: 0, dir: 0 })
    }, FILM_MS)
    return () => clearTimeout(t)
  }, [film, at, count, view])

  /* have the next pictures ready before they are asked for ---------------- */

  useEffect(() => {
    if (!entered) return
    const t = setTimeout(() => {
      const near = [
        SHOOTS[wrap(at.shoot + 1, SHOOTS.length)].photos[0],
        SHOOTS[wrap(at.shoot - 1, SHOOTS.length)].photos[0],
        shoot.photos[at.photo + 1],
        shoot.photos[at.photo - 1],
        shoot.photos[at.photo + 2],
      ]
      for (const p of near) if (p) new Image().src = src(p)
    }, 250)
    return () => clearTimeout(t)
  }, [at, shoot, entered])

  // on small windows the thumbnails scroll by hand; keep the current one in view
  const stripRef = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = stripRef.current
    const b = el?.querySelector<HTMLElement>('.on')
    if (!el || !b || !l.sheet || !inPlayback) return
    el.scrollTo({ left: b.offsetLeft - (el.clientWidth - b.offsetWidth) / 2, behavior: 'smooth' })
  }, [at, l.sheet, inPlayback])

  /* keys and swipes ------------------------------------------------------- */

  const toggleFull = () => setFull((f) => !f)
  const set = () => {
    if (view === 'menu') openSection()
    else if (view === 'camera') open()
    else toggleFull()
  }
  const info = () => (inPlayback ? toggleFull() : setNotes((n) => !n))

  const onKey = useRef<(e: KeyboardEvent) => void>(() => {})
  useEffect(() => {
    onKey.current = (e) => {
      if (!entered || e.metaKey || e.ctrlKey || e.altKey) return
      const onButton = document.activeElement instanceof HTMLButtonElement || document.activeElement instanceof HTMLAnchorElement
      const k = e.key.toLowerCase()
      if (k === 'arrowright' || k === 'arrowdown') turnTo(1)
      else if (k === 'arrowleft' || k === 'arrowup') turnTo(-1)
      else if (k === 'escape') full ? setFull(false) : go('')
      else if (k === 'enter' && !onButton) set()
      else if (k === ' ' && !onButton && view !== 'menu') playFilm()
      else if (k === 'm') view === 'menu' ? go('') : openMenu()
      else if (k === 'i' && view !== 'menu') info()
      else return
      e.preventDefault()
    }
  })
  useEffect(() => {
    const on = (e: KeyboardEvent) => onKey.current(e)
    window.addEventListener('keydown', on)
    return () => window.removeEventListener('keydown', on)
  }, [])

  const from = useRef<{ x: number; y: number } | null>(null)
  const swipes = {
    onPointerDown: (e: PointerEvent) => {
      from.current = { x: e.clientX, y: e.clientY }
      e.currentTarget.setPointerCapture(e.pointerId)
    },
    onPointerUp: (e: PointerEvent) => {
      const s = from.current
      from.current = null
      if (!s) return
      const dx = e.clientX - s.x
      const dy = e.clientY - s.y
      if (Math.abs(dx) > 36 && Math.abs(dx) > Math.abs(dy)) click(dx < 0 ? 1 : -1)
      else if (Math.hypot(dx, dy) < 8) set()
    },
    onPointerCancel: () => {
      from.current = null
    },
  }

  /* drawing --------------------------------------------------------------- */

  const cam = camera(l)
  const sh = sheet(l)
  const vars = {
    '--s': l.s,
    '--w': `${l.w}px`,
    '--h': `${l.h}px`,
    '--type': l.type,
    // the menu's mode dial on upright windows: always whole, under the thumbnails
    '--dial': Math.min(0.6, (l.w - 44) / 704, (l.h - 340) / 704),
    // landing to playback is one zoom of the same picture
    '--cam': zoomed ? 'translate(-173px, -406px) scale(1.7027)' : `translate(${cam.x}px, ${cam.y}px)`,
    '--cam-h': `${cam.h}px`,
    '--cam-y': `${cam.y}px`,
    '--photo-w': `${sh.photo.w}px`,
  } as CSSProperties
  const box = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: x, top: y, width: w, height: h })

  const strip = l.sheet ? 0 : Math.max(0, Math.min(at.photo - 2, count - 5))
  const readings = [['Shutter', photo.shutter], ['Aperture', photo.aperture], ['ISO', photo.iso], ['Lens', photo.lens]] as const
  const details = (
    <div className={`details${full ? ' off' : ''}`} inert={!inPlayback || full}>
      <FitText className="pb-title" text={shoot.title} max={l.sheet ? sh.text - 110 : 500} />
      <p className="pb-count">{`${SECTIONS[sectionIndex(shoot.section)].title.toUpperCase()}   ${at.photo + 1} / ${count}`}</p>
      <dl className="pb-exif">
        {readings.map(([k, v]) => (
          <div key={k}><dt>{k}</dt><dd>{v ?? '--'}</dd></div>
        ))}
      </dl>
      <Histogram photo={photo} />
      <div className="strip" ref={stripRef}>
        <div className="strip-track" style={{ transform: `translateX(${-strip * 101}px)` }}>
          {shoot.photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              className={i === at.photo ? 'on' : ''}
              tabIndex={l.sheet || (i >= strip && i < strip + 5) ? 0 : -1}
              aria-label={`Photo ${i + 1} of ${count}`}
              aria-current={i === at.photo}
              onClick={() => {
                setFilm(false)
                setAt({ ...at, photo: i, dir: Math.sign(i - at.photo) })
              }}
            >
              {inPlayback && <img src={thumb(p)} alt="" draggable={false} style={{ objectPosition: `50% ${p.f * 100}%` }} />}
            </button>
          ))}
        </div>
      </div>
      <p className="pb-hint">Turn the dial, or use the arrow keys</p>
      <button className="pb-back" type="button" onClick={() => go('')}>Back</button>
    </div>
  )

  return (
    <main
      ref={root}
      className="r50"
      data-view={view}
      data-tall={l.tall || undefined}
      data-sheet={l.sheet || undefined}
      data-entered={entered || undefined}
      data-words={sec.thumbs.length === 0 || undefined}
      data-notes={notes || undefined}
      data-film={film || undefined}
      style={vars}
      inert={!entered}
    >
      <p className="sr" aria-live="polite">{view === 'menu' ? sec.title : `${shoot.title}, photo ${at.photo + 1} of ${count}`}</p>

      <div className="board">
        <div className="cam-layer" inert={view === 'menu'}>
          <div className="contact-shadow" />
          <div className="cam">
            {l.tall ? (
              <>
                <div className="tall-body" />
                <img className="tall-top" src="/main/tall-top.webp" alt="The back of a Canon EOS R50" draggable={false} />
                <div className="tall-screen" style={{ height: cam.lcd.h + 33 }} />
                <div className="tall-dial" style={{ top: cam.dial.y - 69 }}><div className="ring" ref={ring} /></div>
                <img className="tall-button" style={{ left: cam.play.x - 30, top: cam.play.y - 30 }} src="/main/tall-play.webp" alt="" draggable={false} />
                <img className="tall-button" style={{ left: 390 - cam.play.x - 30, top: cam.play.y - 30 }} src="/main/tall-q.webp" alt="" draggable={false} />
              </>
            ) : (
              <>
                <img className="cam-back" src="/main/r50-back.webp" alt="The back of a Canon EOS R50" draggable={false} />
                <div className="ring" ref={ring} />
              </>
            )}

            <div className="lcd" style={box(cam.lcd.x, cam.lcd.y, cam.lcd.w, cam.lcd.h)}>
              <div className="lcd-photo" {...swipes}>
                <Frame
                  photo={photo}
                  dir={at.dir}
                  box={{ w: zoomed && !full ? 272 : cam.lcd.w, h: cam.lcd.h }}
                  fit={zoomed ? (full ? 'contain' : 'auto') : 'cover'}
                  film={film && !zoomed}
                />
              </div>
              <div className="lcd-home">
                <div className="shade-top" />
                <div className="shade-bottom" />
                <p className="lcd-exif">{exif(photo)}</p>
                <p className="lcd-count">{at.photo + 1} / {count}</p>
                <FitText as="h1" className="lcd-title" text={shoot.title} max={l.tall ? 190 : 400} />
                <p className="lcd-set">{film ? 'Playing' : 'SET to open'}</p>
              </div>
              {!l.sheet && <div className="lcd-playback">{details}</div>}
              <div className="film-bar" style={{ transform: `scaleX(${film ? (at.photo + 1) / count : 0})` }} />
              <div className="lcd-flash" />
            </div>

            <div className="dial-hit" style={l.tall ? box(cam.dial.x - 72, cam.dial.y - 72, 144, 144) : undefined} {...ringTurn} />
            <button className="hit" style={hit(cam.dial.x, cam.dial.y, cam.dial.set)} type="button" onClick={set} aria-label={inPlayback ? 'Set: show the whole photo' : `Set: open ${shoot.title}`} />
            <button className="hit" style={hit(cam.info.x, cam.info.y, l.tall ? 15.5 : 26)} type="button" onClick={info} aria-label={inPlayback ? 'Info: show or hide the details' : 'Info: show or hide the notes'} />
            <button className="hit" style={hit(cam.menu.x, cam.menu.y, l.tall ? 15.5 : 26)} type="button" onClick={() => openMenu()} aria-label="Menu" />
            <button className="hit" style={hit(cam.play.x, cam.play.y, 26)} type="button" onClick={playFilm} aria-label={film ? 'Stop' : 'Play the shoot like a film'} />
            {zoomed && <button className="hit" style={hit(950, 614.5, 26)} type="button" onClick={() => go('')} aria-label="Back to the camera" />}
          </div>

          {!l.tall && (
            <div className="notes" aria-hidden>
              <svg viewBox="0 0 1440 900">
                <g><path pathLength="1" d="M397 262V176H350" /><circle cx="397" cy="262" r="4.5" /></g>
                <g><path pathLength="1" d="M1112 510H1236" /><circle cx="1112" cy="510" r="4.5" /></g>
                <g><path pathLength="1" d="M983 670V850H1006" /><circle cx="983" cy="670" r="4.5" /></g>
              </svg>
              <p style={{ left: 253, top: 158 }}>site menu</p>
              <p style={{ left: 1246, top: 484, lineHeight: 0.92 }}>turn the dial<br />for the next<br />shoot</p>
              <p style={{ left: 1014, top: 834 }}>plays the shoot like a film</p>
            </div>
          )}

          {l.tall && (
            <div className="notes" aria-hidden style={{ left: cam.x, top: cam.y }}>
              <svg viewBox="0 0 390 700">
                <g><path pathLength="1" d="M75.5 66V31H69" /><circle cx="75.5" cy="66" r="2.6" /></g>
                <g><path pathLength="1" d={`M244.5 ${cam.dial.y}H291V${cam.h + 5}`} /><circle cx="244.5" cy={cam.dial.y} r="3" /></g>
                <g><path pathLength="1" d={`M${cam.play.x} ${cam.play.y}V${cam.h + 20}H77`} /><circle cx={cam.play.x} cy={cam.play.y} r="3" /></g>
              </svg>
              <p style={{ left: 7, top: 18 }}>site menu</p>
              <p style={{ left: 222, top: cam.h + 7 }}>turn for the next shoot</p>
              <p style={{ left: 82, top: cam.h + 7 }}>plays like a film</p>
            </div>
          )}
        </div>

        <div className="menu-layer" inert={view !== 'menu'}>
          <ModeDial index={section} active={view === 'menu'} onIndex={chooseSection} onOpen={openSection} />
          <div className="menu-shade-left" />
          <div className="menu-shade-top" />
          <svg className="index-mark" viewBox="0 0 34 34" aria-hidden><path d="M2 2L32 17L2 32V2Z" fill="#ff3b22" /></svg>
          <p className="menu-line" key={sec.id}>{sec.line}</p>
          <FitText className="menu-title" text={sec.title} max={l.tall ? 346 : 566} />
          <div className="menu-thumbs" key={`${sec.id}-thumbs`}>
            {sec.thumbs.map((t) => {
              const p = SHOOTS[t.shoot].photos[t.photo]
              return (
                <button key={p.id} type="button" onClick={() => open(t.shoot, t.photo)} aria-label={`Open ${SHOOTS[t.shoot].title}`}>
                  {entered && <img src={thumb(p)} alt="" draggable={false} style={{ objectPosition: `50% ${p.f * 100}%` }} />}
                </button>
              )
            })}
          </div>
          {sec.text && <p className="menu-text">{sec.text}</p>}
          {sec.links && (
            <ul className="menu-links">
              {sec.links.map((a) => (
                <li key={a.label}>
                  <span>{a.label}</span>
                  <a href={a.href} {...(a.href.startsWith('http') && { target: '_blank', rel: 'noreferrer' })}>{a.text}</a>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {l.sheet && (
        <div className={`sheet${sh.row ? ' row' : ''}`} inert={!inPlayback} style={{ '--u': sh.u } as CSSProperties}>
          <div className="sheet-photo" style={full ? { width: l.vw, height: l.vh } : { width: sh.photo.w, height: sh.photo.h }} {...swipes}>
            <Frame photo={photo} dir={at.dir} box={full ? { w: l.vw, h: l.vh } : sh.photo} fit={full ? 'contain' : 'auto'} film={false} />
          </div>
          {details}
        </div>
      )}

      <header className="nav" inert={inPlayback}>
        <button className="wordmark" type="button" onClick={() => (view === 'camera' ? onReplay() : go(''))} title={view === 'camera' ? 'Replay the intro' : undefined}>David Sike</button>
        <nav>
          <button type="button" onClick={() => openMenu(0)}>Work</button>
          <button type="button" onClick={() => openMenu(sectionIndex('about'))}>About</button>
          <button type="button" onClick={() => openMenu(sectionIndex('contact'))}>Book a shoot</button>
        </nav>
      </header>

      <footer className="credit">Built by Sanadacchi</footer>
    </main>
  )
}
