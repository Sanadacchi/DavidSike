import gsap from 'gsap'
import {
  Comb,
  HairSpray,
  LintRoller,
  MakeupBrush,
  Pin,
  PowderPuff,
  Reflector,
  ScissorBlade,
  Sparkle,
  SpikeMark,
  Steamer,
  TapeMeasure,
} from './Props'

export const NAME = 'David Sike'
const CHARS = NAME.split('')

/** The letters, the prop layer and the SVG filter the steamer needs. */
export function NameStage() {
  let li = -1
  return (
    <>
      <div className="stage">
        <div className="name" aria-label={NAME} role="img">
          {CHARS.map((ch, i) => {
            if (ch === ' ') return <span key={i} className="name-space" aria-hidden />
            li += 1
            return (
              <span key={i} className={'letter' + (ch === 'S' ? ' wrinkle' : '')} data-letter={li} aria-hidden>
                <span className="raw">{ch}</span>
                <span className="ink">{ch}</span>
              </span>
            )
          })}
          <div className="sheen" aria-hidden>
            {CHARS.map((ch, i) => (ch === ' ' ? <span key={i} className="name-space" /> : <span key={i}>{ch}</span>))}
          </div>
        </div>
      </div>

      <div className="props" aria-hidden>
        {CHARS.filter((c) => c !== ' ').map((_, i) => (
          <div key={i} className="spike" data-spike={i}>
            <SpikeMark />
          </div>
        ))}
        <div className="prop" data-prop="brush"><MakeupBrush /></div>
        <div className="prop" data-prop="puff"><PowderPuff /></div>
        <div className="prop" data-prop="tape"><TapeMeasure /></div>
        <div className="prop" data-prop="comb"><Comb /></div>
        <div className="prop" data-prop="pin0"><Pin /></div>
        <div className="prop" data-prop="pin1"><Pin /></div>
        <div className="prop" data-prop="pin2"><Pin /></div>
        <div className="prop" data-prop="steamer"><Steamer /></div>
        <div className="prop" data-prop="roller"><LintRoller /></div>
        <div className="prop" data-prop="scissors" style={{ aspectRatio: '220 / 100' }}>
          <div className="blade" data-blade="upper" style={{ position: 'absolute', inset: 0 }}><ScissorBlade upper /></div>
          <div className="blade" data-blade="lower" style={{ position: 'absolute', inset: 0 }}><ScissorBlade upper={false} /></div>
        </div>
        <div className="prop" data-prop="thread" style={{ filter: 'none' }}>
          <svg viewBox="0 0 40 80">
            <path d="M20 0 C 8 14, 32 24, 18 38 S 26 62, 14 78" stroke="#1c1c1e" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </svg>
        </div>
        <div className="prop" data-prop="spray"><HairSpray /></div>
        <div className="prop" data-prop="spark0" style={{ filter: 'drop-shadow(0 0 6px rgba(255,255,255,.9))' }}><Sparkle /></div>
        <div className="prop" data-prop="spark1" style={{ filter: 'drop-shadow(0 0 6px rgba(255,255,255,.9))' }}><Sparkle /></div>
        <div className="prop" data-prop="reflector"><Reflector /></div>
      </div>

      <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden>
        <filter id="wrinkle" x="-10%" y="-10%" width="120%" height="120%">
          <feTurbulence type="fractalNoise" baseFrequency="0.018 0.045" numOctaves="2" seed="7" result="n" />
          <feDisplacementMap in="SourceGraphic" in2="n" scale="8" xChannelSelector="R" yChannelSelector="G" />
        </filter>
      </svg>
    </>
  )
}

/* ---------------------------------------------------------------------- */
/* Timeline                                                                 */
/* ---------------------------------------------------------------------- */

type Rect = { left: number; right: number; top: number; bottom: number; width: number; cx: number; base: number }

const rnd = (a: number, b: number) => a + Math.random() * (b - a)

/**
 * Builds the whole "prep" sequence: letters step onto their marks, then the
 * crew works on each one.  Returns a paused timeline the director nests.
 */
