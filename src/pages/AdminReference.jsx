import { useCallback, useEffect, useRef, useState } from 'react'
import { LogOut, Download } from 'lucide-react'
import { openFlipbook } from '../utils/loadFlipbook'

// /admin — login, then the Hornet Code Reference PDF in the same dFlip viewer
// the portfolios use. The PDF is served only to a valid session cookie (server/reference.js).
const TITLE = 'Hornet Code Reference'

const pdfUrl = '/api/reference/pdf'

function Viewer({ onLogout }) {
  const ref = useRef(null)
  const [err, setErr] = useState('')

  useEffect(() => {
    // Probe first so an expired session returns to the login screen instead of a dead viewer.
    fetch(pdfUrl, { method: 'HEAD' }).then((r) => {
      if (r.status === 401) return onLogout()
      return openFlipbook(ref, { pdfUrl, title: TITLE, slug: 'hornet-code-reference' })
    }).catch(() => setErr('Could not load the document.'))
  }, [onLogout])

  return (
    <div className="w-screen h-screen bg-[#0d1117] relative overflow-hidden">
      <div className="absolute top-0 left-0 right-0 z-20 flex items-center justify-between px-8 py-6 bg-gradient-to-b from-[#0d1117]/90 to-transparent">
        <h1 className="text-white text-xl font-bold">{TITLE}</h1>
        <div className="flex items-center gap-4">
          <a href={pdfUrl} download="hornet-code-reference.pdf" className="flex items-center gap-2 text-sm text-white hover:opacity-80"><Download size={18} />PDF</a>
          <button onClick={onLogout} className="flex items-center gap-2 text-sm text-white hover:opacity-80" aria-label="Log out"><LogOut size={18} />Log out</button>
        </div>
      </div>
      <div className="absolute inset-0 pt-24 pb-4"><div className="w-full h-full max-w-[90%] mx-auto" ref={ref} /></div>
      {err && <p className="absolute inset-0 flex items-center justify-center text-white">{err}</p>}
    </div>
  )
}

export default function AdminReference() {
  const [authed, setAuthed] = useState(null) // null = checking
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { fetch('/api/reference/session').then((r) => setAuthed(r.ok)).catch(() => setAuthed(false)) }, [])

  const logout = useCallback(() => { fetch('/api/reference/logout', { method: 'POST' }).finally(() => setAuthed(false)) }, [])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const f = new FormData(e.target)
    try {
      const r = await fetch('/api/reference/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: f.get('username'), password: f.get('password') }) })
      const body = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(body.error || 'Login failed')
      setAuthed(true)
    } catch (err) { setError(err.message) } finally { setBusy(false) }
  }

  useEffect(() => { document.title = 'Admin | Cartesian Robotics #25153' }, [])

  if (authed === null) return <div className="w-screen h-screen bg-[#0d1117]" />
  if (authed) return <Viewer onLogout={logout} />

  return (
    <div className="w-screen h-screen bg-[#0d1117] flex items-center justify-center px-6">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-md p-8 shadow-[10px_10px_0_#832A22]">
        <img src="/ui-assets/brand/cartesian-wordmark-crimson.png" alt="Cartesian Robotics" className="h-8 w-auto mb-6" />
        <h1 className="text-xl font-bold mb-6 text-[#1C2433]">Admin login</h1>
        <label className="block text-sm font-medium mb-1" htmlFor="u">Username</label>
        <input id="u" name="username" autoComplete="username" required className="w-full border border-gray-400 rounded px-3 py-2 mb-4" />
        <label className="block text-sm font-medium mb-1" htmlFor="p">Password</label>
        <input id="p" name="password" type="password" autoComplete="current-password" required className="w-full border border-gray-400 rounded px-3 py-2 mb-4" />
        {error && <p role="alert" className="text-sm text-red-700 mb-4">{error}</p>}
        <button disabled={busy} className="w-full bg-[#832A22] text-white font-semibold rounded py-2.5 hover:bg-[#6E231D] disabled:opacity-60">{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
    </div>
  )
}
