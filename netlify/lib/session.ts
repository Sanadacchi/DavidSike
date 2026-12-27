import { createHash, createHmac, timingSafeEqual } from 'node:crypto'

/*
 * One passcode, kept in Netlify's environment variables. Signing in gives a
 * signed cookie that page scripts cannot read. Changing the passcode or the
 * GitHub token signs everyone out.
 */

const COOKIE = 'sike_admin'
const DAYS = 30
export const MIN_PASSWORD = 8

export const json = (status: number, body: unknown, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...headers },
  })

/** The two settings, or an answer that says what is missing. */
export function settings(): { password: string; token: string } | Response {
  const password = process.env.ADMIN_PASSWORD ?? ''
  const token = process.env.GITHUB_TOKEN ?? ''
  const missing = [!password && 'ADMIN_PASSWORD', !token && 'GITHUB_TOKEN'].filter(Boolean)
  if (missing.length) return json(503, { error: `The panel is not set up yet. Missing in Netlify: ${missing.join(' and ')}.` })
  if (password.length < MIN_PASSWORD) return json(503, { error: `ADMIN_PASSWORD in Netlify needs at least ${MIN_PASSWORD} characters.` })
  return { password, token }
}

const digest = (s: string) => createHash('sha256').update(s).digest()
const same = (a: string, b: string) => timingSafeEqual(digest(a), digest(b))
const sign = (exp: string, s: { password: string; token: string }) =>
  createHmac('sha256', digest(`${s.password}\0${s.token}`)).update(`session ${exp}`).digest('base64url')

export const passwordMatches = (given: unknown, s: { password: string }) => typeof given === 'string' && same(given, s.password)

const cookie = (value: string, age: number) => `${COOKIE}=${value}; Path=/api/admin; Max-Age=${age}; HttpOnly; Secure; SameSite=Strict`
export function newSession(s: { password: string; token: string }) {
  const exp = String(Date.now() + DAYS * 864e5)
  return cookie(`${exp}.${sign(exp, s)}`, DAYS * 86400)
}
export const endSession = () => cookie('', 0)

export function signedIn(req: Request, s: { password: string; token: string }) {
  const raw = (req.headers.get('cookie') ?? '').split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1)
  const [exp, mac] = (raw ?? '').split('.')
  return !!exp && !!mac && /^\d+$/.test(exp) && Number(exp) > Date.now() && same(mac, sign(exp, s))
}

/** Requests that change something must come from the panel's own page. */
export const sameOrigin = (req: Request) => req.headers.get('origin') === new URL(req.url).origin
