import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import gsap from 'gsap'
import { NameStage, buildPrep, measureName, type NameLayout } from './NameStage'
import { CameraScene } from './CameraScene'
import { PolaroidScene } from './PolaroidScene'
import { LcdPainter } from './lcd'
import { makeCamState, makePolaroidState, printRest, printSize } from './state'
import { lcdRect } from '../main/layout'

type Props = {
  /** the print is done: start bringing the main page in */
  onHandoff: () => void
  /** the intro has faded out and can unmount */
  onDone: () => void
}

const PI = Math.PI

export default function Intro({ onHandoff, onDone }: Props) {
  const root = useRef<HTMLDivElement>(null)
  const statusRef = useRef<HTMLSpanElement>(null)
  const tcRef = useRef<HTMLDivElement>(null)
  const cam = useMemo(() => makeCamState(), [])
  const print = useMemo(() => makePolaroidState(), [])
  const lcd = useMemo(() => new LcdPainter(), [])
  const [layout, setLayout] = useState<NameLayout | null>(null)
  const modelReady = useRef<() => void>(() => {})
  const modelLoaded = useRef(false)
  const master = useRef<gsap.core.Timeline | null>(null)
  const finished = useRef(false)
  // heavy one-off work (print texture, shader compiles) happens before the
  // timeline starts, so nothing competes with the animation later
  const printReady = useRef<() => void>(() => {})
  const printAt = useRef(Infinity)
  const printActive = useCallback(() => (master.current?.time() ?? 0) >= printAt.current, [])
  const onPrintReady = useCallback(() => printReady.current(), [])

  const handlers = useRef({ onHandoff, onDone })
  handlers.current = { onHandoff, onDone }

  const finish = () => {
    if (finished.current) return
    finished.current = true
    handlers.current.onHandoff()
    gsap.to(root.current, { autoAlpha: 0, duration: 0.9, ease: 'power2.inOut', onComplete: () => handlers.current.onDone() })
  }

  /** The print drops onto the camera's back screen as the camera comes up around it. */
  const land = () => {
    if (finished.current) return
    finished.current = true
    const el = root.current!
    const r = lcdRect()
    const vw = window.innerWidth
    const vh = window.innerHeight
    const p = printSize(vw, vh)
    gsap.set(el, { backgroundColor: 'transparent', pointerEvents: 'none' })
    gsap.to(el.querySelector('.skip'), { autoAlpha: 0, duration: 0.2 })
    handlers.current.onHandoff()
    // start moving once the page has woken up, while the print is still at rest
    const wait = 0.12
    gsap.to(print, {
      delay: wait,
      scale: Math.min(r.w / p.w, r.h / p.h),
      x: ((r.x + r.w / 2) / vw) * 2 - 1,
      y: 1 - ((r.y + r.h / 2) / vh) * 2,
      rot: 0,
      duration: 0.95,
      ease: 'power3.inOut',
    })
    gsap.to(el, { autoAlpha: 0, duration: 0.45, delay: wait + 0.75, ease: 'power1.inOut', onComplete: () => handlers.current.onDone() })
  }

  const skip = () => {
    master.current?.pause()
    finish()
  }

  useEffect(() => {
    const el = root.current!
    let cancelled = false
    let ctx: gsap.Context | null = null
    const particles: HTMLElement[] = []

    const setStatus = (text: string) => {
      const s = statusRef.current
      if (!s) return
      gsap.to(s, {
        opacity: 0,
        y: 4,
        duration: 0.14,
        onComplete: () => {
          s.textContent = text
          gsap.to(s, { opacity: 1, y: 0, duration: 0.25 })
        },
      })
    }

    const start = async () => {
      await Promise.all([
        document.fonts.load('500 120px "Bodoni Moda Variable"'),
        document.fonts.load('500 40px "Caveat"'),
        document.fonts.load('400 12px "DM Mono"'),
        document.fonts.load('500 12px "DM Mono"'),
      ]).catch(() => {})
      await document.fonts.ready
      if (cancelled) return

      // The letters sit at their final places before any animation touches
      // them: measure now, build the print and warm the camera up front.
      const l = measureName(el)
      lcd.layout = l
      const printDone = new Promise<void>((r) => (printReady.current = r))
      setLayout(l)
      const modelDone = new Promise<void>((r) => {
        if (modelLoaded.current) return r()
        const prev = modelReady.current
        modelReady.current = () => {
          prev()
          r()
        }
      })
      const timeout = (ms: number) => new Promise<void>((r) => setTimeout(r, ms))
      await Promise.race([Promise.all([printDone, modelDone]), timeout(4000)])
      // let the browser present a quiet frame before the clock starts
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))
      if (cancelled) return

      ctx = gsap.context(() => {
        const prep = buildPrep(el, setStatus)
        el.querySelectorAll<HTMLElement>('.particle').forEach((p) => particles.push(p))
        const tl = gsap.timeline({ paused: true })
        master.current = tl

        // set chrome + skip
        const chrome = el.querySelectorAll('.chrome > *')
        tl.to(chrome, { opacity: 1, duration: 0.6, stagger: 0.08, ease: 'power2.out' }, 0.05)
        tl.to(el.querySelector('.skip'), { opacity: 1, duration: 0.5 }, 0.8)
        tl.add(prep.play(), 0)

        // ---------------------------------------------------------------
        // the camera
        // ---------------------------------------------------------------
        const C = prep.duration() + 0.15
        const portrait = window.innerWidth < window.innerHeight
        tl.call(() => {
          if (!modelLoaded.current) {
            tl.pause()
            setStatus('Loading camera')
            modelReady.current = () => {
              setStatus('Quiet on set')
              tl.resume()
            }
          }
        }, [], C - 0.05)
        tl.set(cam, { visible: true }, C)
        tl.call(() => setStatus('Camera'), [], C + 0.2)
        // sweep in from the right, turning so the lens finds the name
        tl.to(cam, { x: portrait ? 0.3 : 0.55, duration: 1.6, ease: 'expo.out' }, C)
        tl.to(cam, { y: portrait ? -0.4 : -0.46, z: 1.2, duration: 1.6, ease: 'power3.out' }, C)
        tl.to(cam, { ry: PI + 0.5, rx: -0.12, rz: -0.03, duration: 1.75, ease: 'power3.out' }, C)
        // power on
        tl.to(cam, { power: 1, duration: 0.14, ease: 'power2.out' }, C + 0.55)
        tl.to(cam, { lcdOn: 1, duration: 0.45, ease: 'power1.out' }, C + 0.7)
        // pop the flash, zoom in a touch, two clicks on the main dial
        tl.to(cam, { popup: 1, duration: 0.32, ease: 'back.out(2.4)' }, C + 1.35)
        tl.call(() => setStatus('Settings · 1/125 · f/5.6 · ISO 100'), [], C + 1.4)
        tl.to(cam, { zoom: 0.55, liveZoom: 1.28, duration: 0.7, ease: 'power2.inOut' }, C + 1.7)
        tl.to(cam, { dial: '+=0.26', duration: 0.09, ease: 'power2.out' }, C + 2.25)
        tl.to(cam, { dial: '+=0.26', duration: 0.09, ease: 'power2.out' }, C + 2.42)
        // half press: autofocus hunts, then locks green
        tl.to(cam, { shutter: 0.42, duration: 0.12, ease: 'power2.out' }, C + 2.75)
        tl.set(cam, { af: 1 }, C + 2.78)
        tl.call(() => setStatus('Focus'), [], C + 2.78)
        tl.to(cam, { rx: '-=0.008', ry: '+=0.006', duration: 0.18, yoyo: true, repeat: 1, ease: 'sine.inOut' }, C + 2.8)
        tl.set(cam, { af: 2 }, C + 3.15)

        // ---------------------------------------------------------------
        // the shot
        // ---------------------------------------------------------------
        const S = C + 3.5
        printAt.current = S + 0.05
        const flash = el.querySelector('.layer-flash')
        const polaroidLayer = el.querySelector('.layer-polaroid')
        tl.call(() => setStatus('Shooting'), [], S - 0.15)
        tl.to(cam, { shutter: 1, duration: 0.06, ease: 'power3.in' }, S)
        tl.to(cam, { flash: 1, duration: 0.02 }, S + 0.06)
        tl.to(flash, { opacity: 1, duration: 0.05, ease: 'power4.out' }, S + 0.06)
        tl.to(cam, { rx: '+=0.02', y: '-=0.006', duration: 0.05, yoyo: true, repeat: 1 }, S + 0.06)
        tl.set(polaroidLayer, { opacity: 1 }, S + 0.12)
        tl.set(el.querySelectorAll('.stage, .props'), { autoAlpha: 0 }, S + 0.12)
        tl.set(cam, { lcdMode: 'review', af: 0 }, S + 0.12)
        tl.to(el.querySelectorAll('.chrome > *'), { opacity: 0, duration: 0.3 }, S + 0.12)
        tl.to(cam, { flash: 0, duration: 0.35, ease: 'power2.out' }, S + 0.1)
        tl.to(cam, { shutter: 0, duration: 0.22, ease: 'power2.out' }, S + 0.28)
        tl.to(flash, { opacity: 0, duration: 1.0, ease: 'power2.out' }, S + 0.22)
        tl.to(print, { exposure: 0, duration: 1.5, ease: 'power2.out' }, S + 0.2)

        // camera leaves: flash folds down, it pulls back and out to the right
        tl.to(cam, { popup: 0, duration: 0.28, ease: 'power2.in' }, S + 0.55)
        tl.to(cam, { x: 1.95, y: 0.18, z: 2.6, duration: 1.15, ease: 'power3.in' }, S + 0.75)
        tl.to(cam, { ry: PI + 1.35, rz: 0.22, rx: -0.12, duration: 1.15, ease: 'power2.in' }, S + 0.75)
        tl.set(cam, { visible: false }, S + 2.0)

        // ---------------------------------------------------------------
        // the print
        // ---------------------------------------------------------------
        const P = S + 1.15
        tl.to(print, { scale: printRest(window.innerWidth, window.innerHeight), y: 0.07, rot: -0.045, duration: 1.45, ease: 'expo.inOut' }, P)
        tl.to(print, { tiltX: -0.05, tiltY: 0.08, duration: 1.45, ease: 'power2.inOut' }, P)
        const K = P + 1.35
        tl.to(print, { shake: 1, duration: 0.22, ease: 'power2.out' }, K)
        tl.to(print, { shake: 0, duration: 0.8, ease: 'power2.out' }, K + 1.75)
        tl.to(print, { rot: 0.03, tiltX: 0, tiltY: 0, y: 0.04, duration: 1.1, ease: 'power3.out' }, K + 1.75)
        tl.to(print, { caption: 1, duration: 1.15, ease: 'power1.inOut' }, K + 2.45)
        tl.call(() => land(), [], K + 4.0)

        if (import.meta.env.DEV) Object.assign(window, { __intro: tl, __cam: cam, __print: print, __C: C })
        tl.play(0)
      }, el)
    }
    start()

    // running timecode (24 fps), like a slate
    const tick = () => {
      const t = master.current?.time() ?? 0
      const f = Math.floor(t * 24)
      const pad = (n: number) => String(n).padStart(2, '0')
      if (tcRef.current) tcRef.current.textContent = `TC ${pad(Math.floor(f / 86400))}:${pad(Math.floor(f / 1440) % 60)}:${pad(Math.floor(f / 24) % 60)}:${pad(f % 24)}`
    }
    gsap.ticker.add(tick)

    return () => {
      cancelled = true
      gsap.ticker.remove(tick)
      master.current?.kill()
      master.current = null
      ctx?.revert()
      el.querySelectorAll('.particle').forEach((p) => p.remove())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const onModelReady = () => {
    modelLoaded.current = true
    const resume = modelReady.current
    modelReady.current = () => {}
    resume()
  }

  return (
    <div className="intro" ref={root}>
      <NameStage />

      <div className="chrome" aria-hidden>
        <div className="tl">Studio 01 — Portrait session</div>
        <div className="tr">Talent · David Sike<br /><span className="dim">Canon EOS R50 · RF-S 18–45</span></div>
        <div className="bl" ref={tcRef}>TC 00:00:00:00</div>
        <div className="bc"><span className="rec" /><span ref={statusRef}>Call time</span></div>
      </div>

      <div className="layer layer-polaroid">
        <PolaroidScene s={print} layout={layout} active={printActive} onReady={onPrintReady} />
      </div>
      <div className="layer layer-camera">
        <CameraScene s={cam} lcd={lcd} onReady={onModelReady} />
      </div>
      <div className="layer layer-flash" />

      <button className="skip" onClick={skip} type="button">Skip intro</button>
    </div>
  )
}
