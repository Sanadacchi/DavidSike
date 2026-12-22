import { useEffect, useMemo, useRef } from 'react'
import gsap from 'gsap'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { printSize, type PolaroidState } from './state'
import type { NameLayout } from './NameStage'
import { drawName, grain, vignette } from './draw'

/*
 * The print. Its photo area starts exactly the size of the screen (so the
 * swap from the DOM name is invisible under the flash), then it shrinks to
 * reveal the white frame and gets shaken: a vertex shader bends the paper
 * like a real print held by its bottom edge, and lights the bends.
 */

const vert = /* glsl */ `
  uniform float uTime;
  uniform float uShake;
  uniform vec2 uSize;
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vBend;

  float bend(vec2 p) {
    float d = clamp((p.y + uSize.y * 0.5) / uSize.y, 0.0, 1.0); // 0 at the held edge
    float x = p.x / uSize.x;
    float h = uSize.y;
    float wave = sin(uTime * 26.0 - d * 4.2) * 0.07 * h * d * d;
    float flutter = sin(uTime * 17.0 + x * 7.0 + d * 3.0) * 0.018 * h * d;
    float curl = cos(x * 3.14159) * sin(uTime * 21.0) * 0.025 * h * d;
    float rest = (1.0 - uShake) * 0.006 * h * sin(uTime * 1.6 + x * 2.0) * d; // a breath of air
    return uShake * (wave + flutter + curl) + rest;
  }

  void main() {
    vUv = uv;
    vec3 p = position;
    float e = uSize.x * 0.004;
    float z = bend(p.xy);
    float zx = bend(p.xy + vec2(e, 0.0));
    float zy = bend(p.xy + vec2(0.0, e));
    vec3 n = normalize(vec3(-(zx - z) / e, -(zy - z) / e, 1.0));
    vNormal = normalize(normalMatrix * n);
    vBend = z;
    p.z += z;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`

const frag = /* glsl */ `
  uniform sampler2D uMap;
  uniform float uExposure;
  uniform vec4 uPhoto; // x0, y0, x1, y1 in uv
  varying vec2 vUv;
  varying vec3 vNormal;
  varying float vBend;

  void main() {
    vec4 c = texture2D(uMap, vUv);
    float inPhoto = step(uPhoto.x, vUv.x) * step(vUv.x, uPhoto.z) * step(uPhoto.y, vUv.y) * step(vUv.y, uPhoto.w);
    vec3 n = normalize(vNormal);
    vec3 L = normalize(vec3(-0.35, 0.55, 1.0));
    float diff = clamp(dot(n, L), 0.0, 1.0);
    vec3 col = c.rgb * (0.82 + 0.2 * diff);
    // glossy print surface catches the light on the bends
    vec3 H = normalize(L + vec3(0.0, 0.0, 1.0));
    float spec = pow(clamp(dot(n, H), 0.0, 1.0), 90.0);
    col += spec * (0.08 + 0.3 * inPhoto);
    // straight after the flash the print is blown out
    col = mix(col, vec3(1.0), uExposure);
    gl_FragColor = vec4(col, 1.0);
    #include <colorspace_fragment>
  }
`

type Build = {
  texture: THREE.CanvasTexture
  frameW: number
  frameH: number
  photoOffsetY: number // photo centre relative to frame centre (world)
  photo: THREE.Vector4
  /** the handwritten caption lives on its own small canvas, so writing it never re-uploads the whole print */
  cap: { canvas: HTMLCanvasElement; texture: THREE.CanvasTexture; w: number; h: number; cx: number; cy: number }
}

