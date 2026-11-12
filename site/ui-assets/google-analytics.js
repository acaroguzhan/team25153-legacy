/* Google Tag Manager for GA4 property G-XYFBDRF878. */
(() => {
  if (/^\/(?:stats|cms|admin)(?:\/|$)/.test(window.location.pathname)) return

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
})()
