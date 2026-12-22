import { Suspense, useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import gsap from 'gsap'
import { Environment, Lightformer, PerformanceMonitor, useGLTF } from '@react-three/drei'
import type { CamState } from './state'
import type { LcdPainter } from './lcd'

export const MODEL_URL = '/models/canon_r50.glb'
useGLTF.preload(MODEL_URL)

/* ---------------------------------------------------------------------- */
/* Materials: the glTF carries names, the look is finished here.            */
/* ---------------------------------------------------------------------- */

function makeMaterials(lcd: LcdPainter) {
  const phys = (p: THREE.MeshPhysicalMaterialParameters) => new THREE.MeshPhysicalMaterial(p)
  const map: Record<string, THREE.Material> = {
    Body: phys({ color: '#101012', roughness: 0.46, metalness: 0, clearcoat: 0.25, clearcoatRoughness: 0.55, specularIntensity: 0.6 }),
    BodySatin: phys({ color: '#141417', roughness: 0.32, clearcoat: 0.4, clearcoatRoughness: 0.3 }),
    Leatherette: phys({ color: '#0a0a0b', roughness: 0.82, sheen: 0.4, sheenRoughness: 0.8, sheenColor: new THREE.Color('#2a2a2e') }),
    Rubber: phys({ color: '#09090a', roughness: 0.9, sheen: 0.3, sheenRoughness: 0.9, sheenColor: new THREE.Color('#222') }),
    ButtonBlack: phys({ color: '#18181b', roughness: 0.34, clearcoat: 0.5, clearcoatRoughness: 0.25 }),
    Knurl: phys({ color: '#1c1c20', roughness: 0.38, metalness: 0.2, clearcoat: 0.3 }),
    MetalMount: phys({ color: '#d4d7dc', roughness: 0.18, metalness: 1 }),
    MetalDark: phys({ color: '#5c6067', roughness: 0.28, metalness: 1 }),
    MetalContacts: phys({ color: '#e1bd70', roughness: 0.22, metalness: 1 }),
    Print: new THREE.MeshStandardMaterial({ color: '#efefec', roughness: 0.6 }),
    PrintGrey: new THREE.MeshStandardMaterial({ color: '#8f9196', roughness: 0.6 }),
    RedAccent: phys({ color: '#d4111b', roughness: 0.3, clearcoat: 0.6, emissive: '#3a0003' }),
    LensGlass: phys({
      color: '#05070b',
      roughness: 0.02,
      metalness: 0,
      clearcoat: 1,
      clearcoatRoughness: 0,
      iridescence: 1,
      iridescenceIOR: 1.6,
      iridescenceThicknessMinimum: 260,
      iridescenceThicknessMaximum: 520,
      specularIntensity: 1,
      envMapIntensity: 1.6,
    }),
    EVFGlass: phys({ color: '#030304', roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0, envMapIntensity: 1.3 }),
    LCD: new THREE.MeshBasicMaterial({ map: lcd.texture, toneMapped: false }),
    FlashWindow: phys({ color: '#9b9a96', roughness: 0.25, emissive: '#fff8ee', emissiveIntensity: 0, clearcoat: 1 }),
    AFLamp: phys({ color: '#d9b48c', roughness: 0.2, emissive: '#ff9a3c', emissiveIntensity: 0 }),
    Interior: new THREE.MeshStandardMaterial({ color: '#020202', roughness: 1 }),
  }
  return map
}

type Parts = {
  root: THREE.Object3D
  shutter?: THREE.Object3D
  flash?: THREE.Object3D
  dial?: THREE.Object3D
  zoom?: THREE.Object3D
  power?: THREE.Object3D
  base: Map<THREE.Object3D, { p: THREE.Vector3; r: THREE.Euler }>
  flashMat: THREE.MeshPhysicalMaterial
  lampMat: THREE.MeshPhysicalMaterial
  size: number
}

function prepare(scene: THREE.Object3D, lcd: LcdPainter): Parts {
  const root = scene.clone(true)
  const mats = makeMaterials(lcd)
  root.traverse((o) => {
    const m = o as THREE.Mesh
    if (!m.isMesh) return
    const name = (m.material as THREE.Material).name
    const mat = mats[name]
    if (mat) m.material = mat
    m.castShadow = false
    m.receiveShadow = false
  })
  // center the whole camera on its own bounding box
  const box = new THREE.Box3().setFromObject(root)
  const c = box.getCenter(new THREE.Vector3())
  const size = box.getSize(new THREE.Vector3())
  const wrap = new THREE.Group()
  root.position.sub(c)
  wrap.add(root)

  const get = (n: string) => root.getObjectByName(n) ?? undefined
  const parts: Parts = {
    root: wrap,
    shutter: get('ShutterButton'),
    flash: get('PopupFlash'),
    dial: get('MainDial'),
    zoom: get('LensZoomRing'),
    power: get('PowerLever'),
    base: new Map(),
    flashMat: mats.FlashWindow as THREE.MeshPhysicalMaterial,
    lampMat: mats.AFLamp as THREE.MeshPhysicalMaterial,
    size: size.x,
  }
  for (const o of [parts.shutter, parts.flash, parts.dial, parts.zoom, parts.power]) {
    if (o) parts.base.set(o, { p: o.position.clone(), r: o.rotation.clone() })
  }
  return parts
}

/* ---------------------------------------------------------------------- */

function R50({ s, lcd, onReady }: { s: CamState; lcd: LcdPainter; onReady?: () => void }) {
  const { scene } = useGLTF(MODEL_URL)
  const parts = useMemo(() => prepare(scene, lcd), [scene, lcd])
  const group = useRef<THREE.Group>(null)
  const flashLight = useRef<THREE.PointLight>(null)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  const { gl, camera, scene: world, invalidate } = useThree()
  const warming = useRef(true)
  const ready = useRef(onReady)
  ready.current = onReady

  // Warm up before the camera is ever seen: compile every shader (in parallel
  // where the GPU driver allows it) and upload every buffer and texture with
  // one hidden render, so the entrance never stalls on first-use GPU work.
  useEffect(() => {
    let alive = true
    const g = group.current
    const show = () => {
      if (!g) return
      g.visible = true
      g.position.set(0, 0, 0)
      g.rotation.set(0, Math.PI, 0)
      g.scale.setScalar(1 / parts.size)
    }
    const hide = () => {
      if (g) g.visible = false
    }
    const warm = async () => {
      if (!g) return
      warming.current = true
      // The camera is only made visible inside synchronous blocks, so no
      // on-screen frame can ever draw it during the warm-up.
      show()
      let pending: Promise<unknown> | null = null
      try {
        pending = gl.compileAsync(world, camera) // collects the materials right away
      } catch {
        gl.compile(world, camera)
      }
      hide()
      if (pending) await pending.catch(() => {})
      if (!alive) return
      lcd.prewarm(s)
      gl.initTexture(lcd.texture)
      // one real draw into a tiny target uploads every buffer and finishes any pending program link
      show()
      const rt = new THREE.WebGLRenderTarget(64, 64)
      const prev = gl.getRenderTarget()
      gl.setRenderTarget(rt)
      gl.render(world, camera)
      gl.setRenderTarget(prev)
      rt.dispose()
      hide()
      warming.current = false
      invalidate() // repaint the visible canvas without the camera
      ready.current?.()
    }
    warm()
    return () => {
      alive = false
      hide()
    }
  }, [gl, camera, world, parts, lcd, s, invalidate])

  useFrame((st) => {
    const g = group.current
    if (!g || warming.current) return
    g.visible = s.visible
    const vp = st.viewport.getCurrentViewport(st.camera, tmp.set(0, 0, 0))
    // camera body about 34% of the screen width on landscape, more on portrait
    const target = Math.min(vp.width * (vp.aspect > 1 ? 0.24 : 0.46), vp.height * 0.4)
    const k = (target / parts.size) * s.scale
    g.scale.setScalar(k)
    g.position.set((s.x * vp.width) / 2, (s.y * vp.height) / 2, s.z)
    g.rotation.set(s.rx, s.ry, s.rz, 'YXZ')

    const b = parts.base
    if (parts.shutter) {
      const o = b.get(parts.shutter)!
      parts.shutter.position.y = o.p.y - s.shutter * 0.011
    }
    if (parts.flash) {
      const o = b.get(parts.flash)!
      parts.flash.rotation.x = o.r.x - s.popup * 0.62
      parts.flash.position.y = o.p.y + s.popup * 0.045
    }
    if (parts.dial) parts.dial.rotation.y = b.get(parts.dial)!.r.y + s.dial
    if (parts.zoom) parts.zoom.rotation.z = b.get(parts.zoom)!.r.z + s.zoom
    if (parts.power) parts.power.rotation.y = b.get(parts.power)!.r.y - s.power * 0.6

    parts.flashMat.emissiveIntensity = s.flash * 60
    parts.lampMat.emissiveIntensity = s.af === 1 ? 2.2 : 0
    if (flashLight.current) flashLight.current.intensity = s.flash * 900

    lcd.update(s, st.clock.elapsedTime)
  })

  return (
    <group ref={group} visible={false}>
      <primitive object={parts.root} />
      <pointLight ref={flashLight} position={[0.1, 0.5, 0.9]} distance={30} decay={1.5} intensity={0} color="#fff6ea" />
    </group>
  )
}

/** Renders only while the camera is on screen (plus a frame to hide it), so the GPU rests during the prep. */
function Driver({ s }: { s: CamState }) {
  const invalidate = useThree((st) => st.invalidate)
  useEffect(() => {
    let was = false
    const tick = () => {
      if (s.visible || was) invalidate()
      was = s.visible
    }
    gsap.ticker.add(tick)
    return () => gsap.ticker.remove(tick)
  }, [s, invalidate])
  return null
}

export function CameraScene({ s, lcd, onReady }: { s: CamState; lcd: LcdPainter; onReady?: () => void }) {
  // a hot or slow machine drops to fewer pixels instead of dropping frames
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5))
  return (
    <Canvas
      dpr={dpr}
      frameloop="demand"
      gl={{ alpha: true, antialias: true, powerPreference: 'high-performance' }}
      camera={{ position: [0, 0, 12], fov: 30, near: 0.1, far: 100 }}
      style={{ pointerEvents: 'none' }}
    >
      <ambientLight intensity={0.15} />
      <directionalLight
        position={[-5, 7, 9]}
        intensity={1.6}
      />
      <Environment resolution={512} frames={1}>
        {/* a white photo studio: big softboxes, a strip light, a bounce floor */}
        <Lightformer form="rect" intensity={2.4} color="#ffffff" position={[-4, 3, 5]} scale={[6, 4, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.6} color="#ffffff" position={[5, 2, 3]} scale={[4, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={3.2} color="#ffffff" position={[0, 6, -2]} scale={[10, 1.2, 1]} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={1.2} color="#f3f1ec" position={[0, -5, 2]} scale={[12, 6, 1]} target={[0, 0, 0]} />
        <Lightformer form="ring" intensity={2} color="#ffffff" position={[2, 1, 8]} scale={2} target={[0, 0, 0]} />
        <Lightformer form="rect" intensity={0.8} color="#ffffff" position={[-6, -1, -4]} scale={[3, 8, 1]} target={[0, 0, 0]} />
      </Environment>
      <Driver s={s} />
      <PerformanceMonitor
        flipflops={3}
        onDecline={() => setDpr(1)}
        onIncline={() => setDpr(Math.min(window.devicePixelRatio || 1, 1.5))}
        onFallback={() => setDpr(1)}
      />
      <Suspense fallback={null}>
        <R50 s={s} lcd={lcd} onReady={onReady} />
      </Suspense>
    </Canvas>
  )
}
