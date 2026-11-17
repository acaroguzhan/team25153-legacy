// Password-gated reference documents shown at /admin in the flipbook viewer.
// Separate from the CMS accounts (data/users.json): one fixed login, and its
// tokens are signed with a derived key so they can never open /api/collections.
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { DATA_DIR } from './store.js'

const USER = 'admin'
const HASH = '$2b$12$ml9wUDmv4IhXcyXleNIQZub5Wfne8xJWW9GizGNyk8KRt7x2/E8b.'
const PDF = path.join(path.dirname(fileURLToPath(import.meta.url)), 'private', 'hornet-code-reference.pdf')

function key() {
  const f = path.join(DATA_DIR, '.jwt-secret')
  const base = process.env.JWT_SECRET || (fs.existsSync(f) ? fs.readFileSync(f, 'utf8').trim() : 'dev')
  return crypto.createHmac('sha256', base).update('reference-viewer').digest('hex')
}

// ponytail: in-memory per-IP throttle, resets on restart; fine for one login.
const fails = new Map()
const LIMIT = 8
const WINDOW = 15 * 60 * 1000

export function registerReference(app) {
  app.post('/api/reference/login', (req, res) => {
    // last hop = address the reverse proxy saw; earlier entries are client-supplied
    const ip = (req.headers['x-forwarded-for'] || '').split(',').pop().trim() || req.ip
    const now = Date.now()
    const rec = (fails.get(ip) || []).filter((t) => now - t < WINDOW)
    if (rec.length >= LIMIT) return res.status(429).json({ error: 'Too many attempts. Try again later.' })
    const { username, password } = req.body || {}
    const ok = username === USER && typeof password === 'string' && password.length < 200 && bcrypt.compareSync(password, HASH)
    if (!ok) {
      rec.push(now)
      fails.set(ip, rec)
      return res.status(401).json({ error: 'Wrong username or password' })
    }
    fails.delete(ip)
    res.json({ token: jwt.sign({ sub: USER, scope: 'reference' }, key(), { expiresIn: '12h' }) })
  })

  // Token via ?token= because pdf.js fetches the URL itself and can't set headers.
  app.get('/api/reference/pdf', (req, res) => {
    try {
      const t = jwt.verify(String(req.query.token || ''), key())
      if (t.scope !== 'reference') throw new Error('scope')
    } catch {
      return res.status(401).json({ error: 'Not authenticated' })
    }
    res.set({ 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' })
    res.type('application/pdf').sendFile(PDF)
  })
}