export function buildPrep(root: HTMLElement, setStatus: (s: string) => void): gsap.core.Timeline {
  const q = <T extends Element = HTMLElement>(sel: string) => root.querySelector(sel) as unknown as T
  const name = q('.name')
  const fs = parseFloat(getComputedStyle(name).fontSize)
  const letters = Array.from(root.querySelectorAll<HTMLElement>('[data-letter]'))
  const props = q('.props')

  // measure before any transform is applied
  gsap.set(letters, { clearProps: 'transform' })
  const R: Rect[] = letters.map((el) => {
    const b = el.getBoundingClientRect()
    return {
      left: b.left,
      right: b.right,
      top: b.top,
      bottom: b.bottom,
      width: b.width,
      cx: b.left + b.width / 2,
      base: b.top + b.height * 0.8,
    }
  })
  const ink = letters.map((el) => el.querySelector('.ink') as HTMLElement)
  const raw = letters.map((el) => el.querySelector('.raw') as HTMLElement)
  const P = (n: string) => q(`[data-prop="${n}"]`)

  const tl = gsap.timeline({ paused: true })

  /* ---------- initial "unprepared" state -------------------------------- */
  const messy = letters.map((_, i) => ({
    rotation: [-6, 4, -3, 7, -5, 5, -7, 4, -4][i] ?? rnd(-6, 6),
    y: fs * [0.02, -0.015, 0.03, -0.02, 0.025, -0.03, 0.02, -0.01, 0.03][i],
    scaleX: i === 2 ? 0.84 : 1,
    skewX: i === 4 ? -9 : 0,
  }))
  const inkFrom: gsap.TweenVars[] = [
    { clipPath: 'inset(0% 100% 0% 0%)' },
    { clipPath: 'circle(0% at 50% 62%)' },
    { opacity: 0 },
    { clipPath: 'inset(0% 0% 100% 0%)' },
    { opacity: 0 },
    { clipPath: 'inset(100% 0% 0% 0%)' },
    { clipPath: 'inset(0% 0% 100% 0%)' },
    { opacity: 0 },
    { clipPath: 'circle(0% at 50% 55%)' },
  ]
  const inkTo: gsap.TweenVars[] = [
    { clipPath: 'inset(0% 0% 0% 0%)' },
    { clipPath: 'circle(80% at 50% 62%)' },
    { opacity: 1 },
    { clipPath: 'inset(0% 0% 0% 0%)' },
    { opacity: 1 },
    { clipPath: 'inset(0% 0% 0% 0%)' },
    { clipPath: 'inset(0% 0% 0% 0%)' },
    { opacity: 1 },
    { clipPath: 'circle(80% at 50% 55%)' },
  ]
  letters.forEach((el, i) => {
    gsap.set(el, { opacity: 0, transformOrigin: '50% 80%' })
    gsap.set(ink[i], { opacity: 1, clipPath: 'none', ...inkFrom[i] })
  })
  gsap.set(q('.sheen'), { backgroundPosition: '120% 0' })
  const wrinkleMap = root.querySelector('#wrinkle feDisplacementMap')
  if (wrinkleMap) gsap.set(wrinkleMap, { attr: { scale: Math.max(5, fs * 0.035) } })

  const fixLetter = (i: number, at: number, d = 0.55) =>
    tl.to(letters[i], { rotation: 0, y: 0, scaleX: 1, skewX: 0, duration: d, ease: 'back.out(1.6)' }, at)
  const inkIn = (i: number, at: number, d = 0.6, ease = 'power2.inOut') => {
    tl.to(ink[i], { ...inkTo[i], duration: d, ease }, at)
    tl.to(raw[i], { filter: 'blur(0px)', duration: d, ease: 'none' }, at)
  }

  /* ---------- particles ------------------------------------------------- */
  const particle = (color: string, size: number, blur = 0) => {
    const p = document.createElement('div')
    p.className = 'particle'
    p.style.width = p.style.height = size + 'px'
    p.style.background = color
    if (blur) p.style.filter = `blur(${blur}px)`
    p.style.opacity = '0'
    props.appendChild(p)
    return p
  }

  /* ---------- 1. letters step onto spike marks -------------------------- */
  tl.call(() => setStatus('Call time · Talent arriving'), [], 0.15)
  letters.forEach((el, i) => {
    const r = R[i]
    const spike = q(`[data-spike="${i}"]`)
    const sw = fs * 0.22
    gsap.set(spike, { x: r.cx - sw / 2, y: r.base + fs * 0.05, width: sw })
    const t = 0.35 + i * 0.15
    tl.fromTo(spike, { opacity: 0, scale: 0.6 }, { opacity: 1, scale: 1, duration: 0.25, ease: 'power2.out' }, t)
    tl.fromTo(
      el,
      { opacity: 0, y: -fs * 0.32, rotation: messy[i].rotation * 2, scaleX: messy[i].scaleX, skewX: messy[i].skewX },
      { opacity: 1, y: messy[i].y, rotation: messy[i].rotation, duration: 0.6, ease: 'back.out(2.2)' },
      t + 0.12,
    )
  })

  // lint specks on the second "i" and a loose thread on the "k" appear with them
  const specks: HTMLElement[] = []
  for (let k = 0; k < 6; k++) {
    const s = particle('#6f6c66', 1)
    s.style.borderRadius = '1px'
    s.style.width = fs * rnd(0.03, 0.06) + 'px'
    s.style.height = '1.5px'
    const r = R[6]
    gsap.set(s, { x: r.cx + rnd(-0.06, 0.04) * fs, y: r.base - rnd(0.05, 0.6) * fs, rotation: rnd(-60, 60) })
    tl.to(s, { opacity: 0.9, duration: 0.2 }, 0.35 + 6 * 0.15 + 0.5)
    specks.push(s)
  }
  const thread = P('thread')
  {
    const r = R[7]
    const w = fs * 0.07
    gsap.set(thread, { x: r.cx + fs * 0.16, y: r.base - fs * 0.04, width: w })
    tl.to(thread, { opacity: 1, duration: 0.2 }, 0.35 + 7 * 0.15 + 0.5)
  }

  /* ---------- 2. stations ---------------------------------------------- */
  const S0 = 2.15
  const GAP = 0.62
  const at = (k: number) => S0 + k * GAP

  // D: makeup brush, powder sweeps on
  {
    const r = R[0]
    const b = P('brush')
    const w = fs * 1.05
    const midY = r.base - fs * 0.34
    gsap.set(b, { width: w, xPercent: 0, yPercent: -50, transformOrigin: '0% 50%' })
    const t = at(0)
    tl.call(() => setStatus('Hair & makeup'), [], t)
    tl.fromTo(b, { opacity: 0, x: r.left - fs * 0.9, y: midY - fs * 0.7, rotation: -32 },
      { opacity: 1, x: r.left - fs * 0.02, y: midY - fs * 0.18, rotation: -10, duration: 0.38, ease: 'power3.out' }, t)
    tl.to(b, {
      keyframes: [
        { x: r.right - fs * 0.32, y: midY - fs * 0.06, rotation: -4, duration: 0.26, ease: 'sine.inOut' },
        { x: r.left + fs * 0.06, y: midY + fs * 0.08, rotation: -12, duration: 0.24, ease: 'sine.inOut' },
        { x: r.right - fs * 0.26, y: midY + fs * 0.18, rotation: -2, duration: 0.24, ease: 'sine.inOut' },
      ],
    }, t + 0.38)
    tl.to(b, { opacity: 0, x: r.right + fs * 0.5, y: midY - fs * 0.8, rotation: 18, duration: 0.4, ease: 'power2.in' }, t + 1.12)
    inkIn(0, t + 0.4, 0.74, 'sine.inOut')
    fixLetter(0, t + 0.9)
    for (let k = 0; k < 22; k++) {
      const p = particle(`rgba(${rnd(200, 228) | 0},${rnd(160, 186) | 0},${rnd(140, 160) | 0},0.75)`, rnd(1.5, 4.5))
      const u = k / 21
      const px = r.left + (r.width - fs * 0.25) * (0.5 + 0.5 * Math.sin(u * Math.PI * 3 - Math.PI / 2))
      const py = midY + (u - 0.5) * fs * 0.3
      tl.fromTo(p, { x: px, y: py, opacity: 0.85, scale: 1 },
        { x: px + rnd(-14, 14), y: py + rnd(20, 70), opacity: 0, scale: 0.4, duration: rnd(0.7, 1.1), ease: 'power1.out', immediateRender: false }, t + 0.38 + u * 0.74)
    }
  }

  // a: powder puff dabs
  {
    const r = R[1]
    const pf = P('puff')
    const w = fs * 0.5
    const midY = r.base - fs * 0.2
    gsap.set(pf, { width: w, xPercent: -50, yPercent: -50 })
    const t = at(1)
    tl.fromTo(pf, { opacity: 0, x: r.cx + fs * 0.6, y: midY + fs * 0.6, rotation: 28 },
      { opacity: 1, x: r.cx + fs * 0.05, y: midY - fs * 0.02, rotation: 8, duration: 0.34, ease: 'power3.out' }, t)
    for (let d = 0; d < 2; d++) {
      const td = t + 0.36 + d * 0.26
      tl.to(pf, { scale: 0.88, y: `+=${fs * 0.03}`, duration: 0.08, ease: 'power2.in' }, td)
      tl.to(pf, { scale: 1, y: `-=${fs * 0.03}`, duration: 0.16, ease: 'power2.out' }, td + 0.08)
      for (let k = 0; k < 12; k++) {
        const a = rnd(0, Math.PI * 2)
        const p = particle('rgba(236,206,190,0.55)', rnd(5, 14), 2.5)
        tl.fromTo(p, { x: r.cx + Math.cos(a) * w * 0.32, y: midY + Math.sin(a) * w * 0.32, opacity: 0.7, scale: 0.6 },
          { x: `+=${Math.cos(a) * rnd(20, 60)}`, y: `+=${Math.sin(a) * rnd(20, 60) - 10}`, opacity: 0, scale: 1.6, duration: rnd(0.6, 1), ease: 'power2.out', immediateRender: false }, td + 0.06)
      }
    }
    inkIn(1, t + 0.42, 0.5, 'power2.out')
    fixLetter(1, t + 0.62)
    tl.to(pf, { opacity: 0, x: r.cx + fs * 0.7, y: midY + fs * 0.7, rotation: 40, duration: 0.36, ease: 'power2.in' }, t + 0.95)
  }

  // v: tape measure fitting
  {
    const r = R[2]
    const tp = P('tape')
    const w = fs * 1.5
    const k = w / 680
    const midY = r.base - fs * 0.24
    gsap.set(tp, { width: w, xPercent: -40 / 6.8, yPercent: -50, transformOrigin: '5.9% 50%' })
    const caseX = r.left - fs * 0.34
    const tape = tp.querySelector('.tm-tape') as SVGGElement
    const reach = (r.right + fs * 0.08 - (caseX + 20 * k)) / (610 * k)
    gsap.set(tape, { scaleX: 0.02, svgOrigin: '60 40' })
    const t = at(2)
    tl.call(() => setStatus('Wardrobe · Fitting'), [], t)
    tl.fromTo(tp, { opacity: 0, x: caseX - fs * 0.5, y: midY + fs * 0.25, rotation: 0 },
      { opacity: 1, x: caseX, y: midY, rotation: -2, duration: 0.32, ease: 'power3.out' }, t)
    tl.to(tape, { scaleX: reach, duration: 0.34, ease: 'power2.out' }, t + 0.3)
    tl.to(letters[2], { scaleX: 1, duration: 0.42, ease: 'elastic.out(1, 0.5)' }, t + 0.62)
    tl.to(tape, { scaleX: reach * 1.07, duration: 0.42, ease: 'elastic.out(1, 0.5)' }, t + 0.62)
    inkIn(2, t + 0.62, 0.4)
    fixLetter(2, t + 0.7)
    tl.to(tape, { scaleX: 0.02, duration: 0.18, ease: 'power3.in' }, t + 1.08)
    tl.to(tp, { opacity: 0, x: caseX - fs * 0.6, duration: 0.3, ease: 'power2.in' }, t + 1.22)
  }

  // i: comb over the top
  {
    const r = R[3]
    const c = P('comb')
    const w = fs * 0.62
    const topY = r.base - fs * 0.66
    gsap.set(c, { width: w, xPercent: -50, yPercent: -80, transformOrigin: '50% 80%' })
    const t = at(3)
    tl.call(() => setStatus('Hair'), [], t)
    tl.fromTo(c, { opacity: 0, x: r.cx - fs * 0.55, y: topY - fs * 0.25, rotation: -14 },
      { opacity: 1, x: r.cx - fs * 0.3, y: topY, rotation: -6, duration: 0.28, ease: 'power3.out' }, t)
    tl.to(c, { x: r.cx + fs * 0.3, rotation: 4, duration: 0.3, ease: 'sine.inOut' }, t + 0.28)
    tl.to(c, { x: r.cx - fs * 0.25, y: topY - fs * 0.05, rotation: -4, duration: 0.24, ease: 'sine.inOut' }, t + 0.58)
    tl.to(c, { x: r.cx + fs * 0.55, y: topY - fs * 0.2, rotation: 10, opacity: 0, duration: 0.34, ease: 'power2.in' }, t + 0.82)
    inkIn(3, t + 0.28, 0.6, 'sine.inOut')
    fixLetter(3, t + 0.5)
  }

  // d: pins
  {
    const r = R[4]
    const t = at(4)
    tl.call(() => setStatus('Wardrobe · Pins'), [], t)
    const spots = [
      { x: r.cx - fs * 0.08, y: r.base - fs * 0.32, rot: 24 },
      { x: r.cx + fs * 0.02, y: r.base - fs * 0.14, rot: 48 },
      { x: r.cx + fs * 0.18, y: r.base - fs * 0.5, rot: 16 },
    ]
    spots.forEach((s, k) => {
      const pin = P('pin' + k)
      const w = fs * 0.05
      gsap.set(pin, { width: w, xPercent: -50, yPercent: -100, transformOrigin: '50% 100%', rotation: s.rot })
      const hx = Math.sin((s.rot * Math.PI) / 180)
      const hy = -Math.cos((s.rot * Math.PI) / 180)
      const ti = t + k * 0.12
      tl.fromTo(pin, { opacity: 0, x: s.x + hx * fs * 0.35, y: s.y + hy * fs * 0.35 },
        { opacity: 1, x: s.x, y: s.y, duration: 0.2, ease: 'power4.in' }, ti)
      tl.to(letters[4], { x: `+=${fs * 0.004}`, duration: 0.04, yoyo: true, repeat: 1 }, ti + 0.2)
      tl.to(pin, { opacity: 0, x: s.x + hx * fs * 0.45, y: s.y + hy * fs * 0.45, duration: 0.24, ease: 'power2.in' }, t + 0.95 + k * 0.08)
    })
    fixLetter(4, t + 0.5, 0.5)
    inkIn(4, t + 0.5, 0.5)
  }

  // S: garment steamer, wrinkles relax
  {
    const r = R[5]
    const st = P('steamer')
    const w = fs * 0.36
    gsap.set(st, { width: w, xPercent: -50, yPercent: 0, transformOrigin: '50% 10%' })
    const t = at(5)
    tl.call(() => setStatus('Steaming'), [], t)
    tl.fromTo(st, { opacity: 0, x: r.cx + fs * 0.25, y: r.base + fs * 0.6, rotation: 12 },
      { opacity: 1, x: r.cx - fs * 0.06, y: r.base + fs * 0.05, rotation: 0, duration: 0.36, ease: 'power3.out' }, t)
    tl.to(st, { x: r.cx + fs * 0.08, duration: 0.5, ease: 'sine.inOut', yoyo: true, repeat: 1 }, t + 0.36)
    for (let k = 0; k < 26; k++) {
      const p = particle('rgba(150,154,160,0.22)', rnd(fs * 0.05, fs * 0.14), 7)
      const x0 = r.cx + rnd(-0.14, 0.14) * fs
      tl.fromTo(p, { x: x0, y: r.base + fs * 0.05, opacity: 0, scale: 0.4 },
        { keyframes: [
          { opacity: 0.9, y: r.base - fs * 0.15, scale: 0.9, duration: 0.3, ease: 'none' },
          { opacity: 0, x: x0 + rnd(-30, 30), y: r.base - fs * rnd(0.7, 1.0), scale: 1.8, duration: 0.8, ease: 'power1.out' },
        ] }, t + 0.3 + k * 0.035)
    }
    if (wrinkleMap) tl.to(wrinkleMap, { attr: { scale: 0 }, duration: 1.05, ease: 'power2.inOut' }, t + 0.35)
    inkIn(5, t + 0.35, 1.0, 'sine.inOut')
    fixLetter(5, t + 0.9)
    tl.to(st, { opacity: 0, y: r.base + fs * 0.7, rotation: -10, duration: 0.34, ease: 'power2.in' }, t + 1.38)
  }

  // i: lint roller
  {
    const r = R[6]
    const lr = P('roller')
    const w = fs * 0.3
    gsap.set(lr, { width: w, xPercent: -50, yPercent: -13.6, transformOrigin: '50% 13.6%' })
    const t = at(6)
    tl.call(() => setStatus('Lint check'), [], t)
    const yTop = r.base - fs * 0.72
    tl.fromTo(lr, { opacity: 0, x: r.cx + fs * 0.5, y: yTop - fs * 0.3, rotation: 20 },
      { opacity: 1, x: r.cx, y: yTop, rotation: 0, duration: 0.3, ease: 'power3.out' }, t)
    tl.to(lr, { y: r.base - fs * 0.02, duration: 0.42, ease: 'sine.inOut' }, t + 0.3)
    tl.to(lr, { y: yTop + fs * 0.1, duration: 0.3, ease: 'sine.inOut' }, t + 0.72)
    specks.forEach((s) => tl.to(s, { opacity: 0, duration: 0.08 }, t + 0.3 + rnd(0.05, 0.4)))
    tl.to(lr, { opacity: 0, x: r.cx + fs * 0.6, y: yTop - fs * 0.3, rotation: 24, duration: 0.3, ease: 'power2.in' }, t + 1.02)
    inkIn(6, t + 0.3, 0.44, 'sine.inOut')
    fixLetter(6, t + 0.6)
  }

  // k: snip the loose thread
  {
    const r = R[7]
    const sc = P('scissors')
    const w = fs * 0.55
    const up = sc.querySelector('[data-blade="upper"]') as HTMLElement
    const lo = sc.querySelector('[data-blade="lower"]') as HTMLElement
    gsap.set(sc, { width: w, xPercent: -6, yPercent: -50, transformOrigin: '6% 50%' })
    gsap.set([up, lo], { transformOrigin: '32.7% 50%' })
    gsap.set(up, { rotation: -16 })
    gsap.set(lo, { rotation: 16 })
    const tx = r.cx + fs * 0.195
    const ty = r.base - fs * 0.01
    const t = at(7)
    tl.call(() => setStatus('Loose threads'), [], t)
    tl.fromTo(sc, { opacity: 0, x: tx + fs * 0.6, y: ty + fs * 0.2, rotation: -8 },
      { opacity: 1, x: tx - fs * 0.02, y: ty + fs * 0.01, rotation: -4, duration: 0.32, ease: 'power3.out' }, t)
    tl.to(up, { rotation: 0, duration: 0.09, ease: 'power3.in' }, t + 0.36)
    tl.to(lo, { rotation: 0, duration: 0.09, ease: 'power3.in' }, t + 0.36)
    tl.to(thread, { y: `+=${fs * 0.5}`, rotation: 50, opacity: 0, duration: 0.55, ease: 'power2.in' }, t + 0.45)
    tl.to(up, { rotation: -14, duration: 0.14 }, t + 0.5)
    tl.to(lo, { rotation: 14, duration: 0.14 }, t + 0.5)
    tl.to(up, { rotation: 0, duration: 0.09, ease: 'power3.in' }, t + 0.66)
    tl.to(lo, { rotation: 0, duration: 0.09, ease: 'power3.in' }, t + 0.66)
    tl.to(sc, { opacity: 0, x: tx + fs * 0.7, y: ty - fs * 0.1, duration: 0.3, ease: 'power2.in' }, t + 0.86)
    inkIn(7, t + 0.42, 0.4)
    fixLetter(7, t + 0.5)
  }

  // e: finishing spray + sparkle
  {
    const r = R[8]
    const sp = P('spray')
    const w = fs * 0.16
    const midY = r.base - fs * 0.22
    gsap.set(sp, { width: w, xPercent: -22, yPercent: -3, transformOrigin: '22% 3%' })
    const nx = r.cx + fs * 0.42
    const ny = midY - fs * 0.36
    const t = at(8)
    tl.call(() => setStatus('Finishing spray'), [], t)
    tl.fromTo(sp, { opacity: 0, x: nx + fs * 0.4, y: ny - fs * 0.2, rotation: 0 },
      { opacity: 1, x: nx, y: ny, rotation: -48, duration: 0.34, ease: 'power3.out' }, t)
    tl.to(sp, { y: `+=${fs * 0.01}`, duration: 0.05, yoyo: true, repeat: 5 }, t + 0.36)
    for (let k = 0; k < 30; k++) {
      const p = particle('rgba(150,160,172,0.28)', rnd(3, 9), 2)
      const tx = r.cx + rnd(-0.18, 0.18) * fs
      const ty = midY + rnd(-0.2, 0.2) * fs
      tl.fromTo(p, { x: nx - fs * 0.02, y: ny + fs * 0.01, opacity: 0.8, scale: 0.4 },
        { x: tx, y: ty, opacity: 0, scale: 1.8, duration: rnd(0.45, 0.75), ease: 'power2.out', immediateRender: false }, t + 0.36 + k * 0.014)
    }
    inkIn(8, t + 0.45, 0.5, 'power2.out')
    fixLetter(8, t + 0.55)
    tl.to(sp, { opacity: 0, x: nx + fs * 0.6, y: ny - fs * 0.4, rotation: -10, duration: 0.3, ease: 'power2.in' }, t + 0.9)
    const s0 = P('spark0')
    const s1 = P('spark1')
    gsap.set(s0, { width: fs * 0.16, xPercent: -50, yPercent: -50, x: r.right - fs * 0.06, y: r.base - fs * 0.4 })
    gsap.set(s1, { width: fs * 0.09, xPercent: -50, yPercent: -50, x: r.left + fs * 0.08, y: r.base - fs * 0.12 })
    tl.fromTo(s0, { opacity: 0, scale: 0, rotation: -30 }, { opacity: 1, scale: 1, rotation: 0, duration: 0.25, ease: 'back.out(3)' }, t + 0.95)
    tl.to(s0, { opacity: 0, scale: 0, rotation: 30, duration: 0.3, ease: 'power2.in' }, t + 1.25)
    tl.fromTo(s1, { opacity: 0, scale: 0 }, { opacity: 1, scale: 1, duration: 0.22, ease: 'back.out(3)' }, t + 1.08)
    tl.to(s1, { opacity: 0, scale: 0, duration: 0.25, ease: 'power2.in' }, t + 1.3)
  }

  /* ---------- 3. lighting check: reflector bounce + sheen ---------------- */
  {
    const t = at(8) + 1.25
    tl.call(() => setStatus('Lighting check'), [], t)
    const rf = P('reflector')
    const w = fs * 1.25
    const first = R[0]
    gsap.set(rf, { width: w, xPercent: -50, yPercent: -50 })
    tl.fromTo(rf, { opacity: 0, x: first.left - fs * 1.3, y: first.base + fs * 1.4, rotation: -30, scaleX: 0.5 },
      { opacity: 1, x: first.left - fs * 0.55, y: first.base + fs * 0.62, rotation: -18, scaleX: 0.78, duration: 0.5, ease: 'power3.out' }, t)
    tl.to(rf, { scaleX: 0.95, rotation: -8, duration: 0.8, ease: 'sine.inOut' }, t + 0.45)
    tl.to(q('.sheen'), { backgroundPosition: '-30% 0', duration: 1.1, ease: 'power2.inOut' }, t + 0.4)
    tl.to(rf, { opacity: 0, x: first.left - fs * 1.4, y: first.base + fs * 1.5, rotation: -30, duration: 0.45, ease: 'power2.in' }, t + 1.3)
    tl.to(raw, { opacity: 0, duration: 0.4 }, t + 0.6)
    tl.to(root.querySelectorAll('.spike'), { opacity: 0, scale: 0.7, duration: 0.35, stagger: 0.03, ease: 'power2.in' }, t + 0.9)
    // tiny "pose": everybody stands a little taller
    tl.to(letters, { scaleY: 1.025, y: -fs * 0.008, duration: 0.25, stagger: 0.02, ease: 'power2.out' }, t + 1.35)
    tl.to(letters, { scaleY: 1, y: 0, duration: 0.5, stagger: 0.02, ease: 'power3.out' }, t + 1.62)
    tl.call(() => setStatus('Quiet on set'), [], t + 1.7)
  }

  return tl
}

/** Returns the letter boxes as drawn, so canvases can reproduce the name. */
export function measureName(root: HTMLElement) {
  const name = root.querySelector('.name') as HTMLElement
  const cs = getComputedStyle(name)
  const fs = parseFloat(cs.fontSize)
  const letters = Array.from(root.querySelectorAll<HTMLElement>('[data-letter]')).map((el) => {
    const b = el.getBoundingClientRect()
    return { ch: el.querySelector('.ink')!.textContent ?? '', x: b.left, y: b.top, w: b.width, h: b.height }
  })
  return { fs, weight: cs.fontWeight, family: cs.fontFamily, letters }
}
export type NameLayout = ReturnType<typeof measureName>
