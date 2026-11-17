// POST /api/descartes — server-side proxy for the "Ask Descartes" chat.
//
// The OpenRouter key stays on the server (never sent to the browser). The
// browser only sends the visible conversation; the system prompt and the full
// competition manual are added here.
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

import { DESCARTES_SYSTEM_PROMPT } from '../src/components/descartes/ftcKnowledge.js'
import { DATA_DIR } from './store.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const MANUAL_FILE = path.join(__dirname, '..', 'src', 'components', 'descartes', 'manual-index.json')
// Free OpenRouter models come and go and get rate-limited upstream, so try a
// chain in order and use the first that answers. (The old default,
// nex-agi/nex-n2.5-mini:free, was removed.) DESCARTES_MODEL, if set, goes first.
const MODELS = [
  process.env.DESCARTES_MODEL,
  'google/gemma-4-31b-it:free',
  'baidu/ernie-5.5-flash-preview:free',
  'openrouter/free',
].filter(Boolean)

// Key lookup: env var first, then DATA_DIR/openrouter.key (on the persistent
// volume, never in git; read per request so a new key needs no restart).
function getApiKey() {
  if (process.env.OPENROUTER_API_KEY) return process.env.OPENROUTER_API_KEY
  try {
    const fromFile = fs.readFileSync(path.join(DATA_DIR, 'openrouter.key'), 'utf8').trim()
    if (fromFile) return fromFile
  } catch {}
  return process.env.VITE_OPENROUTER_API_KEY
}

const MAX_MESSAGES = 20
const MAX_CHARS = 2000

// Sending the whole manual (~83k tokens) with every message made answers slow
// and tripped upstream rate limits. Instead, rank the pages against the
// question and send only the best few.
const STOP = new Set(
  ('a an the and or of to in on for with is are was were be do does did how what when where why which who can could should would will ' +
    'i you we it this that these those my our your their at as by from about into than then if there any all not no yes me us ' +
    'hi hello hey thanks thank please ok okay yo sup').split(' '),
)
const tokenize = (t) => (String(t).toLowerCase().match(/[a-z0-9\u011f\u00fc\u015f\u0131\u00f6\u00e7]+/g) || []).filter((w) => w.length > 1 && !STOP.has(w))
const TOP_PAGES = 6
const MIN_SCORE = 3

let manualIndex = null
function getManualIndex() {
  if (manualIndex === null) {
    const pages = JSON.parse(fs.readFileSync(MANUAL_FILE, 'utf8'))
    const df = new Map()
    const docs = pages.map((p) => {
      const tf = new Map()
      for (const w of tokenize(p.content)) tf.set(w, (tf.get(w) || 0) + 1)
      for (const w of tf.keys()) df.set(w, (df.get(w) || 0) + 1)
      return { page: p.page, content: p.content, tf }
    })
    manualIndex = { docs, df, n: docs.length }
  }
  return manualIndex
}

export function selectPages(query) {
  const terms = [...new Set(tokenize(query))]
  if (!terms.length) return []
  const { docs, df, n } = getManualIndex()
  const scored = docs
    .map((d) => {
      let score = 0
      for (const t of terms) {
        const f = d.tf.get(t)
        if (f) score += (1 + Math.log(f)) * Math.log(1 + n / df.get(t))
      }
      return { d, score }
    })
    .filter((x) => x.score >= MIN_SCORE)
    .sort((x, y) => y.score - x.score)
    .slice(0, TOP_PAGES)
  return scored.map((x) => x.d).sort((x, y) => x.page - y.page)
}

function manualContextFor(input) {
  const users = input.filter((m) => m.role === 'user')
  const last = users[users.length - 1]?.content || ''
  const prev = users.length > 1 ? users[users.length - 2].content : ''
  // Short follow-ups ("and in auto?") borrow context from the previous question.
  const query = last.length < 50 ? `${prev} ${last}` : last
  const pages = selectPages(query)
  if (!pages.length) return '\n\n(No manual pages matched this message; answer from general FTC knowledge and do not cite pages.)'
  return (
    '\n\n--- MOST RELEVANT MANUAL PAGES (excerpts, not the full manual) ---\n' +
    pages.map((p) => `[SAYFA ${p.page}]:\n${p.content}\n\n`).join('') +
    '--- END OF EXCERPTS ---\n'
  )
}

// The free model sometimes leaks its reasoning; strip it before replying.
function cleanReply(text) {
  let cleaned = String(text ?? '')
  for (const m of ['</think>', '</thought>', '</reasoning>', '</analysis>', '--- END OF SEARCH ---']) {
    if (cleaned.includes(m)) cleaned = cleaned.substring(cleaned.lastIndexOf(m) + m.length)
  }
  const tags = 'think|thought|reasoning|analysis|logic|thought_process|düşünme|muhakeme|internal'
  let prev
  do {
    prev = cleaned.length
    cleaned = cleaned
      .replace(new RegExp(`<(?:${tags})>[\\s\\S]*?(?:</(?:${tags})>|$)`, 'gi'), '')
      .replace(/\[(?:thinking|thought|reasoning|analysis|internal)\][\s\S]*?(?:\[\/(?:thinking|thought|reasoning|analysis|internal)\]|$)/gi, '')
      .replace(/^(?:\*\*)?(?:thought|thinking|reasoning|analysis|analiz|düşünme süreci)(?:\*\*)?:?\s*.*$/gim, '')
  } while (cleaned.length !== prev)
  return cleaned.trim()
}

