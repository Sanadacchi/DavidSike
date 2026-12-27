import { useState, type FormEvent } from 'react'
import { login } from './api'

export function Login({ note, onIn }: { note: string; onIn: () => void }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setError('')
    try {
      await login(password)
      onIn()
    } catch (x) {
      setError((x as Error).message)
      setBusy(false)
    }
  }

  const text = error || note
  return (
    <main className="login">
      <div className="login-cam">
        <img src="/main/r50-back.webp" alt="" draggable={false} />
        <form onSubmit={submit}>
          <h1>David Sike</h1>
          <label htmlFor="password">Passcode</label>
          <div className="login-row">
            {/* lets password managers file it under one name */}
            <input type="text" name="username" value="david" autoComplete="username" readOnly hidden />
            <input id="password" type="password" autoComplete="current-password" autoFocus required value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
          </div>
          <p role="alert">{text}</p>
        </form>
      </div>
    </main>
  )
}
