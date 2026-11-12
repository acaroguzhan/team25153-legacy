/* Google Tag Manager for GA4 property G-XYFBDRF878 — loaded only after the
   visitor accepts analytics cookies (KVKK / GDPR). Choice kept in
   localStorage 'cookie_consent'; window.cartesianCookieSettings() reopens it. */
(() => {
  if (/^\/(?:stats|cms|admin)(?:\/|$)/.test(window.location.pathname)) return

  const KEY = 'cookie_consent'
  const get = () => { try { return localStorage.getItem(KEY) } catch { return null } }
  const set = (v) => { try { localStorage.setItem(KEY, v) } catch {} }

  let started = false
  const start = () => {
    if (started) return
    started = true
    window.dataLayer = window.dataLayer || []
    window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' })
    const tag = document.createElement('script')
    tag.async = true
    tag.src = 'https://www.googletagmanager.com/gtm.js?id=GTM-W9S25NC6'
    document.head.appendChild(tag)

    let lastPage = `${window.location.pathname}${window.location.search}`
    const trackRoute = () => {
      const page = `${window.location.pathname}${window.location.search}`
      if (page === lastPage) return
      lastPage = page
      window.dataLayer.push({
        event: 'cartesian_route_change',
        page_path: page,
        page_location: window.location.href,
        page_title: document.title,
      })
    }
    for (const method of ['pushState', 'replaceState']) {
      const original = history[method]
      history[method] = function (...args) {
        const result = original.apply(this, args)
        window.setTimeout(trackRoute, 0)
        return result
      }
    }
    window.addEventListener('popstate', trackRoute)
  }

  const clearGaCookies = () => {
    const host = location.hostname.replace(/^www\./, '')
    for (const c of document.cookie.split(';')) {
      const name = c.split('=')[0].trim()
      if (!/^_ga|^_gid$|^_gat/.test(name)) continue
      for (const d of ['', `; domain=${host}`, `; domain=.${host}`]) {
        document.cookie = `${name}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${d}`
      }
    }
  }

  let banner = null
  const close = () => { banner?.remove(); banner = null }
  const show = () => {
    if (banner) return
    banner = document.createElement('div')
    banner.setAttribute('role', 'region')
    banner.setAttribute('aria-label', 'Cookie consent')
    banner.style.cssText = 'box-sizing:border-box;position:fixed;left:16px;bottom:16px;z-index:2147483646;max-width:420px;width:calc(100% - 32px);background:#FFFFFF;color:#1C2433;border:1px solid #832A22;border-radius:4px;box-shadow:0 10px 30px rgba(28,36,51,.3);padding:18px 20px;font:15px/1.5 Archivo,"Helvetica Neue",Arial,sans-serif'
    const p = (text, css) => { const n = document.createElement('p'); n.textContent = text; n.style.cssText = 'margin:0 0 8px;' + (css || ''); return n }
    banner.append(
      p('We would like to use Google Analytics cookies to understand how visitors use this site. They are only set if you accept.'),
      p('Sitenin nasıl kullanıldığını anlamak için Google Analytics çerezlerini kullanmak istiyoruz. Yalnızca kabul ederseniz kullanılır.', 'color:#4A5872;font-size:14px'),
    )
    const link = document.createElement('a')
    link.href = '/privacy#cookies'
    link.textContent = 'Privacy & cookies / Gizlilik ve çerezler'
    link.style.cssText = 'color:#3C4E6A;font-size:14px'
    banner.append(link)
    const row = document.createElement('div')
    row.style.cssText = 'display:flex;gap:10px;margin-top:14px;flex-wrap:wrap'
    const btn = (label, primary, onClick) => {
      const b = document.createElement('button')
      b.type = 'button'
      b.textContent = label
      b.style.cssText = `flex:1 1 140px;height:44px;border-radius:4px;font:inherit;font-weight:600;cursor:pointer;border:1px solid #832A22;${primary ? 'background:#832A22;color:#F6E9E4' : 'background:#FFFFFF;color:#832A22'}`
      b.addEventListener('click', onClick)
      return b
    }
    row.append(
      btn('Reject · Reddet', false, () => { set('denied'); clearGaCookies(); close() }),
      btn('Accept · Kabul et', true, () => { set('granted'); close(); start() }),
    )
    banner.append(row)
    document.body.append(banner)
  }

  window.cartesianCookieSettings = show
  const mount = () => { get() === 'granted' ? start() : get() === 'denied' ? null : show() }
  document.body ? mount() : document.addEventListener('DOMContentLoaded', mount)
})()
