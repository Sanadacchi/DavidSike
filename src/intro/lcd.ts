import * as THREE from 'three'
import type { CamState } from './state'
import type { NameLayout } from './NameStage'
import { drawName } from './draw'

/**
 * Paints the R50's rear screen: live view of the name with the shooting
 * info overlay, AF frame, then image review after the shot.
 */
export class LcdPainter {
  readonly canvas: HTMLCanvasElement
  readonly ctx: CanvasRenderingContext2D
  readonly texture: THREE.CanvasTexture
  layout: NameLayout | null = null
  private last = ''

  constructor(w = 1024, h = 683) {
    this.canvas = document.createElement('canvas')
    this.canvas.width = w
    this.canvas.height = h
    this.ctx = this.canvas.getContext('2d')!
    this.texture = new THREE.CanvasTexture(this.canvas)
    this.texture.colorSpace = THREE.SRGBColorSpace
    this.texture.anisotropy = 8
    // the screen quad is UV-mapped as seen from the front of the body: turn it round
    this.texture.flipY = false
    this.paintBlack()
  }

  private paintBlack() {
    this.ctx.fillStyle = '#000'
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height)
    this.texture.needsUpdate = true
  }

  private nameImg: HTMLCanvasElement | null = null
  private nameFor: NameLayout | null = null
  /**
   * The name is rasterised once, a little larger than the zoomed live view
   * needs; every frame after that is a cheap scaled image copy. Drawing big
   * text at a new scale each frame made the zoom stutter.
   */
  private nameImage(vw: number, vh: number) {
    if (!this.layout) return null
    if (this.nameImg && this.nameFor === this.layout) return this.nameImg
    const k = Math.max(this.canvas.width / vw, this.canvas.height / vh) * 1.4
    const c = document.createElement('canvas')
    c.width = Math.ceil(vw * k)
    c.height = Math.ceil(vh * k)
    drawName(c.getContext('2d')!, this.layout, vw, vh, 0, 0, c.width, c.height, '#141414')
    this.nameImg = c
    this.nameFor = this.layout
    return c
  }

  /** Paint every screen once (live with flash and focus, then review) so fonts and glyphs are ready before they're needed. */
  prewarm(s: CamState) {
    const fake = { ...s, lcdOn: 1, popup: 1, af: 2 }
    this.update(fake, 0)
    this.update({ ...fake, lcdMode: 'review' }, 0)
    this.last = ''
    this.update(s, 0)
  }

  update(s: CamState, time: number) {
    const key = [s.lcdOn.toFixed(2), s.lcdMode, s.liveZoom.toFixed(3), s.af, s.popup > 0.5, Math.floor(time * 4) % 2].join('|')
    if (key === this.last) return
    this.last = key
    const { ctx, canvas } = this
    const W = canvas.width
    const H = canvas.height
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, W, H)
    if (s.lcdOn <= 0.001) {
      this.texture.needsUpdate = true
      return
    }

    // ---- the image (what the sensor sees) ------------------------------
    ctx.save()
    const vw = window.innerWidth
    const vh = window.innerHeight
    // fit the viewport (the "scene") into the 3:2 frame, cropped like a lens would
    const scene = Math.max(W / vw, H / vh) * s.liveZoom
    const dw = vw * scene
    const dh = vh * scene
    const dx = (W - dw) / 2
    const dy = (H - dh) / 2
    ctx.fillStyle = s.lcdMode === 'review' ? '#f3f1ec' : '#e9e8e4'
    ctx.fillRect(0, 0, W, H)
    const img = this.nameImage(vw, vh)
    if (img) ctx.drawImage(img, dx, dy, dw, dh)
    // slight sensor vignette
    const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.3, W / 2, H / 2, W * 0.62)
    g.addColorStop(0, 'rgba(0,0,0,0)')
    g.addColorStop(1, 'rgba(0,0,0,0.22)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, W, H)
    ctx.restore()

    ctx.font = '500 26px "DM Mono", monospace'
    ctx.textBaseline = 'middle'
    const shadowText = (t: string, x: number, y: number, align: CanvasTextAlign = 'left', color = '#fff') => {
      ctx.textAlign = align
      ctx.fillStyle = 'rgba(0,0,0,0.55)'
      ctx.fillText(t, x + 1.5, y + 1.5)
      ctx.fillStyle = color
      ctx.fillText(t, x, y)
    }

    if (s.lcdMode === 'live') {
      // rule-of-thirds grid
      ctx.strokeStyle = 'rgba(255,255,255,0.28)'
      ctx.lineWidth = 1.5
      for (let i = 1; i < 3; i++) {
        ctx.beginPath()
        ctx.moveTo((W * i) / 3, 0)
        ctx.lineTo((W * i) / 3, H)
        ctx.moveTo(0, (H * i) / 3)
        ctx.lineTo(W, (H * i) / 3)
        ctx.stroke()
      }
      // top bar
      ctx.fillStyle = 'rgba(0,0,0,0.45)'
      ctx.fillRect(0, 0, W, 58)
      ctx.fillRect(0, H - 66, W, 66)
      shadowText('Av', 26, 30)
      shadowText('ONE SHOT', 96, 30)
      shadowText('RAW+L', W / 2, 30, 'center')
      if (s.popup > 0.5) {
        // flash-ready bolt drawn as a path: an emoji glyph would make the
        // browser hunt for a fallback font mid-animation
        shadowText('READY', W - 150, 30, 'right', '#ffd66b')
        const bx = W - 290
        for (const [o, col] of [[1.5, 'rgba(0,0,0,0.55)'], [0, '#ffd66b']] as const) {
          ctx.fillStyle = col
          ctx.beginPath()
          ctx.moveTo(bx + 12 + o, 14 + o)
          ctx.lineTo(bx + 2 + o, 33 + o)
          ctx.lineTo(bx + 10 + o, 33 + o)
          ctx.lineTo(bx + 6 + o, 47 + o)
          ctx.lineTo(bx + 18 + o, 26 + o)
          ctx.lineTo(bx + 10 + o, 26 + o)
          ctx.closePath()
          ctx.fill()
        }
      }
      // battery
      ctx.strokeStyle = '#fff'
      ctx.lineWidth = 3
      ctx.strokeRect(W - 86, 18, 52, 24)
      ctx.fillStyle = '#fff'
      ctx.fillRect(W - 34, 25, 5, 10)
      ctx.fillRect(W - 82, 22, 44, 16)
      // bottom info
      ctx.font = '500 30px "DM Mono", monospace'
      shadowText('1/125', 40, H - 33)
      shadowText('F5.6', 200, H - 33)
      shadowText('\u22123..2..1..\u25CF..1..2..+3', W / 2 + 40, H - 33, 'center')
      shadowText('ISO 100', W - 40, H - 33, 'right')
      ctx.font = '500 24px "DM Mono", monospace'
      shadowText('[ 999 ]', W - 40, 88, 'right')

      // AF frame around the name
      if (s.af > 0) {
        const locked = s.af >= 2
        const blink = !locked && Math.floor(time * 8) % 2 === 0
        if (!blink) {
          const bw = W * 0.64 * Math.min(1.15, s.liveZoom * 0.9)
          const bh = H * 0.36
          const x = (W - bw) / 2
          const y = (H - bh) / 2
          ctx.strokeStyle = locked ? '#3ee07a' : '#ffffff'
          ctx.lineWidth = locked ? 5 : 3
          const c = 26
          const corners: [number, number, number, number][] = [
            [x, y, 1, 1],
            [x + bw, y, -1, 1],
            [x, y + bh, 1, -1],
            [x + bw, y + bh, -1, -1],
          ]
          for (const [cx, cy, sx, sy] of corners) {
            ctx.beginPath()
            ctx.moveTo(cx + sx * c, cy)
            ctx.lineTo(cx, cy)
            ctx.lineTo(cx, cy + sy * c)
            ctx.stroke()
          }
          if (locked) {
            ctx.fillStyle = '#3ee07a'
            ctx.beginPath()
            ctx.arc(30, H - 100, 9, 0, Math.PI * 2)
            ctx.fill()
          }
        }
      }
    } else {
      // review: thin info strip like the camera's playback screen
      ctx.fillStyle = 'rgba(0,0,0,0.5)'
      ctx.fillRect(0, H - 60, W, 60)
      ctx.font = '500 24px "DM Mono", monospace'
      shadowText('1/125   F5.6   ISO 100   RF-S18-45mm', 26, H - 30)
      shadowText('IMG_0001.CR3', W - 26, H - 30, 'right')
    }

    // power-on fade
    if (s.lcdOn < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - s.lcdOn})`
      ctx.fillRect(0, 0, W, H)
    }
    this.texture.needsUpdate = true
  }
}
