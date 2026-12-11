// Per-route SEO metadata — the single source of truth shared by BOTH the
// Express server (which injects real tags into the HTML it serves, so crawlers
// see them without executing JS) and the client (which updates the tab title on
// SPA navigation). Keeping one module means the two can never drift apart.
//
// Why this matters: every URL used to serve a byte-identical <head>. Search
// engines index URLs, not apps — when 20 URLs carry the same title, canonical
// and description, they get consolidated and only the homepage surfaces. Giving
// each page its own metadata is what makes a search for "Cerberon" land on
// /robots/cerberon instead of the front page.

export const SITE = {
  origin: 'https://team25153.com',
  name: 'Cartesian Robotics',
  team: '25153',
  locality: 'Ankara',
  country: 'Türkiye',
  motto: 'I think, therefore I can.',
  founded: '2022',
  ogImage: '/og-card.png',
  // Same card in the three aspect ratios Google asks for in structured data.
  cardImages: ['/card-16x9.png', '/card-4x3.png', '/card-1x1.png'],
}

const DEFAULT_DESC =
  'Cartesian Robotics #25153 is a student-led FIRST Tech Challenge (FTC) and FRC robotics team from Ankara, Türkiye. Inspire Award winners and FIRST World Championship competitors.'

// Search snippets get cut around 155-160 characters; trim on a word boundary so
// descriptions never end mid-word.
function clamp(text, max = 158) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim()
  if (clean.length <= max) return clean
  // lastIndexOf returns -1 for a single unbroken token; fall back to a hard cut
  // so we never slice(0, -1) and silently drop the final character.
  const cut = clean.lastIndexOf(' ', max - 1)
  return clean.slice(0, cut > 0 ? cut : max - 1).replace(/[,;:.\s]+$/, '') + '…'
}

function titleFor(pageTitle) {
  if (!pageTitle) return `${SITE.name} #${SITE.team}`
  const suffix = ` | ${SITE.name} #${SITE.team}`
  return pageTitle.length + suffix.length > 65 ? pageTitle : pageTitle + suffix
}

// Blog frontmatter stores human dates ("January 2026"). Structured data needs
// ISO-8601, so parse what we can and omit the field when we can't.
const MONTHS = {
  january: '01', february: '02', march: '03', april: '04', may: '05', june: '06',
  july: '07', august: '08', september: '09', october: '10', november: '11', december: '12',
}
export function toIsoDate(value) {
  if (!value) return null
  const raw = String(value).trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10)
  const m = /^([A-Za-z]+)\s+(\d{4})$/.exec(raw)
  if (m && MONTHS[m[1].toLowerCase()]) return `${m[2]}-${MONTHS[m[1].toLowerCase()]}-01`
  const d = new Date(raw)
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10)
}

