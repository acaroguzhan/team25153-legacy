// Renders the proof strip on the home pages from src/content/awards.json.
// Run: node scripts/build-stats.mjs
import fs from 'node:fs'
const { seasons } = JSON.parse(fs.readFileSync('src/content/awards.json', 'utf8'))
const awards = seasons.flatMap((s) => s.awards)
const stats = {
  en: [[awards.length, 'Awards'], [seasons.length, 'Seasons'], [awards.filter((a) => a.tier === 'championship').length, 'FIRST Championship award']],
  tr: [[awards.length, 'Ödül'], [seasons.length, 'Sezon'], [awards.filter((a) => a.tier === 'championship').length, 'FIRST Championship ödülü']],
}
const more = { en: ['/awards', 'All awards'], tr: ['/tr/awards', 'Tüm ödüller'] }
const A = '<!--stats:start-->', B = '<!--stats:end-->'
for (const [file, lang] of [['site/index.html', 'en'], ['site/tr/index.html', 'tr']]) {
  const items = stats[lang].map(([n, l]) => `<div class="pf"><b>${n}</b><span>${l}</span></div>`).join('')
  const html = `${A}\n<section class="proof" aria-label="${lang === 'tr' ? 'Başarılar' : 'Track record'}"><div class="proof-in">${items}<a class="pf-go" href="${more[lang][0]}">${more[lang][1]} →</a></div></section>\n${B}`
  let h = fs.readFileSync(file, 'utf8')
  if (h.includes(A)) h = h.replace(new RegExp(`${A}[\\s\\S]*?${B}`), html)
  else h = h.replace('<section id="robots"', html + '\n<section id="robots"')
  fs.writeFileSync(file, h)
}