function buildPrint(layout: NameLayout | null, worldW: number): Build {
  const vw = window.innerWidth
  const vh = window.innerHeight
  const size = printSize(vw, vh)
  const pw = (size.w / vw) * worldW
  const ph = (size.h / vw) * worldW
  const unit = Math.min(pw, ph)
  // print proportions (wide instant film): thin top/sides, deep bottom
  const side = unit * 0.072
  const top = unit * 0.07
  const bottom = unit * 0.24
  const frameW = pw + side * 2
  const frameH = ph + top + bottom

  // only as many pixels as the screen can show when the photo fills it
  const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
  const texW = Math.round(Math.min(2048, Math.max(1024, size.w * dpr * (frameW / pw))))
  const pxPerUnit = texW / frameW
  const texH = Math.round(frameH * pxPerUnit)
  const canvas = document.createElement('canvas')
  canvas.width = texW
  canvas.height = texH
  const ctx = canvas.getContext('2d')!

  // paper
  ctx.fillStyle = '#f7f5f0'
  ctx.fillRect(0, 0, texW, texH)
  // faint paper tooth
  grain(ctx, 0, 0, texW, texH, 6)

  // photo
  const px = Math.round(side * pxPerUnit)
  const py = Math.round(top * pxPerUnit)
  const pW = Math.round(pw * pxPerUnit)
  const pH = Math.round(ph * pxPerUnit)
  ctx.fillStyle = '#fbfaf7'
  ctx.fillRect(px, py, pW, pH)
  if (layout) {
    // the name stays exactly where the page had it; the photo is a crop around it
    const k = pW / size.w
    drawName(ctx, layout, vw, vh, px - ((vw - size.w) / 2) * k, py - ((vh - size.h) / 2) * k, vw * k, vh * k, '#121110')
  }
  // warm print tone + vignette + grain
  ctx.fillStyle = 'rgba(255, 236, 205, 0.07)'
  ctx.fillRect(px, py, pW, pH)
  vignette(ctx, px, py, pW, pH, 0.1)
  grain(ctx, px, py, pW, pH, 16)
  // a hairline where the emulsion meets the frame
  ctx.strokeStyle = 'rgba(0,0,0,0.08)'
  ctx.lineWidth = 2
  ctx.strokeRect(px, py, pW, pH)

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 4

  // caption strip: the bottom border under the photo
  const capX = px
  const capY = py + pH
  const capW = pW
  const capH = texH - capY
  const capCanvas = document.createElement('canvas')
  capCanvas.width = capW
  capCanvas.height = capH
  const capTex = new THREE.CanvasTexture(capCanvas)
  capTex.colorSpace = THREE.SRGBColorSpace
  const cap = {
    canvas: capCanvas,
    texture: capTex,
    w: capW / pxPerUnit,
    h: capH / pxPerUnit,
    cx: (capX + capW / 2) / pxPerUnit - frameW / 2,
    cy: frameH / 2 - (capY + capH / 2) / pxPerUnit,
  }

  const photo = new THREE.Vector4(side / frameW, bottom / frameH, (side + pw) / frameW, (bottom + ph) / frameH)
  const photoOffsetY = (bottom - top) / 2
  return { texture, frameW, frameH, photoOffsetY, photo, cap }
}

function drawCaption(b: Build, t: number) {
  const c = b.cap.canvas
  const ctx = c.getContext('2d')!
  const w = c.width
  const h = c.height
  ctx.clearRect(0, 0, w, h)
  if (t <= 0) return
  ctx.save()
  ctx.beginPath()
  ctx.rect(0, 0, w * Math.min(1, t * 1.02), h)
  ctx.clip()
  ctx.fillStyle = '#23221f'
  const fsz = Math.min(h * 0.42, w * 0.095)
  ctx.font = `500 ${fsz}px Caveat, "Segoe Print", cursive`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.save()
  ctx.translate(w * 0.04, h * 0.5)
  ctx.rotate(-0.02)
  ctx.fillText('portfolio, vol. I', 0, 0)
  ctx.restore()
  const d = new Date()
  const date = `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${String(d.getFullYear()).slice(2)}`
  ctx.textAlign = 'right'
  ctx.font = `500 ${fsz * 0.72}px Caveat, "Segoe Print", cursive`
  ctx.fillText(date, w * 0.96, h * 0.54)
  ctx.restore()
}

function shadowTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')!
  ctx.filter = 'blur(18px)'
  ctx.fillStyle = 'rgba(0,0,0,1)'
  ctx.fillRect(40, 40, 176, 176)
  const t = new THREE.CanvasTexture(c)
  return t
}