function absolute(url) {
  if (!url) return SITE.origin + SITE.ogImage
  if (/^https?:\/\//i.test(url)) return url
  return SITE.origin + (url.startsWith('/') ? url : '/' + url)
}

// ── Static routes ──────────────────────────────────────────────────────────
// Written to read naturally while carrying the terms people actually search:
// robot names, award names, season names, and the team's city.
// `file` = served from site/ (the static UI) with these tags injected by
// server/seo.js; `parent` = breadcrumb parent; `sitemap` = priority.
// Titles over ~37 chars are used as-is (no brand suffix, see titleFor).
export const STATIC = {
  '/': {
    file: 'index.html',
    sitemap: '1.0',
    title: 'Cartesian Robotics #25153 — FTC Robotics Team in Ankara',
    description:
      'Cartesian Robotics is FTC team #25153 from Ankara, Türkiye: 25+ students, Inspire Award winners and Sustain Award winners at the FIRST World Championship.',
  },
  '/awards': {
    file: 'team.html',
    sitemap: '0.9',
    title: 'FTC Awards & Team',
    description:
      'FTC team #25153 awards: Sustain Award at the FIRST World Championship, Inspire Awards at Piri Reis Regional and Türkiye Championship, plus Think and Design.',
  },
  '/portfolio': {
    file: 'portfolio.html',
    sitemap: '0.8',
    title: 'FTC Engineering Portfolios',
    description:
      'Read our FTC engineering portfolios: CANOPY (BIOBUZZ, Hornet), AGE (DECODE, Cerberon), DIVE (INTO THE DEEP, Hilda) and SHOW (CENTERSTAGE) — design process, CAD, code and outreach.',
  },
  '/portfolio-canopy': {
    file: 'portfolio-canopy.html',
    parent: '/portfolio',
    sitemap: '0.8',
    title: 'CANOPY – BIOBUZZ Engineering Portfolio',
    description:
      'CANOPY, our FTC BIOBUZZ 2026–27 engineering portfolio for the Canopy Regional: sustainability model, season budget, outreach and game analysis from Cartesian Robotics #25153.',
  },
  '/portfolio-age': {
    file: 'portfolio-age.html',
    parent: '/portfolio',
    sitemap: '0.7',
    title: 'AGE – DECODE Engineering Portfolio',
    description:
      'AGE, our FTC DECODE 2025–26 engineering portfolio for Cerberon: modular chassis, intake design, autonomous path planning and the road to Worlds.',
  },
  '/portfolio-dive': {
    file: 'portfolio-dive.html',
    parent: '/portfolio',
    sitemap: '0.7',
    title: 'DIVE – INTO THE DEEP Portfolio',
    description:
      'DIVE, our FTC INTO THE DEEP 2024–25 engineering portfolio for Hilda: submersible intake arm, iterative prototyping from cardboard to carbon fiber.',
  },
  '/portfolio-show': {
    file: 'portfolio-show.html',
    parent: '/portfolio',
    sitemap: '0.6',
    title: 'SHOW – CENTERSTAGE Portfolio',
    description:
      'SHOW, our FTC CENTERSTAGE 2023–24 engineering portfolio: robot design, programming and outreach from Cartesian Robotics #25153.',
  },
  '/resources': {
    file: 'resources.html',
    sitemap: '0.9',
    title: 'FTC Resources & Guides',
    description:
      'Free FTC resources: official manuals and judging guides, a five-module Java programming course, Onshape CAD guides, parts suppliers and scouting sites.',
  },
  '/resources-buzzing-into-ftc': {
    file: 'resources-buzzing-into-ftc.html',
    parent: '/resources',
    sitemap: '0.8',
    title: 'FTC Manuals, Rules & Judging Guide',
    description:
      'Every official FTC document in one place: the competition manual, archived game manuals, inspection checklists, judging and awards guides, scoring tools.',
  },
  '/resources-software': {
    file: 'resources-software.html',
    parent: '/resources',
    sitemap: '0.8',
    title: 'FTC Programming Course (Java)',
    description:
      'Free FTC Java programming course: SDK setup, hardware mapping, drivetrain kinematics, PID, vision and autonomous, plus FTCLib, Road Runner, Pedro Pathing.',
  },
  '/resources-cad': {
    file: 'resources-cad.html',
    parent: '/resources',
    sitemap: '0.8',
    title: 'FTC CAD & Onshape Design Guide',
    description:
      'How we design FTC robots in Onshape: Game Manual 0, drivetrains, odometry, linear motion, field CAD, parts suppliers (goBILDA, REV) and wiring docs.',
  },
  '/resources-library': {
    file: 'resources-library.html',
    parent: '/resources',
    sitemap: '0.6',
    title: 'FTC Forums, Stats & Scouting Sites',
    description:
      'The FTC community forums and statistics sites we use for questions and scouting: r/FTC, Chief Delphi, FTC Secrets, The Orange Alliance and more.',
  },
  '/branding': {
    file: 'branding.html',
    parent: '/resources',
    sitemap: '0.4',
    title: 'Branding & Identity Standards',
    description:
      'Cartesian Robotics #25153 identity standards: wordmark files, colour palette, typography, clear-space rules and the Descartes mascot, with a downloadable brand kit.',
  },
  '/support': {
    file: 'support.html',
    sitemap: '0.7',
    title: 'Sponsor an FTC Team',
    description:
      'Sponsor Cartesian Robotics #25153, an FTC robotics team from Ankara. Sponsorship tiers from $500, benefits, and how your support funds our season.',
  },
  '/contact': {
    file: 'contact.html',
    sitemap: '0.5',
    title: 'Contact Us',
    description: `Contact Cartesian Robotics #25153, an FTC robotics team at ODTÜ Geliştirme Vakfı Ankara Okulları, ${SITE.locality}, ${SITE.country}.`,
  },
  '/podcast': {
    file: 'podcast.html',
    sitemap: '0.6',
    title: 'Descartes Thinks',
    description:
      'Descartes Thinks: short animated videos where Descartes, the Cartesian Robotics #25153 mascot, thinks out loud about FTC, nature and building robots.',
  },
  '/press': {
    file: 'press.html',
    sitemap: '0.6',
    title: 'In the Press',
    description:
      'News coverage of Cartesian Robotics #25153 from Onedio, Webtekno and Mynet (Turkish-language articles).',
  },
  '/learn': {
    file: 'learn.html',
    sitemap: '0.5',
    title: 'FTC Learning Center',
    description:
      'Sign in to the Cartesian Robotics Learning Center: FTC courses on robot programming, CAD and engineering for our members and students.',
  },
  '/ask-descartes': {
    file: 'ask-descartes.html',
    sitemap: '0.7',
    title: 'Ask Descartes — FTC Rules Chatbot',
    description:
      'Ask Descartes, a free AI chatbot for FTC rules: BIOBUZZ competition manual questions answered with page citations, plus design process and event help.',
  },
  '/privacy': {
    file: 'privacy.html',
    sitemap: '0.2',
    title: 'Privacy & Cookie Policy',
    description:
      'How Cartesian Robotics #25153 handles personal data and cookies on team25153.com, including our KVKK disclosure (Aydınlatma Metni) in Turkish.',
  },
  '/stats': { file: 'stats.html', noindex: true, title: 'Site traffic', description: '' },
  // React pages (no `file`)
  '/join': {
    sitemap: '0.6',
    title: 'Join the Team',
    description:
      'Apply to join Cartesian Robotics #25153. We welcome students interested in engineering, programming, CAD, strategy and outreach.',
  },
  // The LMS app sits behind a login; /learn is its public entry point.
  '/lms': { noindex: true, title: 'Learning Center', description: '' },
}

// Old React URLs that now have a static equivalent (301 in server/seo.js).
export const MOVED = {
  '/sponsorship': '/support',
  '/team': '/awards',
  '/portfolio/canopy': '/portfolio-canopy',
  '/portfolio/age': '/portfolio-age',
  '/portfolio/dive': '/portfolio-dive',
  '/portfolio/show': '/portfolio-show',
  '/resources/decoding-ftc': '/resources-buzzing-into-ftc',
  '/resources/software': '/resources-software',
  '/resources/cad': '/resources-cad',
  '/resources/library': '/resources-library',
}

// ── Dynamic route resolvers ────────────────────────────────────────────────
function robotMeta(slug, content) {
  const robot = (content?.robots?.robots || []).find((r) => r.slug === slug)
  if (!robot) return null
  const season = robot.competition || robot.gameTitle || 'FTC'
  return {
    title: `${robot.name} — ${season} Robot (${robot.year})`,
    description: clamp(
      `${robot.name} is Cartesian Robotics #${SITE.team}'s ${season} competition robot for the ${robot.year} season. ${robot.description || robot.robotOverview || ''}`,
    ),
    image: robot.image,
    type: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: robot.name,
        alternateName: `${robot.name} FTC robot`,
        headline: `${robot.name} — ${season}`,
        description: robot.description || robot.robotOverview,
        image: absolute(robot.image),
        url: `${SITE.origin}/robots/${slug}`,
        dateCreated: String(robot.year || '').slice(0, 4) || undefined,
        creator: { '@type': 'SportsTeam', name: `${SITE.name} #${SITE.team}` },
        about: robot.gameTitle || season,
      },
    ],
  }
}

