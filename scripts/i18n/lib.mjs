// Shared by extract/build: walks an HTML file and yields translatable strings
// (text nodes + a few attributes), skipping <style>/<script>.
export const SKIP = ['stats.html']
export const ATTRS = ['alt', 'title', 'aria-label', 'placeholder']
const norm = s => s.replace(/\s+/g, ' ').trim()

export function transform(html, fn) {
  // protect style/script blocks
  const hold = []
  html = html.replace(/<(style|script)\b[\s\S]*?<\/\1>/gi, m => (hold.push(m), `\u0000${hold.length - 1}\u0000`))
  // text nodes
  html = html.replace(/>([^<>]+)</g, (m, t) => {
    const n = norm(t)
    if (!n || /^[\s\d.,:;|/\-–—·•&#;a-z0-9]*$/i.test(n) && !/[a-z]{3}/i.test(n)) return m
    const lead = t.match(/^\s*/)[0], trail = t.match(/\s*$/)[0]
    return '>' + lead + fn(n) + trail + '<'
  })
  // attributes
  const re = new RegExp(`(\\s(?:${ATTRS.join('|')}|content)=")([^"]+)(")`, 'g')
  html = html.replace(/<(?:img|a|button|input|textarea|svg|meta)\b[^>]*>/gi, tag =>
    tag.replace(re, (m, a, v, b) => {
      if (/^\s*content=/.test(a) && !/name="description"|property="og:(title|description)"/.test(tag)) return m
      return /[a-z]{3}/i.test(v) && !/^(https?:|\/|#|mailto:)/.test(v) ? a + fn(norm(v)) + b : m
    }))
  return html.replace(/\u0000(\d+)\u0000/g, (_, i) => hold[i])
}
