import { useLayoutEffect, useRef } from 'react'

type Props = { text: string; max: number; className: string; as?: 'h1' | 'h2' }

/** Display type that shrinks from its baseline when a name is too long for its column. */
export function FitText({ text, max, className, as: Tag = 'h2' }: Props) {
  const ref = useRef<HTMLHeadingElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    let live = true
    const fit = () => {
      if (!live) return
      const k = Math.min(1, max / el.offsetWidth)
      el.style.transform = k < 1 ? `scale(${k})` : ''
    }
    fit()
    document.fonts.ready.then(fit)
    return () => {
      live = false
    }
  }, [text, max])
  return (
    <Tag ref={ref} className={className}>
      <span key={text} className="rise">{text}</span>
    </Tag>
  )
}
