import { useSyncExternalStore } from 'react'

/*
 * The page is drawn on a board that is scaled to fit the window:
 *  - wide windows: 1440x900, exactly as in Figma
 *  - upright windows: 390 wide, with a camera rebuilt to stand upright. Its
 *    screen grows taller with the window, so the whole camera always shows.
 * Playback opens inside the camera screen on big windows. On small ones it
 * fills the window instead (the "sheet"), at real pixel sizes.
 */
export type Layout = {
  tall: boolean
  sheet: boolean
  s: number
  w: number
  h: number
  vw: number
  vh: number
  /** how much small type has to grow to stay readable on a scaled-down board */
  type: number
}

const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v))

function read(): Layout {
  const vw = window.innerWidth
  const vh = window.innerHeight
  if (vw < vh) {
    const s = Math.min(vw / 390, vh / 640)
    return { tall: true, sheet: true, s, w: vw / s, h: vh / s, vw, vh, type: 1 }
  }
  const s = Math.min(vw / 1440, vh / 900)
  return { tall: false, sheet: s < 0.72, s, w: 1440, h: 900, vw, vh, type: clamp(1, 10 / (13 * s), 1.8) }
}

let now = read()
const subscribe = (fn: () => void) => {
  const on = () => {
    const next = read()
    if (next.vw === now.vw && next.vh === now.vh) return
    now = next
    fn()
  }
  window.addEventListener('resize', on)
  on()
  return () => window.removeEventListener('resize', on)
}

export const useLayout = () => useSyncExternalStore(subscribe, () => now)

/** Where the camera stands on the board, and its parts in camera units. */
export function camera(l: Layout) {
  if (!l.tall) {
    return { x: 160, y: 56, h: 831.5, lcd: { x: 125, y: 297, w: 611, h: 407 }, dial: { x: 874, y: 454, set: 43 }, play: { x: 824.5, y: 614.5 }, info: { x: 153, y: 215 }, menu: { x: 238, y: 215 } }
  }
  // 64 for the nav above, 58 for the notes and credit below, 279 for the camera around its screen
  const lcdH = Math.round(clamp(240, l.h - 64 - 58 - 279, 394))
  const h = lcdH + 279
  const dialY = lcdH + 199
  return {
    x: (l.w - 390) / 2,
    y: 62 + Math.max(0, l.h - 64 - 58 - h) * 0.42,
    h,
    lcd: { x: 37, y: 102, w: 315, h: lcdH },
    dial: { x: 195, y: dialY, set: 29 },
    play: { x: 68, y: dialY + 30 },
    info: { x: 44, y: 70 },
    menu: { x: 75.5, y: 70 },
  }
}

/** Playback on small windows: photo on top, or on the left when the window is wide. */
export function sheet(l: Layout) {
  if (l.vw < l.vh) {
    const u = clamp(0.85, Math.min(l.vw / 390, l.vh / 640), 1.7)
    return { u, row: false, photo: { w: l.vw, h: Math.round(l.vh - 276 * u) }, text: l.vw / u }
  }
  const u = clamp(0.8, Math.min(l.vh / 390, l.vw / 780), 1.5)
  const w = Math.round(Math.min(l.vw * 0.5, l.vw - 350 * u))
  return { u, row: true, photo: { w, h: l.vh }, text: (l.vw - w) / u }
}

/** Where the camera screen sits in the window, so the intro can land its print on it. */
export function lcdRect() {
  const l = read()
  const c = camera(l)
  const left = (l.vw - l.w * l.s) / 2
  const top = (l.vh - l.h * l.s) / 2
  return { x: left + (c.x + c.lcd.x) * l.s, y: top + (c.y + c.lcd.y) * l.s, w: c.lcd.w * l.s, h: c.lcd.h * l.s }
}
