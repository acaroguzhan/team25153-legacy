/* Shared extras for the static pages: event strip, site search (press "/" or
   Ctrl/⌘+K), Turkish-visitor banner. Language comes from <html lang>. */
(() => {
  const TR = document.documentElement.lang === 'tr'
  const T = TR
    ? { search: 'Ara', ph: 'Sitede ara…', none: 'Sonuç yok.', close: 'Kapat', until: 'Başlangıca', d: 'g', h: 's', m: 'dk', s: 'sn',
        menu: 'Menü', bannerMsg: 'Bu sayfanın Türkçesi var.', bannerGo: 'Türkçe’ye geç', dismiss: 'Kapat' }
    : { search: 'Search', ph: 'Search the site…', none: 'No results.', close: 'Close', until: 'Starts in', d: 'd', h: 'h', m: 'm', s: 's',
        menu: 'Menu', bannerMsg: 'This page is available in Turkish.', bannerGo: 'Switch to Türkçe', dismiss: 'Dismiss' }
  const el = (tag, attrs = {}, text) => {
    const n = document.createElement(tag)
    for (const k in attrs) n.setAttribute(k, attrs[k])
    if (text != null) n.textContent = text
    return n
  }
  const store = (k, v) => { try { return v === undefined ? localStorage.getItem(k) : localStorage.setItem(k, v) } catch { return null } }

  const css = el('style')
  css.textContent = `
.x-bar{background:#1F1B1A;color:#F6E9E4;font:600 14px/1.4 Archivo,system-ui,sans-serif;padding:8px 16px;text-align:center}
.x-bar a{color:#E2B9B1;margin-left:8px}
.x-bar button{margin-left:12px;background:none;border:1px solid #F6E9E4;color:inherit;border-radius:4px;padding:2px 8px;cursor:pointer;font:inherit}
.x-ov{position:fixed;inset:0;background:rgba(28,36,51,.6);z-index:9999;display:flex;align-items:flex-start;justify-content:center;padding:10vh 16px}
.x-box{background:#fff;color:#1F1B1A;width:min(640px,100%);border-radius:8px;box-shadow:0 12px 40px rgba(0,0,0,.35);font:16px/1.4 Archivo,system-ui,sans-serif;overflow:hidden}
.x-box input{width:100%;box-sizing:border-box;border:0;border-bottom:1px solid #CFDDD6;padding:16px;font:inherit;outline:none}
.x-box ul{list-style:none;margin:0;padding:0;max-height:55vh;overflow:auto}
.x-box li a{display:block;padding:10px 16px;color:inherit;text-decoration:none}
.x-box li a:hover,.x-box li a:focus,.x-box li a.on{background:#E4ECE8}
.x-box small{display:block;color:#5a6577;font-size:13px}
.x-none{padding:16px;color:#5a6577}`
  document.head.appendChild(css)

  // ── Event strip: soonest future entry in /events.json ──────────────────
  fetch('/events.json', { cache: 'no-cache' }).then((r) => (r.ok ? r.json() : null)).then((j) => {
    const now = Date.now()
    const ev = (j?.events || []).filter((e) => Date.parse(e.date) > now).sort((a, b) => Date.parse(a.date) - Date.parse(b.date))[0]
    if (!ev) return
    const bar = el('div', { class: 'x-bar', role: 'status' })
    const label = el('span'); bar.appendChild(label)
    if (ev.url) bar.appendChild(el('a', { href: ev.url }, '→'))
    const title = ev.title?.[TR ? 'tr' : 'en'] || ev.title?.en || ''
    const tick = () => {
      let s = Math.max(0, Math.floor((Date.parse(ev.date) - Date.now()) / 1000))
      const d = Math.floor(s / 86400); s -= d * 86400
      const h = Math.floor(s / 3600); s -= h * 3600
      const m = Math.floor(s / 60); s -= m * 60
      label.textContent = `${title} · ${T.until} ${d}${T.d} ${h}${T.h} ${m}${T.m} ${s}${T.s}`
    }
    tick(); setInterval(tick, 1000)
    document.body.insertBefore(bar, document.body.firstChild)
  }).catch(() => {})

  // ── Turkish-visitor banner (suggestion only, never a redirect) ─────────
  const path = location.pathname.replace(/\/+$/, '') || '/'
  if (!TR && /^tr\b/i.test(navigator.language || '') && !store('lang_banner') && !/^\/(?:cms|admin|stats|judge|lms)/.test(path)) {
    const target = '/tr' + (path === '/' ? '' : path)
    fetch(target, { method: 'HEAD' }).then((r) => {
      if (!r.ok || !(r.headers.get('content-type') || '').includes('html')) return
      const bar = el('div', { class: 'x-bar', role: 'region', 'aria-label': 'Language' })
      bar.append(el('span', {}, 'Bu sayfanın Türkçesi var.'), el('a', { href: target, hreflang: 'tr', lang: 'tr' }, 'Türkçe’ye geç'))
      const x = el('button', { type: 'button', 'aria-label': 'Dismiss' }, '×')
      x.onclick = () => { store('lang_banner', '1'); bar.remove() }
      bar.appendChild(x)
      document.body.insertBefore(bar, document.body.firstChild)
    }).catch(() => {})
  }

  // ── Search overlay ─────────────────────────────────────────────────────
  let idx = null
  const load = () => idx || (idx = fetch('/search-index.json').then((r) => r.json()).then((j) => j[TR ? 'tr' : 'en']).catch(() => []))
  const norm = (s) => s.toLocaleLowerCase(TR ? 'tr' : 'en')
  const score = (p, q) => {
    const t = norm(p.t), d = norm(p.d), x = norm(p.x)
    return q.reduce((a, w) => a + (t.includes(w) ? 5 : 0) + (d.includes(w) ? 2 : 0) + (x.includes(w) ? 1 : 0) + (!t.includes(w) && !d.includes(w) && !x.includes(w) ? -100 : 0), 0)
  }
  let ov = null
  const close = () => { if (ov) { ov.remove(); ov = null; document.removeEventListener('keydown', keys) } }
  const keys = (e) => {
    if (e.key === 'Escape') return close()
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const links = [...ov.querySelectorAll('li a')]
    if (!links.length) return
    e.preventDefault()
    const i = links.indexOf(document.activeElement)
    links[(i + (e.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length].focus()
  }
  const open = async () => {
    if (ov) return
    ov = el('div', { class: 'x-ov', role: 'dialog', 'aria-modal': 'true', 'aria-label': T.search })
    const box = el('div', { class: 'x-box' })
    const input = el('input', { type: 'search', placeholder: T.ph, 'aria-label': T.search, autocomplete: 'off' })
    const list = el('ul')
    box.append(input, list); ov.appendChild(box)
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close() })
    document.body.appendChild(ov); document.addEventListener('keydown', keys); input.focus()
    const data = await load()
    const render = () => {
      const q = norm(input.value).split(/\s+/).filter(Boolean)
      list.textContent = ''
      if (!q.length) return
      const hits = data.map((p) => [score(p, q), p]).filter(([s]) => s > 0).sort((a, b) => b[0] - a[0]).slice(0, 8)
      if (!hits.length) return list.appendChild(el('li', { class: 'x-none' }, T.none))
      for (const [, p] of hits) {
        const li = el('li'), a = el('a', { href: p.u }, p.t)
        a.appendChild(el('small', {}, p.d.slice(0, 120)))
        li.appendChild(a); list.appendChild(li)
      }
    }
    input.addEventListener('input', render)
  }
  document.addEventListener('keydown', (e) => {
    const typing = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable
    if (((e.key === 'k' || e.key === 'K') && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !typing)) { e.preventDefault(); open() }
  })
  // Mobile menu: the nav collapses behind a button below 900px (CSS in site.css).
  const hdr = document.querySelector('header')
  const mnav = hdr && hdr.querySelector('nav[aria-label]')
  if (mnav && document.querySelector('link[href*="site.css"]')) {
    mnav.id = mnav.id || 'mainnav'
    const b = el('button', { type: 'button', class: 'burger', 'aria-label': T.menu, 'aria-expanded': 'false', 'aria-controls': mnav.id })
    b.appendChild(el('span', { 'aria-hidden': 'true' }))
    b.onclick = () => b.setAttribute('aria-expanded', String(hdr.classList.toggle('menu-open')))
    mnav.parentNode.insertBefore(b, mnav)
  }
  // Fade-in for blocks that start below the fold (CSS: .rv/.in in site.css; off for reduced-motion).
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches && document.querySelector('link[href*="site.css"]')) {
    const io = new IntersectionObserver((es) => es.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target) }
    }), { rootMargin: '0px 0px -8% 0px' })
    document.querySelectorAll('.rb, .pc, .sec, .rbs-head, .proof-in').forEach((n) => {
      if (n.getBoundingClientRect().top > innerHeight) { n.classList.add('rv'); io.observe(n) }
    })
  }
})()
