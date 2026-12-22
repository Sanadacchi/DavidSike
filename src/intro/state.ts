/** Everything the director animates for the 3D camera. GSAP tweens it, R3F reads it each frame. */
export type CamState = {
  visible: boolean
  /** position as a fraction of the half-viewport (x: -1 left … 1 right) */
  x: number
  y: number
  z: number
  rx: number
  ry: number
  rz: number
  scale: number
  shutter: number // 0 up … 1 fully pressed
  popup: number // pop-up flash 0 closed … 1 raised
  flash: number // flash tube brightness
  zoom: number // zoom ring rotation (rad)
  dial: number // main dial rotation (rad)
  power: number // power lever 0 off … 1 on
  // LCD
  lcdOn: number // 0 black … 1 on
  lcdMode: 'live' | 'review'
  liveZoom: number // live-view magnification
  af: number // 0 nothing, 1 searching, 2 locked (green)
}

export const makeCamState = (): CamState => ({
  visible: false,
  x: 1.9,
  y: -0.1,
  z: 1.4,
  rx: 0.05,
  ry: Math.PI + 1.25,
  rz: 0.12,
  scale: 1,
  shutter: 0,
  popup: 0,
  flash: 0,
  zoom: 0,
  dial: 0,
  power: 0,
  lcdOn: 0,
  lcdMode: 'live',
  liveZoom: 1,
  af: 0,
})

/**
 * The photo on the print, in pixels. It covers the screen on ordinary wide
 * windows; on upright or very wide ones it keeps the shape of a real print.
 */
export function printSize(vw: number, vh: number) {
  return { w: Math.min(vw, vh * 1.75), h: Math.min(vh, vw / 0.96) }
}

/** How far the print shrinks: the framed print should sit comfortably in the window. */
export function printRest(vw: number, vh: number) {
  const p = printSize(vw, vh)
  const m = Math.min(p.w, p.h)
  if (p.w / p.h > 1.25) return 0.5
  return Math.min(0.72, (vw * 0.8) / (p.w + m * 0.144), (vh * 0.62) / (p.h + m * 0.31))
}

export type PolaroidState = {
  /** 1 = photo area fills the viewport, smaller = the print shrinks */
  scale: number
  x: number
  y: number
  rot: number
  /** 1 = blown out white (straight after the flash) … 0 normal */
  exposure: number
  /** 0 still … 1 being shaken hard */
  shake: number
  /** how much of the handwritten caption is written (0…1) */
  caption: number
  tiltX: number
  tiltY: number
}

export const makePolaroidState = (): PolaroidState => ({
  scale: 1,
  x: 0,
  y: 0,
  rot: 0,
  exposure: 1,
  shake: 0,
  caption: 0,
  tiltX: 0,
  tiltY: 0,
})
