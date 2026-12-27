import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { contentFile, photosFile, problem } from '../main/content'
import { ApiError, arrived, load, logout, publish, upload, type Added, type Base } from './api'
import { base64, develop, photoId, shootId } from './develop'
import { Login } from './Login'
import { ShootList } from './ShootList'
import { ShootPage } from './ShootPage'
import { Words } from './Words'
import { Pictures, type Site } from './shared'

type Local = { photo: Blob; thumb: Blob; photoUrl: string; thumbUrl: string; sent?: { photo: string; thumb: string } }
type Status = { kind: 'idle' | 'busy' | 'good' | 'bad'; text: string; reload?: boolean }

const IDLE: Status = { kind: 'idle', text: '' }
const print = (s: Site) => contentFile(s.content) + photosFile(s.photos)

/** A shoot that is not on the site yet takes its web address from the name it ended up with. */
function named(s: Site, saved: string): Site {
  const isNew = (id: string) => !saved.includes(`"id": "${id}"`)
  const taken = new Set(s.content.shoots.map((x) => x.id).filter((id) => !isNew(id)))
  const shoots = s.content.shoots.map((x) => {
    if (!isNew(x.id)) return x
    const id = shootId(x.title, (y) => taken.has(y))
    taken.add(id)
    return { ...x, id }
  })
  return { ...s, content: { ...s.content, shoots } }
}
const message = (e: unknown) => (e instanceof Error ? e.message : 'Something went wrong. Try again.')

