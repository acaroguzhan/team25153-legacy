// node scripts/i18n/build-tr.mjs
// 1) adds an EN->TR language link to every English page header (idempotent)
// 2) writes site/tr/<page>.html: text from scripts/i18n/tr/*.json, links -> /tr/...
// Strings missing from the dictionary stay English (run extract.mjs to list them).
import fs from 'fs'
import { STATIC } from '../../src/lib/seoMeta.js'
import { transform, SKIP } from './lib.mjs'

const SKIP_TR = [...SKIP, 'privacy.html'] // legal text: needs a human/legal translation
const dir = 'scripts/i18n/tr'
const dict = Object.assign({}, ...fs.readdirSync(dir).filter(f => f.endsWith('.json'))
  .map(f => JSON.parse(fs.readFileSync(`${dir}/${f}`, 'utf8'))))

const pathOf = {}
for (const [p, m] of Object.entries(STATIC)) if (m.file) pathOf[m.file] = p
const files = fs.readdirSync('site').filter(f => f.endsWith('.html'))
for (const f of files) { const r = f.match(/^robots-(.+)\.html$/); if (r) pathOf[f] = '/robots/' + r[1] }
const trFiles = files.filter(f => pathOf[f] && !SKIP_TR.includes(f))
const trPaths = new Set(trFiles.map(f => pathOf[f]))
const toTr = p => (p === '/' ? '/tr' : '/tr' + p)

const BLOCK = /<!--lang-->[\s\S]*?<!--\/lang-->/
const link = (href, code, name) =>
  `<!--lang--><a class="navlink" href="${href}" hreflang="${code}" lang="${code}" title="${name}" style="font-weight:700;letter-spacing:.04em">${code.toUpperCase()}</a><!--/lang-->`

fs.mkdirSync('site/tr', { recursive: true })
let missing = new Set(), n = 0
for (const f of trFiles) {
  let en = fs.readFileSync('site/' + f, 'utf8')
  const enLink = link(toTr(pathOf[f]), 'tr', 'Türkçe')
  if (BLOCK.test(en)) en = en.replace(BLOCK, enLink)
  else if (en.includes('<a class="acct"')) en = en.replace('<a class="acct"', enLink + '\n<a class="acct"')
  fs.writeFileSync('site/' + f, en)

  let tr = transform(en, s => { if (!(s in dict)) missing.add(s); return dict[s] ?? s })
  tr = tr.replace('<html lang="en">', '<html lang="tr">')
  tr = tr.replace(/href="(\/[^"#?]*)/g, (m, p) => (trPaths.has(p.replace(/\/$/, '') || '/') ? `href="${toTr(p.replace(/\/$/, '') || '/')}` : m))
  tr = tr.replace(BLOCK, link(pathOf[f], 'en', 'English'))
  fs.writeFileSync('site/tr/' + f, tr); n++
}
console.log(`wrote ${n} Turkish pages; ${missing.size} strings left in English`)
if (process.argv[2] === '-v') console.log([...missing].filter(s => /[a-z]{4}/i.test(s)).join('\n'))
