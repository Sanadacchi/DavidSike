import type { Content, PhotoDb } from '../main/content'

export type Base = { content: string; photos: string }
export type Loaded = { commit: string; base: Base; content: Content; photos: PhotoDb }
export type Added = { id: string; photo: string; thumb: string }

export class ApiError extends Error {
  status: number
  retry: boolean
  constructor(status: number, message: string, retry = false) {
    super(message)
    this.status = status
    this.retry = retry
  }
}

async function call<T>(method: string, action: string, body?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(`/api/admin/${action}`, {
      method,
      headers: body ? { 'content-type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch {
    throw new ApiError(0, 'No connection. Check the internet and try again.')
  }
  const data = (await res.json().catch(() => null)) as (T & { error?: string; retry?: boolean }) | null
  if (!res.ok || !data) {
    const fallback = res.status === 429 ? 'Too many tries. Wait three minutes.' : 'The server did not answer. Try again in a minute.'
    throw new ApiError(res.status, data?.error ?? fallback, data?.retry)
  }
  return data
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Uploads are worth another go when the line drops or GitHub asks to slow down. */
async function patiently<T>(run: () => Promise<T>): Promise<T> {
  for (let i = 0; ; i++) {
    try {
      return await run()
    } catch (e) {
      const s = e instanceof ApiError ? e.status : -1
      if (i >= 3 || !(s === 0 || s === 429 || s >= 500) || s === 503) throw e
      await wait(s === 429 ? 30000 : 2000 * 2 ** i)
    }
  }
}

export const login = (password: string) => call('POST', 'login', { password })
export const logout = () => call('POST', 'logout', {})
export const load = () => call<Loaded>('GET', 'content')
export const upload = (photo: string, thumb: string) => patiently(() => call<{ photo: string; thumb: string }>('POST', 'photo', { photo, thumb }))

export async function publish(body: { base: Base; content: Content; photos: PhotoDb; added: Added[] }) {
  const go = () => call<{ commit: string | null; base: Base }>('POST', 'publish', body)
  try {
    return await go()
  } catch (e) {
    if (e instanceof ApiError && e.retry) return go()
    throw e
  }
}

/** Resolves true once the live site is the one made from this commit. */
export async function arrived(commit: string, signal: AbortSignal) {
  for (let i = 0; i < 40 && !signal.aborted; i++) {
    await wait(10000)
    const live = await fetch('/version.json', { cache: 'no-store' }).then((r) => r.json()).catch(() => null)
    if (live?.commit === commit) return true
  }
  return false
}