export default function Admin() {
  const [auth, setAuth] = useState<'checking' | 'in' | 'out'>('checking')
  const [site, setSite] = useState<Site | null>(null)
  const [past, setPast] = useState<Site[]>([])
  const [saved, setSaved] = useState('')
  const [base, setBase] = useState<Base | null>(null)
  const [commit, setCommit] = useState('')
  const [route, setRoute] = useState(() => window.location.hash.slice(1))
  const [status, setStatus] = useState<Status>(IDLE)
  const [publishing, setPublishing] = useState(false)
  const [reading, setReading] = useState<{ done: number; of: number } | null>(null)
  const [locals, setLocals] = useState<Record<string, Local>>({})
  const lastKey = useRef('')
  const live = useRef<Site | null>(null)
  // names used since the page opened stay taken, so an undo never brings back a clash
  const names = useRef(new Set<string>())

  const open = useCallback(async () => {
    try {
      const got = await load()
      const next = { content: got.content, photos: got.photos }
      live.current = next
      names.current = new Set(Object.keys(got.photos))
      setSite(next)
      setPast([])
      setSaved(print(next))
      setBase(got.base)
      setCommit(got.commit)
      setStatus(IDLE)
      setAuth('in')
    } catch (e) {
      setAuth('out')
      setStatus(e instanceof ApiError && e.status === 401 ? IDLE : { kind: 'bad', text: message(e) })
    }
  }, [])
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => void open(), [open])

  useEffect(() => {
    const on = () => {
      setRoute(window.location.hash.slice(1))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])

  /** Every edit goes through here. Edits with the same key in a row, such as typing, undo as one. */
  const edit = useCallback((key: string, change: (s: Site) => Site) => {
    const was = live.current
    if (!was) return
    const next = change(was)
    if (next === was) return
    live.current = next
    setSite(next)
    if (!key || key !== lastKey.current) setPast((p) => [...p.slice(-60), was])
    lastKey.current = key
    setStatus((s) => (s.kind === 'busy' ? s : IDLE))
  }, [])

  const undo = () => {
    const was = past.at(-1)
    if (!was) return
    live.current = was
    lastKey.current = ''
    setSite(was)
    setPast(past.slice(0, -1))
  }

  const dirty = useMemo(() => !!site && print(site) !== saved, [site, saved])
  useEffect(() => {
    if (!dirty && !publishing && !reading) return
    const on = (e: BeforeUnloadEvent) => e.preventDefault()
    window.addEventListener('beforeunload', on)
    return () => window.removeEventListener('beforeunload', on)
  }, [dirty, publishing, reading])

  /* new photos ------------------------------------------------------------ */

  const addPhotos = async (shoot: string, files: File[]) => {
    if (!files.length || reading) return
    const key = `add ${Date.now()}`
    const failed: string[] = []
    setStatus(IDLE)
    for (const [i, file] of files.entries()) {
      setReading({ done: i, of: files.length })
      try {
        const d = await develop(file)
        const id = photoId(file.name, (x) => names.current.has(x))
        names.current.add(id)
        setLocals((l) => ({ ...l, [id]: { photo: d.photo, thumb: d.thumb, photoUrl: URL.createObjectURL(d.photo), thumbUrl: URL.createObjectURL(d.thumb) } }))
        edit(key, (s) =>
          s.content.shoots.some((x) => x.id === shoot)
            ? {
                photos: { ...s.photos, [id]: d.data },
                content: { ...s.content, shoots: s.content.shoots.map((x) => (x.id === shoot ? { ...x, photos: [...x.photos, id] } : x)) },
              }
            : s,
        )
      } catch {
        failed.push(file.name)
      }
    }
    lastKey.current = ''
    setReading(null)
    if (failed.length) setStatus({ kind: 'bad', text: `Could not read ${failed.join(', ')}. Save ${failed.length > 1 ? 'them' : 'it'} as JPG and add ${failed.length > 1 ? 'them' : 'it'} again.` })
  }

  /* publishing ------------------------------------------------------------ */

  const watch = useRef<AbortController | null>(null)
  const send = async () => {
    if (!live.current || !base || publishing || reading) return
    const site = named(live.current, saved)
    const wrong = problem(site.content, site.photos)
    if (wrong) return setStatus({ kind: 'bad', text: wrong })
    watch.current?.abort()
    setPublishing(true)
    try {
      const fresh = Object.keys(site.photos).filter((id) => locals[id] && !saved.includes(`"${id}":{"w"`))
      const added: Added[] = []
      let next = 0
      const work = async () => {
        while (next < fresh.length) {
          const id = fresh[next++]
          const l = locals[id]
          const sent = l.sent ?? (await upload(await base64(l.photo), await base64(l.thumb)))
          setLocals((all) => ({ ...all, [id]: { ...all[id], sent } }))
          added.push({ id, ...sent })
          setStatus({ kind: 'busy', text: `Uploading photos, ${added.length} of ${fresh.length}` })
        }
      }
      setStatus({ kind: 'busy', text: fresh.length ? `Uploading photos, 0 of ${fresh.length}` : 'Publishing' })
      await Promise.all([work(), work()])
      setStatus({ kind: 'busy', text: 'Publishing' })
      const done = await publish({ base, ...site, added })
      const here = live.current.content.shoots.findIndex((s) => `shoot/${s.id}` === window.location.hash.slice(1))
      live.current = site
      setSite(site)
      if (here >= 0) {
        window.history.replaceState(null, '', `#shoot/${site.content.shoots[here].id}`)
        setRoute(window.location.hash.slice(1))
      }
      setBase(done.base)
      setSaved(print(site))
      setPast([])
      lastKey.current = ''
      if (!done.commit) return setStatus({ kind: 'good', text: 'Nothing had changed.' })
      setCommit(done.commit)
      setStatus({ kind: 'good', text: 'Published. The site updates in a minute or two.' })
      const w = (watch.current = new AbortController())
      void arrived(done.commit, w.signal).then((ok) => {
        if (w.signal.aborted) return
        setStatus(ok ? { kind: 'good', text: 'Your changes are live.' } : { kind: 'bad', text: 'Your changes are saved, but the site has not updated yet. Check the deploys in Netlify.' })
      })
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) {
        setAuth('out')
        setStatus({ kind: 'bad', text: 'Sign in again to publish. Your changes are still here.' })
      } else setStatus({ kind: 'bad', text: message(e), reload: e instanceof ApiError && e.status === 409 && !e.retry })
    } finally {
      setPublishing(false)
    }
  }

  const leave = async () => {
    if (dirty && !window.confirm('Sign out and lose the changes you have not published?')) return
    await logout().catch(() => null)
    live.current = null
    setSite(null)
    setSaved('')
    setLocals({})
    setStatus(IDLE)
    setAuth('out')
  }

  const pictures = useMemo(
    () => ({
      url: (id: string, size: 'photo' | 'thumb') => locals[id]?.[size === 'photo' ? 'photoUrl' : 'thumbUrl'] ?? `/photos/${id}${size === 'thumb' ? '-t' : ''}.webp`,
      // a photo published a moment ago is on GitHub before it is on the site
      spare: (id: string, size: 'photo' | 'thumb') => `https://raw.githubusercontent.com/Sanadacchi/DavidSike/${commit}/public/photos/${id}${size === 'thumb' ? '-t' : ''}.webp`,
    }),
    [locals, commit],
  )

  if (auth === 'checking') return <div className="checking" role="status">Opening the panel</div>
  // signing in again after the session ran out keeps the unpublished changes
  if (auth === 'out' || !site) return <Login note={status.text} onIn={() => (site ? (setAuth('in'), setStatus(IDLE)) : open())} />

  const shoot = site.content.shoots.find((s) => `shoot/${s.id}` === route)
  const words = route === 'words'

  return (
    <Pictures.Provider value={pictures}>
      <header className="bar">
        <a className="wordmark" href="#">David Sike</a>
        <nav>
          <a href="#" aria-current={!words || undefined}>Shoots</a>
          <a href="#words" aria-current={words || undefined}>Words</a>
          <a href="/?skip" target="_blank" rel="noreferrer">View site</a>
          <button type="button" className="plain" onClick={leave} disabled={publishing}>Sign out</button>
        </nav>
        <div className="bar-do">
          <button type="button" className="plain" onClick={undo} disabled={!past.length || publishing || !!reading}>Undo</button>
          <button type="button" className="publish" onClick={send} disabled={!dirty || publishing || !!reading}>{publishing ? 'Publishing' : 'Publish'}</button>
        </div>
      </header>

      <div className={`status ${reading ? 'busy' : status.kind}`} role="status">
        {reading ? `Reading photo ${reading.done + 1} of ${reading.of}` : status.text || (dirty ? 'You have changes that are not on the site yet. Publish once, when you are done.' : '')}
        {status.reload && <button type="button" className="plain" onClick={() => window.location.reload()}>Reload</button>}
      </div>

      <main inert={publishing}>
        {words ? (
          <Words site={site} edit={edit} />
        ) : shoot ? (
          <ShootPage key={shoot.id} shoot={shoot} site={site} edit={edit} reading={!!reading} onFiles={(f) => addPhotos(shoot.id, f)} />
        ) : (
          <ShootList site={site} edit={edit} />
        )}
      </main>
    </Pictures.Provider>
  )
}

