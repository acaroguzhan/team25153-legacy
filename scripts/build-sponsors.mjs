// Renders the sponsor grids in site/index.html and site/tr/index.html from site/sponsors.json.
// Run: node scripts/build-sponsors.mjs
import fs from 'node:fs'
const S = JSON.parse(fs.readFileSync('site/sponsors.json', 'utf8'))
const A = '<!--sponsors:start-->', B = '<!--sponsors:end-->'
const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

const render = (lang) => S.tiers.map((t) => {
  const cards = S.sponsors.filter((s) => s.tier === t.id).map((s) =>
    `<div style="background:#FFFFFF;border:1px solid var(--grid);border-radius:2px;height:${t.cardHeight}px;display:flex;align-items:center;justify-content:center">\n` +
    `<img src="/ui-assets/${s.file}" alt="${esc(s.alt[lang])}" style="${s.style}" width="${s.w}" height="${s.h}" loading="lazy" decoding="async">\n</div>`).join('\n')
  return `<p style="${t.labelStyle}">${esc(t.label[lang])}</p>\n\n<div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(${t.minCol}px,1fr));gap:16px">\n${cards}\n</div>`
}).join('\n\n')

for (const [file, lang] of [['site/index.html', 'en'], ['site/tr/index.html', 'tr']]) {
  let h = fs.readFileSync(file, 'utf8')
  if (!h.includes(A)) { // first run: wrap the existing block in markers
    const start = h.indexOf(`<p style="${S.tiers[0].labelStyle}">`)
    const end = h.indexOf('\n</div>\n</section>', start)
    if (start < 0 || end < 0) throw new Error(`${file}: sponsor block not found`)
    h = h.slice(0, start) + A + h.slice(start, end) + B + h.slice(end)
  }
  const i = h.indexOf(A), j = h.indexOf(B)
  const out = h.slice(0, i + A.length) + '\n' + render(lang) + '\n' + h.slice(j)
  fs.writeFileSync(file, out)
}