function portfolioMeta(slug, content) {
  const p = (content?.portfolios?.portfolios || []).find((x) => x.slug === slug)
  if (!p) return null
  return {
    title: `${p.title} — Engineering Portfolio`,
    description: clamp(`${p.season ? p.season + '. ' : ''}${p.content || ''}`),
    image: p.image,
    type: 'article',
  }
}

function resourceMeta(slug, content) {
  const r = (content?.resources?.resources || []).find((x) => x.slug === slug)
  if (!r) return null
  return {
    title: `${r.title} — FTC ${r.tag || 'Resource'}`,
    description: clamp(r.description || r.content),
    type: 'article',
  }
}

function blogMeta(slug, content) {
  const post = (content?.blog || []).find((p) => p.slug === slug)
  if (!post) return null
  const published = toIsoDate(post.date)
  return {
    title: post.title,
    description: clamp(post.excerpt || post.body),
    image: post.image,
    type: 'article',
    jsonLd: [
      {
        '@context': 'https://schema.org',
        '@type': 'BlogPosting',
        headline: post.title,
        description: post.excerpt,
        image: absolute(post.image),
        url: `${SITE.origin}/blog/${slug}`,
        ...(published ? { datePublished: published, dateModified: published } : {}),
        author: { '@type': 'Organization', name: `${SITE.name} #${SITE.team}` },
        publisher: {
          '@type': 'Organization',
          name: `${SITE.name} #${SITE.team}`,
          logo: { '@type': 'ImageObject', url: SITE.origin + '/cartesian-logo.png' },
        },
        mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE.origin}/blog/${slug}` },
        ...(post.tag ? { articleSection: post.tag } : {}),
      },
    ],
  }
}

// Organization schema, emitted on every page. The award list is what gives
// searches like "FTC Inspire Award Türkiye" or "Franklin Division Sustain
// Award" something concrete on this domain to match against.
function organizationJsonLd(content) {
  const awards = []
  for (const season of content?.awards?.seasons || []) {
    for (const a of season.awards || []) {
      awards.push(`${a.title} — ${a.event} (${season.year})`)
    }
  }
  return {
    '@context': 'https://schema.org',
    '@type': 'SportsTeam',
    name: `${SITE.name} #${SITE.team}`,
    alternateName: [
      `FTC Team ${SITE.team}`,
      `FIRST Tech Challenge Team ${SITE.team}`,
      SITE.name,
    ],
    url: SITE.origin,
    logo: SITE.origin + '/cartesian-logo.png',
    image: [SITE.ogImage, ...SITE.cardImages].map((u) => SITE.origin + u),
    description: DEFAULT_DESC,
    slogan: SITE.motto,
    foundingDate: SITE.founded,
    sport: 'Robotics',
    memberOf: { '@type': 'Organization', name: 'FIRST Tech Challenge', url: 'https://www.firstinspires.org/robotics/ftc' },
    email: 'cartesian25153@gmail.com',
    sameAs: ['https://instagram.com/cartesian25153'],
    address: {
      '@type': 'PostalAddress',
      name: 'ODTÜ Geliştirme Vakfı Ankara Okulları',
      streetAddress: 'Üniversiteler, İhsan Doğramacı Blv No:5',
      postalCode: '06800',
      addressLocality: 'Çankaya, ' + SITE.locality,
      addressCountry: 'TR',
    },
    ...(awards.length ? { award: awards } : {}),
  }
}

function breadcrumbJsonLd(pathname, title) {
  if (pathname === '/') return null
  const items = [{ '@type': 'ListItem', position: 1, name: 'Home', item: SITE.origin }]
  const parent = STATIC[pathname]?.parent
  if (parent) {
    items.push({ '@type': 'ListItem', position: 2, name: STATIC[parent].title, item: SITE.origin + parent })
    items.push({ '@type': 'ListItem', position: 3, name: title, item: SITE.origin + pathname })
    return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }
  }
  const parts = pathname.split('/').filter(Boolean)
  let acc = ''
  parts.forEach((part, i) => {
    acc += '/' + part
    items.push({
      '@type': 'ListItem',
      position: i + 2,
      name: i === parts.length - 1 ? title : part.replace(/-/g, ' '),
      item: SITE.origin + acc,
    })
  })
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: items }
}

