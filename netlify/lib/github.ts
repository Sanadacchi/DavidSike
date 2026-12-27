import { createHash } from 'node:crypto'

const REPO = 'Sanadacchi/DavidSike'
const BRANCH = 'main'
/** GitHub's private address for the account, so no real email address lands in the public history. */
const AUTHOR = { name: 'David Sike', email: '169895961+Sanadacchi@users.noreply.github.com' }

export class GitHubError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export type TreeEntry = { path: string; mode: '100644'; type: 'blob'; sha: string | null }

export function github(token: string) {
  const call = async <T>(method: string, path: string, body?: unknown): Promise<T> => {
    const res = await fetch(`https://api.github.com/repos/${REPO}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${token}`,
        accept: 'application/vnd.github+json',
        'x-github-api-version': '2022-11-28',
        'user-agent': 'portfolio-admin',
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (!res.ok) {
      const { message = '' } = (await res.json().catch(() => ({}))) as { message?: string }
      throw new GitHubError(res.status, message)
    }
    return (await res.json()) as T
  }

  return {
    head: async () => (await call<{ object: { sha: string } }>('GET', `/git/ref/heads/${BRANCH}`)).object.sha,
    file: async (path: string, ref: string) => {
      const f = await call<{ sha: string; content: string; encoding: string }>('GET', `/contents/${path}?ref=${ref}`)
      if (f.encoding === 'base64') return { sha: f.sha, text: Buffer.from(f.content, 'base64').toString('utf8') }
      // over 1 MB the contents come from the blob instead
      const b = await call<{ content: string }>('GET', `/git/blobs/${f.sha}`)
      return { sha: f.sha, text: Buffer.from(b.content, 'base64').toString('utf8') }
    },
    blob: async (base64: string) => (await call<{ sha: string }>('POST', '/git/blobs', { content: base64, encoding: 'base64' })).sha,
    /** Everything in one commit, which Netlify turns into one deploy. */
    commit: async (parent: string, message: string, entries: TreeEntry[]) => {
      const { tree } = await call<{ tree: { sha: string } }>('GET', `/git/commits/${parent}`)
      const next = await call<{ sha: string }>('POST', '/git/trees', { base_tree: tree.sha, tree: entries })
      const made = await call<{ sha: string }>('POST', '/git/commits', { message, tree: next.sha, parents: [parent], author: AUTHOR, committer: AUTHOR })
      await call('PATCH', `/git/refs/heads/${BRANCH}`, { sha: made.sha, force: false })
      return made.sha
    },
  }
}

export const blobSha = (text: string) => {
  const b = Buffer.from(text, 'utf8')
  return createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex')
}
