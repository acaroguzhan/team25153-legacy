// Server-rendered SEO: robots.txt, sitemap.xml, and per-route <head> injection.
//
// The site is a client-rendered SPA, so without this every URL shipped the same
// static <head> from index.html. Google can execute JS, but it does so on a
// second, much-delayed pass — and identical titles/canonicals across URLs get
// deduplicated long before that. Injecting the real tags into the HTML we serve
// means crawlers (and every social/link preview bot, none of which run JS) see
// correct per-page metadata on the very first byte.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { getAllContent } from './store.js'
import { buildMeta, sitemapEntries, SITE, STATIC, MOVED } from '../src/lib/seoMeta.js'

// Content is CMS-editable, so treat every interpolated value as untrusted and
// escape it before it lands in an HTML attribute.
function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
}

// JSON-LD sits inside <script>, where the only way out is a literal "</script>".
// Escaping "<" closes that hole without breaking the JSON.
function jsonLdScript(data) {
  const json = JSON.stringify(data).replace(/</g, '\\u003c')
  return `<script type="application/ld+json">${json}</script>`
}

function renderTags(meta) {
  const tags = [
    `<title>${esc(meta.title)}</title>`,
    `<meta name="description" content="${esc(meta.description)}" />`,
    `<link rel="canonical" href="${esc(meta.canonical)}" />`,
    meta.noindex
      ? `<meta name="robots" content="noindex,follow" />`
      : `<meta name="robots" content="index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" />`,

    `<meta property="og:type" content="${esc(meta.type)}" />`,
    `<meta property="og:site_name" content="${esc(SITE.name)} #${esc(SITE.team)}" />`,
    `<meta property="og:title" content="${esc(meta.title)}" />`,
    `<meta property="og:description" content="${esc(meta.description)}" />`,
    `<meta property="og:url" content="${esc(meta.canonical)}" />`,
    `<meta property="og:image" content="${esc(meta.image)}" />`,
    `<meta property="og:locale" content="en_US" />`,

    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${esc(meta.title)}" />`,
    `<meta name="twitter:description" content="${esc(meta.description)}" />`,
    `<meta name="twitter:image" content="${esc(meta.image)}" />`,
  ]
  for (const block of meta.jsonLd) tags.push(jsonLdScript(block))
  return tags.join('\n    ')
}

const MARKER = /<!--seo:start-->[\s\S]*?<!--seo:end-->/

export function registerSeoRoutes(app) {
  // /team renders as a client-side <Navigate> to /awards. Answering with a real
  // 301 here means crawlers follow it and pass link equity to /awards, which a
  // JS redirect does not.
  // Old React URLs → their static replacements, and /page.html → /page, so
  // every page has exactly one URL.
  for (const [from, to] of Object.entries(MOVED)) app.get(from, (_req, res) => res.redirect(301, to))
  app.get(/^\/([a-z0-9-]+)\.html$/, (req, res, next) => {
    const name = req.params[0]
    const target = name === 'index' ? '/' : name === 'team' ? '/awards' : '/' + name
    STATIC[target]?.file ? res.redirect(301, target) : next()
  })

  app.get('/robots.txt', (_req, res) => {
    res.type('text/plain').send(
      [
        'User-agent: *',
        'Allow: /',
        '',
        '# Admin surfaces hold no public content',
        'Disallow: /admin',
        'Disallow: /cms',
        'Disallow: /ozi',
        'Disallow: /stats',
        'Disallow: /api/',
        'Disallow: /moodle-api/',
        '# Copy of the official FIRST manual used by the chatbot; the original lives on firstinspires.org',
        'Disallow: /descartes/',
        '',
        `Sitemap: ${SITE.origin}/sitemap.xml`,
        '',
      ].join('\n'),
    )
  })

  app.get('/sitemap.xml', async (_req, res, next) => {
    try {
      const content = await getAllContent()
      // Each page with a Turkish copy in site/tr/ is listed twice (EN + /tr),
      // cross-linked with hreflang so Google pairs them.
      const trDir = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'site', 'tr')
      const hasTr = (p) => {
        const robot = p.match(/^\/robots\/([a-z0-9-]+)$/)
        const file = STATIC[p]?.file || (robot && `robots-${robot[1]}.html`)
        return Boolean(file) && fs.existsSync(path.join(trDir, file))
      }
      const url = ({ loc, priority, changefreq, lastmod, alt }) =>
        [
          '  <url>',
          `    <loc>${esc(loc)}</loc>`,
          lastmod ? `    <lastmod>${esc(lastmod)}</lastmod>` : null,
          `    <changefreq>${changefreq}</changefreq>`,
          `    <priority>${priority}</priority>`,
          ...(alt || []).map(([l, h]) => `    <xhtml:link rel="alternate" hreflang="${l}" href="${esc(h)}"/>`),
          '  </url>',
        ]
          .filter(Boolean)
          .join('\n')
      const urls = sitemapEntries(content)
        .flatMap((e) => {
          const en = SITE.origin + e.path
          if (!hasTr(e.path)) return [url({ ...e, loc: en })]
          const tr = SITE.origin + '/tr' + (e.path === '/' ? '' : e.path)
          const alt = [['en', en], ['tr', tr], ['x-default', en]]
          return [url({ ...e, loc: en, alt }), url({ ...e, loc: tr, alt })]
        })
        .join('\n')

      res.type('application/xml').send(
        `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls}\n</urlset>\n`,
      )
    } catch (e) {
      next(e)
    }
  })
}

