import { useEffect, useRef, type PointerEvent, type RefObject } from 'react'

const angleAt = (el: Element, e: { clientX: number; clientY: number }) => {
  const r = el.getBoundingClientRect()
  return (Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180) / Math.PI
}

type Turn = {
  /** degrees since the last call */
  onTurn: (delta: number) => void
  /** let go; `moved` is false for a plain click */
  onEnd: (moved: boolean, e: PointerEvent) => void
}

/** Grab a round thing and turn it. */
export function useTurn({ onTurn, onEnd }: Turn) {
  const s = useRef<{ last: number; total: number } | null>(null)
  return {
    onPointerDown(e: PointerEvent) {
      if (e.button !== 0) return
      e.currentTarget.setPointerCapture(e.pointerId)
      s.current = { last: angleAt(e.currentTarget, e), total: 0 }
    },
    onPointerMove(e: PointerEvent) {
      if (!s.current) return
      const a = angleAt(e.currentTarget, e)
      const d = ((a - s.current.last + 540) % 360) - 180
      s.current.last = a
      s.current.total += Math.abs(d)
      if (s.current.total > 4) onTurn(d)
    },
    onPointerUp(e: PointerEvent) {
      if (!s.current) return
      const moved = s.current.total > 4
      s.current = null
      onEnd(moved, e)
    },
    onPointerCancel(e: PointerEvent) {
      if (!s.current) return
      s.current = null
      onEnd(true, e)
    },
  }
}

/** One step per flick of the wheel, however long the trackpad keeps coasting. */
export function useWheelStep(ref: RefObject<HTMLElement | null>, step: (dir: 1 | -1) => void) {
  const fn = useRef(step)
  useEffect(() => {
    fn.current = step
  })
  useEffect(() => {
    const el = ref.current
    if (!el) return
    let sum = 0
    let lock = 0
    let last = 0
    const on = (e: WheelEvent) => {
      e.preventDefault()
      if (e.ctrlKey) return
      const now = e.timeStamp
      if (now - last > 160) sum = 0
      last = now
      if (now < lock) return
      sum += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY
      if (Math.abs(sum) < 40) return
      fn.current(sum > 0 ? 1 : -1)
      sum = 0
      lock = now + 420
    }
    el.addEventListener('wheel', on, { passive: false })
    return () => el.removeEventListener('wheel', on)
  }, [ref])
}
