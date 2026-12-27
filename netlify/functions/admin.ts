import { PHOTO_ID, contentFile, photosFile, problem, tidy, type Content, type PhotoDb } from '../../src/main/content.ts'
import { GitHubError, blobSha, github, type TreeEntry } from '../lib/github.ts'
import { endSession, json, sameOrigin, settings, signedIn } from '../lib/session.ts'

const CONTENT = 'src/main/content.json'
const PHOTOS = 'src/main/photos.json'
const SHA = /^[0-9a-f]{40}$/

type Base = { content: string; photos: string }
type Publish = { base: Base; content: Content; photos: PhotoDb; added: { id: string; photo: string; thumb: string }[] }

const webp = (v: unknown, max: number): v is string => {
  if (typeof v !== 'string' || v.length > max || !/^[A-Za-z0-9+/]+={0,2}$/.test(v)) return false
  const head = Buffer.from(v.slice(0, 16), 'base64').toString('latin1')
  return head.startsWith('RIFF') && head.slice(8, 12) === 'WEBP'
}

const plural = (n: number, one: string) => `${n} ${one}${n === 1 ? '' : 's'}`

function summary(added: number, removed: number, before: Content, after: Content) {
  const old = new Set(before.shoots.map((s) => s.id))
  const now = new Set(after.shoots.map((s) => s.id))
  const fresh = after.shoots.filter((s) => !old.has(s.id)).map((s) => s.title)
  const gone = before.shoots.filter((s) => !now.has(s.id)).map((s) => s.title)
  const parts = [
    fresh.length && `new shoot ${fresh.join(', ')}`,
    gone.length && `removed shoot ${gone.join(', ')}`,
    added && `${plural(added, 'photo')} added`,
    removed && `${plural(removed, 'photo')} removed`,
  ].filter(Boolean)
  return `Admin panel: ${parts.join('; ') || 'edits'}`
}

async function publish(gh: ReturnType<typeof github>, body: Publish) {
  const { base, added } = body
  if (!base || !Array.isArray(added) || added.length > 500) return json(400, { error: 'The changes did not arrive whole. Try again.' })
  const wrong = problem(body.content, body.photos)
  if (wrong) return json(400, { error: wrong })
  const { content, photos } = tidy(body.content, body.photos)

  const head = await gh.head()
  const [oldContent, oldPhotos] = await Promise.all([gh.file(CONTENT, head), gh.file(PHOTOS, head)])
  if (oldContent.sha !== base.content || oldPhotos.sha !== base.photos) {
    return json(409, { error: 'The site was changed somewhere else since you opened this page. Reload to get the latest, then make your changes again.' })
  }
  const before = JSON.parse(oldPhotos.text) as PhotoDb

  const uploads = new Map<string, { photo: string; thumb: string }>()
  for (const a of added) {
    const ok = PHOTO_ID.test(a?.id) && SHA.test(a.photo) && SHA.test(a.thumb) && Object.hasOwn(photos, a.id) && !Object.hasOwn(before, a.id)
    if (!ok) return json(400, { error: 'One of the new photos did not arrive whole. Try again.' })
    uploads.set(a.id, a)
  }
  const missing = Object.keys(photos).find((id) => !Object.hasOwn(before, id) && !uploads.has(id))
  if (missing) return json(400, { error: `The photo ${missing} was not uploaded. Try again.` })
  const removed = Object.keys(before).filter((id) => !Object.hasOwn(photos, id))

  const files = { content: contentFile(content), photos: photosFile(photos) }
  const next: Base = { content: blobSha(files.content), photos: blobSha(files.photos) }
  if (next.content === base.content && next.photos === base.photos) return json(200, { commit: null, base })

  const file = (path: string, sha: string | null): TreeEntry => ({ path, mode: '100644', type: 'blob', sha })
  const [contentSha, photosSha] = await Promise.all([files.content, files.photos].map((t) => gh.blob(Buffer.from(t, 'utf8').toString('base64'))))
  const commit = await gh.commit(head, summary(uploads.size, removed.length, JSON.parse(oldContent.text) as Content, content), [
    file(CONTENT, contentSha),
    file(PHOTOS, photosSha),
    ...[...uploads].flatMap(([id, a]) => [file(`public/photos/${id}.webp`, a.photo), file(`public/photos/${id}-t.webp`, a.thumb)]),
    ...removed.flatMap((id) => [file(`public/photos/${id}.webp`, null), file(`public/photos/${id}-t.webp`, null)]),
  ])
  return json(200, { commit, base: next })
}

export default async (req: Request) => {
  const s = settings()
  if (s instanceof Response) return s
  const action = `${req.method} ${new URL(req.url).pathname.replace(/^\/api\/admin\/?/, '').replace(/\/$/, '')}`
  if (req.method !== 'GET' && !sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  if (action === 'POST logout') return json(200, { ok: true }, { 'set-cookie': endSession() })
  if (!signedIn(req, s)) return json(401, { error: 'Sign in first.' })

  const gh = github(s.token)
  try {
    if (action === 'GET content') {
      const head = await gh.head()
      const [content, photos] = await Promise.all([gh.file(CONTENT, head), gh.file(PHOTOS, head)])
      return json(200, {
        commit: head,
        base: { content: content.sha, photos: photos.sha },
        content: JSON.parse(content.text),
        photos: JSON.parse(photos.text),
      })
    }
    if (action === 'POST photo') {
      const b = (await req.json().catch(() => null)) as { photo?: unknown; thumb?: unknown } | null
      if (!webp(b?.photo, 4_000_000) || !webp(b.thumb, 400_000)) return json(400, { error: 'That photo could not be read.' })
      const [photo, thumb] = [await gh.blob(b.photo), await gh.blob(b.thumb)]
      return json(200, { photo, thumb })
    }
    if (action === 'POST publish') {
      const b = (await req.json().catch(() => null)) as Publish | null
      if (!b) return json(400, { error: 'The changes did not arrive whole. Try again.' })
      return await publish(gh, b)
    }
    return json(404, { error: 'Not found.' })
  } catch (e) {
    console.error(e)
    if (!(e instanceof GitHubError)) return json(500, { error: 'Something went wrong. Nothing was published.' })
    if (e.status === 429 || /rate limit/i.test(e.message)) return json(429, { error: 'GitHub asked to slow down. Wait a minute and publish again.' })
    if ([401, 403, 404].includes(e.status)) return json(502, { error: 'GitHub refused the key. It may have expired: make a new GITHUB_TOKEN and put it in Netlify.' })
    if (e.status === 409 || e.status === 422) return json(409, { error: 'The site changed while you were publishing. Try again.', retry: true })
    return json(502, { error: 'GitHub is not answering. Try again in a minute.' })
  }
}

export const config = { path: ['/api/admin/content', '/api/admin/photo', '/api/admin/publish', '/api/admin/logout'] }