/**
 * SPA fallback that injects per-route metadata into index.html.
 * Replaces whatever sits between the <!--seo:start--> / <!--seo:end--> markers;
 * if the markers are missing or anything throws, the untouched HTML (which
 * still carries sane defaults) is served rather than erroring the page.
 */
export function seoFallback(DIST, SITE_DIR) {
  const indexPath = path.join(DIST, 'index.html')

  return async function handleSeoFallback(req, res, next) {
    let html
    try {
      html = fs.readFileSync(indexPath, 'utf8')
    } catch {
      return next()
    }

    // This handler sits on the path of every single page view, so it must never
    // be able to take the site down. Any failure below falls back to serving the
    // unmodified HTML — the app still boots and renders, it just loses the
    // injected metadata for that request.
    try {
      if (!MARKER.test(html)) return res.set('Cache-Control', 'no-cache').type('html').send(html)

      const content = await getAllContent()
      const meta = buildMeta(req.path, content)
      const injected = html.replace(MARKER, renderTags(meta))

      // 404s must answer with a 404 — a soft-404 (unknown URL returning 200)
      // lets junk URLs into the index and dilutes the real pages.
      const notFound = meta.noindex && !isKnownNoindex(req.path)
      if (notFound && SITE_DIR) {
        // Unknown URL: answer with the new-design 404 (Turkish under /tr) instead of
        // booting the old React app just to show its not-found screen.
        const page = path.join(SITE_DIR, /^\/tr(\/|$)/.test(req.path) ? 'tr' : '', '404.html')
        if (fs.existsSync(page)) return res.status(404).set('Cache-Control', 'no-cache').type('html').send(fs.readFileSync(page, 'utf8'))
      }
      res.status(notFound ? 404 : 200)
      // Never cache the shell: it names the current hashed asset URLs.
      res.set('Cache-Control', 'no-cache')
      res.type('html').send(injected)
    } catch (e) {
      console.error('SEO injection failed, serving plain HTML:', e)
      if (!res.headersSent) res.set('Cache-Control', 'no-cache').type('html').send(html)
    }
  }
}

/**
 * Serves the static UI pages (site/*.html) at their clean URLs with the same
 * per-page tags the React routes get (title, description, canonical, OG,
 * JSON-LD). The page's own <title>/description are replaced, so the HTML files
 * stay hand-editable while SEO lives in one place (src/lib/seoMeta.js).
 */
export function staticPages(SITE_DIR) {
  return async function serveStaticPage(req, res, next) {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next()
    const full = req.path.replace(/\/+$/, '') || '/'
    // Turkish copies live in site/tr/ (generated by scripts/i18n/build-tr.mjs)
    // and are served at /tr/<same path>.
    const tr = full === '/tr' || full.startsWith('/tr/')
    const p = tr ? full.slice(3) || '/' : full
    // Robot pages are flat files too (robots-<slug>.html). They have no STATIC
    // entry on purpose, so buildMeta keeps resolving the robot's CMS metadata;
    // a robot without a file falls through to the React page.
    const robot = p.match(/^\/robots\/([a-z0-9-]+)$/)
    const file = STATIC[p]?.file || (robot && `robots-${robot[1]}.html`) || (tr && p === '/starterbot' && 'starterbot.html')
    if (!file) return next()
    let html
    try {
      html = await fs.promises.readFile(path.join(SITE_DIR, tr ? 'tr' : '', file), 'utf8')
    } catch {
      return next()
    }
    const enUrl = SITE.origin + (p === '/' ? '/' : p)
    const trUrl = SITE.origin + (p === '/' ? '/tr' : '/tr' + p)
    const alts = `    <link rel="alternate" hreflang="tr" href="${trUrl}" />\n    <link rel="alternate" hreflang="en" href="${enUrl}" />\n    <link rel="alternate" hreflang="x-default" href="${enUrl}" />\n`
    const icons = `    <link rel="icon" href="/favicon.ico?v=3" sizes="48x48" />\n    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png?v=3" />\n    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=3" />\n    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3" />\n`
    if (tr) {
      // The Turkish page keeps its own translated <title>/description; only add
      // canonical + hreflang so search engines pair it with the English page.
      html = html.replace(/<\/head>/i, `    <link rel="canonical" href="${trUrl}" />\n    <meta property="og:url" content="${trUrl}" />\n${alts}${icons}</head>`)
      return res.set('Cache-Control', 'no-cache').type('html').send(html)
    }
    const trExists = await fs.promises.access(path.join(SITE_DIR, 'tr', file)).then(() => true, () => false)
    try {
      const tags = renderTags(buildMeta(p, await getAllContent()))
      html = html
        .replace(/<title>[\s\S]*?<\/title>\s*/i, '')
        .replace(/<meta\s+name="(?:description|robots)"[^>]*>\s*/gi, '')
        .replace(/<\/head>/i, `    ${tags}\n${trExists ? alts : ''}    <link rel="icon" href="/favicon.ico?v=3" sizes="48x48" />\n    <link rel="icon" type="image/png" sizes="48x48" href="/favicon-48.png?v=3" />\n    <link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=3" />\n    <link rel="apple-touch-icon" href="/apple-touch-icon.png?v=3" />\n</head>`)
    } catch (e) {
      console.error('SEO injection failed for static page:', e)
    }
    res.set('Cache-Control', 'no-cache').type('html').send(html)
  }
}

// Admin surfaces are deliberately noindex but are perfectly valid pages, so
// they must not be reported as 404.
function isKnownNoindex(pathname) {
  return /^\/(admin|cms|ozi|flipbook|lms)(\/|$)/.test(pathname)
}
