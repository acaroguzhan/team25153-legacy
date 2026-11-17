import { useEffect, useState } from 'react'

// /admin login. A valid session never reaches this page: the server answers
// GET /admin with the document itself (server/reference.js). So after a
// successful login we just reload.
export default function AdminReference() {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => { document.title = 'Admin | Cartesian Robotics #25153' }, [])

  const submit = async (e) => {
    e.preventDefault()
    setBusy(true); setError('')
    const f = new FormData(e.target)
    try {
      const r = await fetch('/api/reference/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: f.get('username'), password: f.get('password') }) })
      const body = await r.json().catch(() => ({}))
      if (!r.ok) throw new Error(body.error || 'Login failed')
      window.location.reload()
    } catch (err) { setError(err.message); setBusy(false) }
  }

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
