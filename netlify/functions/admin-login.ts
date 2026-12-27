import { json, newSession, passwordMatches, sameOrigin, settings } from '../lib/session.ts'

export default async (req: Request) => {
  if (req.method !== 'POST') return json(405, { error: 'Not allowed.' })
  const s = settings()
  if (s instanceof Response) return s
  if (!sameOrigin(req)) return json(403, { error: 'Not allowed.' })
  const body = (await req.json().catch(() => null)) as { password?: unknown } | null
  if (!passwordMatches(body?.password, s)) return json(401, { error: 'That passcode is not right.' })
  return json(200, { ok: true }, { 'set-cookie': newSession(s) })
}

// at most 6 tries in three minutes from one address, because a passcode is short
export const config = {
  path: '/api/admin/login',
  rateLimit: { windowLimit: 6, windowSize: 180, aggregateBy: ['ip', 'domain'] },
}
