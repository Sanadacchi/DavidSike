import { useEffect, useLayoutEffect, useRef } from 'react'
import gsap from 'gsap'
import { SECTIONS } from './shoots'
import { useTurn } from './useTurn'

const STEP = 360 / SECTIONS.length
const mod = (n: number, m: number) => ((n % m) + m) % m
const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches

type Props = { index: number; active: boolean; onIndex: (i: number) => void; onOpen: () => void }

/**
 * The top of the camera with the site sections printed on its mode dial. The
 * light stays put while the labels and the ridges turn under it.
 */
export function ModeDial({ index, active, onIndex, onOpen }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const rim = useRef<HTMLDivElement>(null)
  const rot = useRef({ v: -index * STEP, rim: 0 })
  const dragging = useRef(false)
  const tween = useRef<gsap.core.Tween | null>(null)

  const paint = () => {
    root.current?.querySelectorAll<HTMLElement>('.dial-label').forEach((el, i) => {
      const a = mod(i * STEP + rot.current.v + 180, 360) - 180 // 0 is at the index mark
      const c = Math.cos((a * Math.PI) / 180)
      el.style.transform = `rotate(${a}deg)`
      // labels on the far side read outwards; they dip out as they pass upright
      el.style.opacity = String(Math.min(1, Math.abs(c) / 0.2))
      ;(el.firstChild as HTMLElement).style.transform = c < 0 ? 'rotate(180deg)' : ''
    })
    if (rim.current) rim.current.style.transform = `rotate(${rot.current.rim}deg)`
  }

  // swap the turned rim back for the still one, so the lighting is right at rest
  const settle = () => {
    gsap.to(rim.current, {
      opacity: 0,
      duration: 0.25,
      onComplete: () => {
        rot.current.rim = 0
        paint()
      },
    })
  }

  const grab = () => {
    tween.current?.kill()
    gsap.killTweensOf(rim.current)
    gsap.set(rim.current, { opacity: 1 })
  }

  const turnTo = (i: number) => {
    const from = rot.current.v
    const d = mod(-i * STEP - from + 180, 360) - 180
    if (Math.abs(d) < 0.01) return settle()
    grab()
    const rimFrom = rot.current.rim
    const p = { t: 0 }
    tween.current = gsap.to(p, {
      t: 1,
      duration: calm ? 0 : 0.35 + Math.min(0.45, Math.abs(d) / 300),
      ease: 'back.out(1.25)',
      onUpdate: () => {
        rot.current.v = from + d * p.t
        rot.current.rim = rimFrom + d * p.t
        paint()
      },
      onComplete: settle,
    })
  }

  useLayoutEffect(paint)
  const shown = useRef(index)
  useEffect(() => {
    if (shown.current === index) return
    shown.current = index
    if (!dragging.current) turnTo(index)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [index])
  useEffect(() => () => void tween.current?.kill(), [])

  const nearest = () => mod(Math.round(-rot.current.v / STEP), SECTIONS.length)

  const turn = useTurn({
    onTurn: (d) => {
      if (!dragging.current) grab()
      dragging.current = true
      rot.current.v += d
      rot.current.rim += d
      paint()
      const i = nearest()
      if (i !== index) onIndex(i)
    },
    onEnd: (moved, e) => {
      dragging.current = false
      if (moved) return turnTo(nearest())
      const r = e.currentTarget.getBoundingClientRect()
      const a = (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI + 180
      const i = mod(Math.round((a - rot.current.v) / STEP), SECTIONS.length)
      if (i === index) onOpen()
      else onIndex(i)
    },
  })

  return (
    <div className="dial-group" ref={root}>
      <img className="dial-render" src="/main/r50-dial.webp" alt="" draggable={false} />
      <div className="dial-rim" ref={rim}><img src="/main/r50-dial.webp" alt="" draggable={false} /></div>
      <img className="dial-top" src="/main/dial-top.webp" alt="" draggable={false} />
      <div className="dial-labels" role="group" aria-label="Site sections" {...turn}>
        {SECTIONS.map((s, i) => (
          <div className={`dial-label${i === index ? ' on' : ''}`} key={s.id}>
            <button type="button" tabIndex={active ? 0 : -1} aria-current={i === index} onClick={() => (i === index ? onOpen() : onIndex(i))}>{s.title}</button>
          </div>
        ))}
      </div>
    </div>
  )
}
