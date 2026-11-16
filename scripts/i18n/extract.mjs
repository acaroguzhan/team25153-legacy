// node scripts/i18n/extract.mjs  -> lists English strings missing from site/i18n/tr.json
import fs from 'fs'
import { transform, SKIP } from './lib.mjs'
const dict = fs.existsSync('site/i18n/tr.json') ? JSON.parse(fs.readFileSync('site/i18n/tr.json', 'utf8')) : {}
const all = new Set()
for (const f of fs.readdirSync('site').filter(f => f.endsWith('.html') && !SKIP.includes(f)))
  transform(fs.readFileSync('site/' + f, 'utf8'), s => (all.add(s), s))
const missing = [...all].filter(s => !(s in dict))
console.error(`${all.size} unique, ${missing.length} missing, ${missing.join('').length} chars`)
fs.writeFileSync(process.argv[2] || '/dev/stdout', JSON.stringify(Object.fromEntries(missing.map(s => [s, ''])), null, 1))