function Print({ s, layout, onReady }: { s: PolaroidState; layout: NameLayout | null; onReady?: () => void }) {
  const { viewport, camera, gl } = useThree()
  const vp = viewport.getCurrentViewport(camera, new THREE.Vector3(0, 0, 0))
  const build = useMemo(() => buildPrint(layout, vp.width), [layout, vp.width, vp.height])
  const shadowTex = useMemo(() => shadowTexture(), [])
  const pivot = useRef<THREE.Group>(null)
  const shadow = useRef<THREE.Mesh>(null)
  const lastCap = useRef(-1)
  const mat = useRef<THREE.ShaderMaterial>(null)

  // upload the textures now, while nothing is moving, instead of on the first visible frame
  useEffect(() => {
    gl.initTexture(build.texture)
    gl.initTexture(build.cap.texture)
    gl.initTexture(shadowTex)
    onReady?.()
    return () => {
      build.texture.dispose()
      build.cap.texture.dispose()
    }
  }, [build, gl, shadowTex, onReady])

  const uniforms = useMemo(
    () => ({
      uMap: { value: build.texture },
      uTime: { value: 0 },
      uShake: { value: 0 },
      uExposure: { value: 1 },
      uSize: { value: new THREE.Vector2(build.frameW, build.frameH) },
      uPhoto: { value: build.photo },
    }),
    [build],
  )

  useFrame((st) => {
    const t = st.clock.elapsedTime
    // R3F hands the material its own copy of the uniforms: drive that one
    const u = (mat.current?.uniforms ?? uniforms) as typeof uniforms
    u.uTime.value = t
    u.uShake.value = s.shake
    u.uExposure.value = s.exposure
    u.uMap.value = build.texture
    const g = pivot.current
    if (!g) return
    // hand shake: a fast wrist rotation around the held bottom edge
    const w = Math.sin(t * Math.PI * 2 * 4.3)
    const w2 = Math.sin(t * Math.PI * 2 * 4.3 + 1.1)
    g.scale.setScalar(s.scale)
    g.position.set(
      s.x * vp.width * 0.5 + w * 0.035 * vp.width * s.shake * s.scale,
      s.y * vp.height * 0.5 + w2 * 0.02 * vp.height * s.shake * s.scale,
      0,
    )
    g.rotation.set(s.tiltX + w2 * 0.12 * s.shake, s.tiltY + w * 0.18 * s.shake, s.rot + w * 0.07 * s.shake)
    if (shadow.current) {
      const m = shadow.current.material as THREE.MeshBasicMaterial
      m.opacity = 0.32 * Math.max(0, Math.min(1, (1 - s.scale) * 3))
      shadow.current.position.set(build.frameW * 0.012 + w * 0.01 * s.shake, -build.frameH * 0.02, -0.4 - s.shake * 0.2)
    }
    const cap = Math.round(s.caption * 60) / 60
    if (cap !== lastCap.current) {
      lastCap.current = cap
      drawCaption(build, cap)
      build.cap.texture.needsUpdate = true
    }
  })

  return (
    <group ref={pivot}>
      {/* frame is offset so the photo (not the frame) is centred at scale 1 */}
      <group position={[0, -build.photoOffsetY, 0]}>
        <mesh ref={shadow} scale={[1.18, 1.16, 1]}>
          <planeGeometry args={[build.frameW, build.frameH]} />
          <meshBasicMaterial map={shadowTex} transparent opacity={0} depthWrite={false} color="#000" />
        </mesh>
        <mesh>
          <planeGeometry args={[build.frameW, build.frameH, 96, 72]} />
          <shaderMaterial ref={mat} key={build.texture.uuid} vertexShader={vert} fragmentShader={frag} uniforms={uniforms} side={THREE.DoubleSide} />
        </mesh>
        {/* the caption is only written once the print is still */}
        <mesh position={[build.cap.cx, build.cap.cy, 0.01]} renderOrder={2}>
          <planeGeometry args={[build.cap.w, build.cap.h]} />
          <meshBasicMaterial map={build.cap.texture} transparent depthTest={false} depthWrite={false} toneMapped={false} />
        </mesh>
      </group>
    </group>
  )
}

/** Renders only while the print is on screen (plus a frame to settle), so it costs nothing during the prep. */
function Driver({ active }: { active: () => boolean }) {
  const invalidate = useThree((st) => st.invalidate)
  useEffect(() => {
    let was = false
    const tick = () => {
      const on = active()
      if (on || was) invalidate()
      was = on
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [active, invalidate])
  return null
}

export function PolaroidScene({ s, layout, active, onReady }: { s: PolaroidState; layout: NameLayout | null; active: () => boolean; onReady?: () => void }) {
  return (
    <Canvas
      dpr={[1, 1.5]}
      flat
      frameloop="demand"
      gl={{ alpha: true, antialias: true }}
      camera={{ position: [0, 0, 10], fov: 30, near: 0.1, far: 100 }}
      style={{ pointerEvents: 'none' }}
    >
      <Driver active={active} />
      {layout && <Print s={s} layout={layout} onReady={onReady} />}
    </Canvas>
  )
}
