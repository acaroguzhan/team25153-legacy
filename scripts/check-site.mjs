// Static site checks: node scripts/check-site.mjs  (exit 1 on any failure)
//  1. every internal href/src resolves to a file or a known route
//  2. every EN page has a TR twin (and vice versa), and the EN/TR switch links point at the twin
//  3. EN/TR structure matches: element counts and link targets (after stripping /tr)
import fs from 'node:fs'
import path from 'node:path'
import { STATIC } from '../src/lib/seoMeta.js'

const SITE = 'site'
// Routes served by the React app or the API, not by static files.
const APP = /^\/(api|lms|cms|flipbook|robots|assets|login|admin)(\/|$)/
const NO_TR = new Set(['judge.html', 'stats.html']) // app page, intentionally EN only
const errs = []
const err = (m) => errs.push(m)

const pages = (dir) => fs.readdirSync(dir).filter((f) => f.endsWith('.html')).sort()
const en = pages(SITE), tr = pages(path.join(SITE, 'tr'))
const read = (rel) => fs.readFileSync(path.join(SITE, rel), 'utf8')

const routeFiles = new Set(Object.values(STATIC).map((s) => s.file).filter(Boolean))
const known = new Set(Object.keys(STATIC))
const pathOf = {} // file -> public path, from the route table
for (const [p, s] of Object.entries(STATIC)) if (s.file) pathOf[s.file] = p
const enPath = (f) => pathOf[f] || '/' + f.slice(0, -5).replace(/^robots-/, 'robots/')

function resolves(u) {
  const p = u.split(/[?#]/)[0].replace(/^\/tr(?=\/|$)/, '')
  if (!p || p === '/') return true
  if (APP.test(p)) return true
  if (known.has(p)) return true
  for (const root of [SITE, 'public']) {
    const f = path.join(root, p)
    if (fs.existsSync(f) && fs.statSync(f).isFile()) return true
  }
  if (fs.existsSync(path.join(SITE, p + '.html'))) return true
  return false
}

const attrs = (h, re) => [...h.matchAll(re)].map((m) => m[1])
const links = (h) => attrs(h, /\b(?:href|src)="(\/[^"]*)"/g).filter((u) => !u.startsWith('//'))

// 1. links
for (const [dir, list] of [['', en], ['tr', tr]]) for (const f of list) {
  const rel = path.join(dir, f)
  for (const u of new Set(links(read(rel)))) if (!resolves(u)) err(`${rel}: broken link ${u}`)
}

// 2. pairing
for (const f of en) if (!tr.includes(f) && !NO_TR.has(f) && f !== '404.html') err(`${f}: no TR twin`)
for (const f of tr) if (!en.includes(f)) err(`tr/${f}: no EN twin`)
for (const f of en) {
  if (!tr.includes(f)) continue
  const sw = (h, to) => h.includes(`href="${to}"`) || (to === '/tr' && h.includes('href="/tr/"'))
  const enUrl = enPath(f)
  const trUrl = enUrl === '/' ? '/tr' : '/tr' + enUrl
  // viewer pages (portfolio-*) and 404 carry no switcher on purpose
  if (f === '404.html' || !/hreflang="tr"/.test(read(f))) continue
  if (!sw(read(f), trUrl)) err(`${f}: missing switch link to ${trUrl}`)
  if (!sw(read('tr/' + f), enUrl)) err(`tr/${f}: missing switch link to ${enUrl}`)
  if (!/<html[^>]*lang="tr"/.test(read('tr/' + f))) err(`tr/${f}: <html lang> is not tr`)
  if (!/<html[^>]*lang="en"/.test(read(f))) err(`${f}: <html lang> is not en`)
}
for (const f of routeFiles) if (!en.includes(f)) err(`seoMeta STATIC points at missing site/${f}`)

// 3. structure
const TAGS = ['section', 'h1', 'h2', 'h3', 'img', 'form', 'input', 'select', 'textarea', 'button', 'table', 'script', 'iframe']
// JSON-LD blocks are language-specific metadata, not page structure
const count = (h, t) => (h.replace(/<script[^>]*ld\+json[\s\S]*?<\/script>/gi, '').match(new RegExp(`<${t}[\\s>]`, 'gi')) || []).length
const norm = (u) => u.replace(/^\/tr(?=[/#?]|$)/, '').replace(/^(?=[#?])/, '/') || '/'
for (const f of en) {
  if (!tr.includes(f)) continue
  const a = read(f), b = read('tr/' + f)
  for (const t of TAGS) if (count(a, t) !== count(b, t)) err(`${f}: <${t}> count EN ${count(a, t)} vs TR ${count(b, t)}`)
  const la = new Set(links(a).map(norm)), lb = new Set(links(b).map(norm))
  for (const u of la) if (!lb.has(u)) err(`${f}: link ${u} only in EN`)
  for (const u of lb) if (!la.has(u)) err(`tr/${f}: link ${u} only in TR`)
}

console.log(`${en.length} EN + ${tr.length} TR pages checked, ${errs.length} problem(s)`)
for (const e of errs) console.log(' -', e)
process.exit(errs.length ? 1 : 0)
