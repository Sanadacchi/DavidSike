import { createContext, useContext, useState } from 'react'
import type { Content, PhotoDb, ShootData } from '../main/content'

export type Site = { content: Content; photos: PhotoDb }
export type Edit = (key: string, change: (s: Site) => Site) => void

type Size = 'photo' | 'thumb'
export const Pictures = createContext<{ url: (id: string, size: Size) => string; spare: (id: string, size: Size) => string }>({
  url: () => '',
  spare: () => '',
})

export function Picture({ id, size = 'thumb', alt = '', ...rest }: { id: string; size?: Size; alt?: string; className?: string; style?: React.CSSProperties }) {
  const p = useContext(Pictures)
  const [failed, setFailed] = useState('')
  const url = p.url(id, size)
  return <img {...rest} src={failed === url ? p.spare(id, size) : url} alt={alt} loading="lazy" draggable={false} onError={() => setFailed(url)} />
}

export const withShoots = (s: Site, shoots: ShootData[]): Site => ({ ...s, content: { ...s.content, shoots } })
export const withShoot = (s: Site, id: string, change: (x: ShootData) => ShootData) =>
  withShoots(s, s.content.shoots.map((x) => (x.id === id ? change(x) : x)))

export function moved<T>(list: T[], from: number, to: number) {
  if (from === to || from < 0 || to < 0 || to >= list.length) return list
  const next = [...list]
  next.splice(to, 0, ...next.splice(from, 1))
  return next
}

export const without = (db: PhotoDb, ids: string[]) => Object.fromEntries(Object.entries(db).filter(([id]) => !ids.includes(id)))
export const count = (n: number) => `${n} photo${n === 1 ? '' : 's'}`