/**
 * Resolve full metadata for a pathname.
 * @param {string} pathname e.g. "/robots/cerberon"
 * @param {object} content  the content tree (same shape the CMS serves)
 */
export function buildMeta(pathname, content = {}) {
  const path = pathname.replace(/\/+$/, '') || '/'

  let meta = STATIC[path] || null
  let noindex = !!meta?.noindex

  if (!meta) {
    const [, section, slug] = path.split('/')
    if (section === 'robots' && slug) meta = robotMeta(slug, content)
    else if (section === 'portfolio' && slug) meta = portfolioMeta(slug, content)
    else if (section === 'resources' && slug) meta = resourceMeta(slug, content)
    // 'blog' intentionally not dispatched here — route is unwired for now,
    // so /blog/:slug should fall through to the unknown-path 404 below,
    // same as any other dead URL.
    // /flipbook/:slug is the bare, no-chrome viewer opened in a new tab from
    // the Portfolio menu — a real page (valid, 200), just not one we want
    // Google indexing as its own result alongside the real /portfolio/:slug.
    else if (section === 'flipbook' && slug) {
      meta = portfolioMeta(slug, content)
      if (meta) noindex = true
    }
  }

  // Unknown URL (404) or an admin screen — give it a title but keep it out of
  // the index so thin/duplicate pages never dilute the real ones.
  if (!meta) {
    noindex = true
    meta = { title: 'Page Not Found', description: DEFAULT_DESC }
  }
  if (path.startsWith('/admin') || path.startsWith('/cms') || path.startsWith('/ozi')) {
    noindex = true
  }

  const title = titleFor(meta.title)
  const description = clamp(meta.description || DEFAULT_DESC)
  const canonical = SITE.origin + (path === '/' ? '/' : path)

  const jsonLd = [organizationJsonLd(content), ...(meta.jsonLd || [])]
  if (path === '/') {
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: `${SITE.name} #${SITE.team}`,
      alternateName: ['Cartesian Robotics', `FTC Team ${SITE.team}`],
      url: SITE.origin + '/',
      inLanguage: 'en',
    })
    // Tells Google which image represents the home page, so it stops picking a robot render.
    jsonLd.push({
      '@context': 'https://schema.org',
      '@type': 'WebPage',
      url: SITE.origin + '/',
      name: title,
      primaryImageOfPage: {
        '@type': 'ImageObject',
        url: SITE.origin + SITE.ogImage,
        width: 1200,
        height: 630,
      },
    })
  }
  const crumbs = breadcrumbJsonLd(path, meta.title)
  if (crumbs) jsonLd.push(crumbs)

  return {
    title,
    description,
    canonical,
    noindex,
    image: absolute(meta.image),
    type: meta.type || 'website',
    jsonLd: jsonLd.filter(Boolean),
  }
}

/**
 * Every indexable URL, for sitemap.xml. Driven by live content so new
 * robots etc. added through the CMS appear automatically.
 * ('/blog' and its posts are left out while the route is unwired — see
 * App.jsx — so the sitemap never advertises a URL that 404s.)
 */
export function sitemapEntries(content = {}) {
  const entries = Object.entries(STATIC)
    .filter(([, m]) => m.sitemap && !m.noindex)
    .map(([path, m]) => ({ path, priority: m.sitemap, changefreq: path === '/' ? 'weekly' : 'monthly' }))
  for (const r of content?.robots?.robots || []) {
    entries.push({ path: `/robots/${r.slug}`, priority: '0.8', changefreq: 'monthly' })
  }
  // /portfolio/:slug and /resources/:slug 301 to the static pages (MOVED).
  return entries
}
