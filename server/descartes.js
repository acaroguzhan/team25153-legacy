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

let manualContext = null
function getManualContext() {
  if (manualContext === null) {
    const pages = JSON.parse(fs.readFileSync(MANUAL_FILE, 'utf8'))
    manualContext =
      '\n\n--- FULL COMPETITION MANUAL (all pages) ---\n' +
      pages.map((p) => `[SAYFA ${p.page}]:\n${p.content}\n\n`).join('') +
      '--- END OF MANUAL ---\n'
  }
  return manualContext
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

    const messages = [
      { role: 'system', content: DESCARTES_SYSTEM_PROMPT + getManualContext() },
      ...input.map((m) => ({ role: m.role, content: m.content })),
    ]

    for (const model of MODELS) {
      try {
        const upstream = await fetch('https://openrouter.ai/api/v1/chat/completions', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${key}`,
            'HTTP-Referer': 'https://team25153.com',
            'X-Title': 'Descartes FTC',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ model, messages, temperature: 0.5, max_tokens: 2048 }),
          signal: AbortSignal.timeout(45_000),
        })
        if (!upstream.ok) {
          console.error('descartes:', model, 'upstream status', upstream.status)
          continue
        }
        const data = await upstream.json()
        const reply = cleanReply(data?.choices?.[0]?.message?.content)
        if (!reply) {
          console.error('descartes:', model, 'empty reply')
          continue
        }
        return res.json({ reply })
      } catch (e) {
        console.error('descartes:', model, 'request failed:', e?.name || 'error')
      }
    }
    res.status(502).json({ error: 'The assistant is unavailable right now. Please try again.' })
  })
}
