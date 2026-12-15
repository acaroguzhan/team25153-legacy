// Builds site/search-index.json (EN + TR) from the static pages.
// Run after editing any page in site/ or site/tr/:  node scripts/build-search-index.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { STATIC } from '../src/lib/seoMeta.js'

const SITE = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site')
const urlOf = (file) => {
  const hit = Object.entries(STATIC).find(([, m]) => m.file === file && !m.noindex)
  if (hit) return hit[0]
  const robot = file.match(/^robots-([a-z0-9-]+)\.html$/)
  if (robot) return `/robots/${robot[1]}`
  return file === 'starterbot.html' ? '/starterbot' : null
}
const text = (h) =>
  h.replace(/<(script|style|nav|footer)[\s\S]*?<\/\1>/gi, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&#?\w+;/g, ' ').replace(/\s+/g, ' ').trim()

const build = (dir, prefix) =>
  fs.readdirSync(dir).filter((f) => f.endsWith('.html')).flatMap((file) => {
    const u = urlOf(file)
    if (!u) return []
    const h = fs.readFileSync(path.join(dir, file), 'utf8')
    const meta = STATIC[u]
    const title = (!prefix && meta?.title) || (h.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s*\|.*$/, '').trim()
    const desc = (!prefix && meta?.description) || h.match(/<meta\s+name="description"\s+content="([^"]*)"/i)?.[1] || ''
    return [{ u: prefix + (u === '/' && prefix ? '' : u), t: title || file, d: desc, x: text(h).slice(0, 1500) }]
  })

fs.writeFileSync(path.join(SITE, 'search-index.json'),
  JSON.stringify({ en: build(SITE, ''), tr: build(path.join(SITE, 'tr'), '/tr') }))
console.log('search-index.json written')