// Small in-memory limiter: the endpoint spends the team's API quota.
const PER_IP = { max: 15, windowMs: 10 * 60 * 1000 }
const GLOBAL = { max: 300, windowMs: 60 * 60 * 1000 }
const hitsByIp = new Map()
let globalHits = []

function allow(ip, now) {
  globalHits = globalHits.filter((t) => now - t < GLOBAL.windowMs)
  const mine = (hitsByIp.get(ip) || []).filter((t) => now - t < PER_IP.windowMs)
  if (globalHits.length >= GLOBAL.max || mine.length >= PER_IP.max) {
    hitsByIp.set(ip, mine)
    return false
  }
  mine.push(now)
  globalHits.push(now)
  hitsByIp.set(ip, mine)
  if (hitsByIp.size > 5000) {
    for (const [k, v] of hitsByIp) if (!v.some((t) => now - t < PER_IP.windowMs)) hitsByIp.delete(k)
  }
  return true
}

function clientIp(req) {
  // Behind Traefik the right-most X-Forwarded-For entry is the one it observed.
  const xff = String(req.headers['x-forwarded-for'] || '').split(',').map((s) => s.trim()).filter(Boolean)
  return xff[xff.length - 1] || req.socket.remoteAddress || 'unknown'
}

export function registerDescartes(app) {
  app.post('/api/descartes', async (req, res) => {
    const key = getApiKey()
    if (!key) return res.status(503).json({ error: 'The assistant is not available right now.' })

    const input = req.body?.messages
    const valid =
      Array.isArray(input) &&
      input.length > 0 &&
      input.length <= MAX_MESSAGES &&
      input.every(
        (m) =>
          m &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.content === 'string' &&
          m.content.trim() &&
          m.content.length <= MAX_CHARS,
      ) &&
      input[input.length - 1].role === 'user'
    if (!valid) return res.status(400).json({ error: 'Invalid message list.' })

    if (!allow(clientIp(req), Date.now())) {
      return res.status(429).json({ error: 'Too many questions for now. Please try again in a few minutes.' })
    }

    const wantsStream = req.body?.stream === true
    const messages = [
      { role: 'system', content: DESCARTES_SYSTEM_PROMPT + manualContextFor(input) + (req.body?.lang === 'tr' ? '\n\nThe visitor is reading the Turkish site. Reply in natural Turkish (Türkçe). Keep official FTC terms, rule numbers and manual page citations exactly as written in the manual.' : '') },
      ...input.map((m) => ({ role: m.role, content: m.content })),
    ]

    let current = null
    res.on('close', () => current?.abort())

    for (const model of MODELS) {
      current = new AbortController()
      const timer = setTimeout(() => current.abort(), 60_000)
      let started = false
      try {
        const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'HTTP-Referer': 'https://team25153.com',
            'X-Title': 'Descartes FTC',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model, messages, temperature: 0.4, max_tokens: 700, stream: wantsStream }),
          signal: current.signal,
        })
        if (!upstream.ok) {
          console.error('descartes:', model, 'upstream status', upstream.status)
          continue
        }

        if (!wantsStream) {
          const data = await upstream.json()
          const reply = cleanReply(data?.choices?.[0]?.message?.content)
          if (!reply) {
            console.error('descartes:', model, 'empty reply')
            continue
          }
          return res.json({ reply })
        }

        // Server-sent events: {"d": "new text"}, {"r": "full replacement"}, then [DONE].
        const reader = upstream.body.getReader()
        const decoder = new TextDecoder()
        const write = (obj) => res.write(`data: ${typeof obj === 'string' ? obj : JSON.stringify(obj)}\n\n`)
        let buf = ''
        let raw = ''
        let sent = ''
        read: while (true) {
          const { done, value } = await reader.read()
          if (done) break
          buf += decoder.decode(value, { stream: true })
          let nl
          while ((nl = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, nl).trim()
            buf = buf.slice(nl + 1)
            if (!line.startsWith('data:')) continue
            const payload = line.slice(5).trim()
            if (payload === '[DONE]') break read
            let json
            try { json = JSON.parse(payload) } catch { continue }
            const piece = json?.choices?.[0]?.delta?.content
            if (!piece) continue
            raw += piece
            const cleaned = cleanReply(raw)
            if (!cleaned) continue
            if (!started) {
              started = true
              res.writeHead(200, {
                'Content-Type': 'text/event-stream; charset=utf-8',
                'Cache-Control': 'no-cache, no-transform',
                Connection: 'keep-alive',
                'X-Accel-Buffering': 'no',
              })
              res.flushHeaders?.()
            }
            if (cleaned.startsWith(sent)) {
              const delta = cleaned.slice(sent.length)
              if (delta) write({ d: delta })
            } else {
              write({ r: cleaned })
            }
            sent = cleaned
          }
        }
        if (!started) {
          console.error('descartes:', model, 'empty stream')
          continue
        }
        write('[DONE]')
        return res.end()
      } catch (e) {
        console.error('descartes:', model, 'request failed:', e?.name || 'error')
        if (started) {
          // Already streaming: we cannot switch models mid-answer.
          try { res.write(`data: ${JSON.stringify({ err: 'The answer was cut off. Please try again.' })}\n\n`) } catch {}
          return res.end()
        }
      } finally {
        clearTimeout(timer)
      }
    }
    res.status(502).json({ error: 'The assistant is unavailable right now. Please try again.' })
  })
}
