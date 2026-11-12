// First-party, privacy-friendly traffic counter.
//
// Counts page views (HTML responses to browsers) per day, with country, page,
// referrer host and device class. It does NOT store IP addresses, cookies or
// user agents: the IP is used only in memory to look up a country and to
// de-duplicate "visitors" within one day via a salted hash that is never
// written to disk.
//
// Country lookup uses DB-IP "IP to Country Lite" (CC BY 4.0, https://db-ip.com),
// read locally, so visitor IPs never leave the server.
import fs from 'node:fs'
import fsp from 'node:fs/promises'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import maxmind from 'maxmind'

import { DATA_DIR } from './store.js'
import { requireAuth } from './auth.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const GEO_FILE = path.join(__dirname, 'geo', 'dbip-country-lite.mmdb')
const STORE_FILE = path.join(DATA_DIR, 'analytics.json')
const TZ = 'Europe/Istanbul'
const KEEP_DAYS = 400
const MAX_KEYS = 150 // distinct pages / referrers per day; the rest is "other"

const BOT_RE = /bot|crawl|spider|slurp|headless|lighthouse|monitor|uptime|curl|wget|python-requests|go-http|axios|preview|facebookexternalhit|whatsapp|telegram|discord/i
const SKIP_PREFIX = ['/api', '/moodle-api', '/uploads', '/descartes', '/cms', '/admin', '/stats', '/ui-assets']

const dayFmt = new Intl.DateTimeFormat('en-CA', { timeZone: TZ })
const today = (now = new Date()) => dayFmt.format(now) // YYYY-MM-DD

let days = {}
let dirty = false
let geo = null
const seen = new Map() // day -> Set of salted visitor hashes (memory only)
const salt = crypto.randomBytes(16)

try {
  days = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')).days || {}
} catch {
  days = {}
}
try {
  geo = await maxmind.open(GEO_FILE)
} catch (e) {
  console.error('analytics: country database unavailable:', e?.message)
}

function empty() {
  return { views: 0, visitors: 0, pages: {}, countries: {}, referrers: {}, devices: {} }
}
function bump(obj, key) {
  if (!(key in obj) && Object.keys(obj).length >= MAX_KEYS) key = 'other'
  obj[key] = (obj[key] || 0) + 1
}

function clientIp(req) {
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean)
  return (xff[xff.length - 1] || req.socket.remoteAddress || '').replace(/^::ffff:/, '')
}
function deviceOf(ua) {
  if (/ipad|tablet/i.test(ua)) return 'tablet'
  if (/mobi|iphone|android/i.test(ua)) return 'mobile'
  return 'desktop'
}
function referrerOf(req) {
  try {
    const host = new URL(req.headers.referer).hostname.replace(/^www\./, '')
    return host === 'team25153.com' || host === String(req.headers.host).replace(/^www\./, '') ? null : host
  } catch {
    return null
  }
}

function record(req) {
  const ua = String(req.headers['user-agent'] || '')
  if (!ua || BOT_RE.test(ua)) return
  const ip = clientIp(req)
  const day = today()
  const d = (days[day] ||= empty())

  let page = req.path.replace(/\/+$/, '') || '/'
  page = page.slice(0, 120)
  let country = 'unknown'
  try {
    country = (geo && ip && geo.get(ip)?.country?.iso_code) || 'unknown'
  } catch {}

  d.views += 1
  bump(d.pages, page)
  bump(d.countries, country)
  bump(d.devices, deviceOf(ua))
  const ref = referrerOf(req)
  if (ref) bump(d.referrers, ref.slice(0, 80))

  const vid = crypto.createHash('sha256').update(salt).update(day).update(ip).update(ua).digest('base64url').slice(0, 16)
  let set = seen.get(day)
  if (!set) {
    for (const k of seen.keys()) if (k !== day) seen.delete(k)
    seen.set(day, (set = new Set()))
  }
  if (!set.has(vid)) {
    set.add(vid)
    d.visitors += 1
  }
  dirty = true
}

async function flush() {
  if (!dirty) return
  dirty = false
  const keep = Object.keys(days).sort().slice(-KEEP_DAYS)
  days = Object.fromEntries(keep.map((k) => [k, days[k]]))
  try {
    await fsp.mkdir(DATA_DIR, { recursive: true })
    const tmp = STORE_FILE + '.tmp'
    await fsp.writeFile(tmp, JSON.stringify({ days }))
    await fsp.rename(tmp, STORE_FILE)
  } catch (e) {
    dirty = true
    console.error('analytics: could not save:', e?.message)
  }
}
setInterval(flush, 60_000).unref()
for (const sig of ['SIGTERM', 'SIGINT']) {
  process.once(sig, () => {
    try {
      fs.mkdirSync(DATA_DIR, { recursive: true })
      if (dirty) fs.writeFileSync(STORE_FILE, JSON.stringify({ days }))
    } catch {}
    process.exit(0)
  })
}

export function analyticsMiddleware(req, res, next) {
  if (req.method === 'GET' && !SKIP_PREFIX.some((p) => req.path === p || req.path.startsWith(p + '/'))) {
    res.on('finish', () => {
      try {
        if (res.statusCode === 200 && String(res.getHeader('content-type') || '').includes('text/html')) record(req)
      } catch (e) {
        console.error('analytics: record failed:', e?.message)
      }
    })
  }
  next()
}

const sum = (acc, obj) => {
  for (const [k, v] of Object.entries(obj || {})) acc[k] = (acc[k] || 0) + v
}
const top = (obj, n) =>
  Object.entries(obj)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([name, value]) => ({ name, value }))

export function registerAnalytics(app) {
  // Admin-only summary for the dashboard at /stats.
  app.get('/api/analytics', requireAuth, (req, res) => {
    const n = Math.min(Math.max(parseInt(req.query.days, 10) || 30, 1), KEEP_DAYS)
    const series = []
    const pages = {}, countries = {}, referrers = {}, devices = {}
    let views = 0, visitors = 0
    const now = Date.now()
    for (let i = n - 1; i >= 0; i--) {
      const key = today(new Date(now - i * 86_400_000))
      const d = days[key] || empty()
      series.push({ date: key, views: d.views, visitors: d.visitors })
      views += d.views
      visitors += d.visitors // sum of daily uniques, not unique across days
      sum(pages, d.pages); sum(countries, d.countries); sum(referrers, d.referrers); sum(devices, d.devices)
    }
    const first = Object.keys(days).sort()[0] || null
    res.set('Cache-Control', 'no-store')
    res.json({
      days: n,
      since: first,
      totals: { views, visitors },
      series,
      countries: top(countries, 30),
      pages: top(pages, 15),
      referrers: top(referrers, 10),
      devices: top(devices, 5),
    })
  })
}
