// StreamPanel · Métricas de rendimiento (solo en memoria, se reinician con cada despliegue)
//
// - Cada petición al backend: sección, tiempo y estado.
// - Cada llamada del backend a Supabase: tabla, tiempo y estado (con límite de espera:
//   si Supabase se cuelga, la petición se corta a los 25 s en vez de quedarse 80 s esperando).
// - Pruebas periódicas a la base de datos (las hace monitor.js).

const MAX_REQ   = 5000
const MAX_SUPA  = 5000
const MAX_PROBE = 180          // 3 h con una prueba por minuto
const SUPA_TIMEOUT_MS = 25 * 1000

const requests = []   // { t, k, ms, st }
const supa     = []   // { t, k, ms, st }
const probes   = []   // { t, ms, ok }

const push = (arr, max, item) => { arr.push(item); if (arr.length > max) arr.splice(0, arr.length - max) }

// /api/emails/3f2a…/test → GET /emails/:id/test
const ID_RE = /^([0-9a-f]{8}-[0-9a-f-]{27,}|\d+|[A-Za-z0-9_-]{20,})$/i
function routeKey(req) {
  const path = (req.originalUrl || req.url).split('?')[0].replace(/^\/api/, '')
  const parts = path.split('/').filter(Boolean).slice(0, 3).map(p => (ID_RE.test(p) ? ':id' : p))
  return `${req.method} /${parts.join('/')}`
}

function middleware(req, res, next) {
  const url = req.originalUrl || ''
  if (req.method === 'OPTIONS' || url.startsWith('/api/health') || url.startsWith('/api/system') || url.startsWith('/api/events')) return next()
  const t0 = process.hrtime.bigint()
  res.on('finish', () => {
    const ms = Number(process.hrtime.bigint() - t0) / 1e6
    push(requests, MAX_REQ, { t: Date.now(), k: routeKey(req), ms: Math.round(ms), st: res.statusCode })
  })
  next()
}

// fetch con tiempo medido y límite de espera, para el cliente de Supabase
function supaKey(url) {
  try {
    const p = new URL(url).pathname
    const m = p.match(/^\/rest\/v1\/(rpc\/)?([^/?]+)/)
    if (m) return m[1] ? `rpc ${m[2]}` : m[2]
    if (p.startsWith('/auth/'))    return 'auth'
    if (p.startsWith('/storage/')) return 'storage'
    return p.split('/').filter(Boolean)[0] || 'otro'
  } catch { return 'otro' }
}

function timedFetch(input, init = {}) {
  const url = typeof input === 'string' ? input : input?.url || String(input)
  const t0 = Date.now()
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(new Error('Supabase tardó demasiado en responder')), SUPA_TIMEOUT_MS)
  if (init.signal) {
    if (init.signal.aborted) ctrl.abort(init.signal.reason)
    else init.signal.addEventListener('abort', () => ctrl.abort(init.signal.reason), { once: true })
  }
  return fetch(input, { ...init, signal: ctrl.signal })
    .then(res => { push(supa, MAX_SUPA, { t: t0, k: supaKey(url), ms: Date.now() - t0, st: res.status }); return res })
    .catch(err => { push(supa, MAX_SUPA, { t: t0, k: supaKey(url), ms: Date.now() - t0, st: 0 }); throw err })
    .finally(() => clearTimeout(timer))
}

function recordProbe(ms, ok) { push(probes, MAX_PROBE, { t: Date.now(), ms, ok }) }

/* ── Resúmenes ─────────────────────────────────────────── */
const pct = (sorted, p) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] : 0)

function group(list, since) {
  const map = new Map()
  for (const r of list) {
    if (r.t < since) continue
    let g = map.get(r.k)
    if (!g) map.set(r.k, (g = { name: r.k, times: [], errors: 0 }))
    g.times.push(r.ms)
    if (r.st === 0 || r.st >= 500) g.errors++
  }
  return [...map.values()].map(g => {
    const s = g.times.sort((a, b) => a - b)
    const sum = s.reduce((a, b) => a + b, 0)
    return { name: g.name, count: s.length, avg: Math.round(sum / s.length), p95: pct(s, 0.95), max: s[s.length - 1], errors: g.errors }
  }).sort((a, b) => b.avg - a.avg)
}

function totals(list, since) {
  const s = list.filter(r => r.t >= since).map(r => r.ms).sort((a, b) => a - b)
  const errors = list.filter(r => r.t >= since && (r.st === 0 || r.st >= 500)).length
  return { count: s.length, avg: s.length ? Math.round(s.reduce((a, b) => a + b, 0) / s.length) : 0, p95: pct(s, 0.95), max: s[s.length - 1] || 0, errors }
}

// Tiempo promedio por hora (para el gráfico de 24 h)
function hourly(list, since) {
  const map = new Map()
  for (const r of list) {
    if (r.t < since) continue
    const h = Math.floor(r.t / 3600000) * 3600000
    const g = map.get(h) || { t: h, n: 0, sum: 0, max: 0 }
    g.n++; g.sum += r.ms; g.max = Math.max(g.max, r.ms)
    map.set(h, g)
  }
  return [...map.values()].sort((a, b) => a.t - b.t).map(g => ({ t: g.t, avg: Math.round(g.sum / g.n), max: g.max, n: g.n }))
}

function summary(windowMs) {
  const since = Date.now() - windowMs
  return {
    window: windowMs,
    since: requests[0]?.t || Date.now(),
    totals:   totals(requests, since),
    sections: group(requests, since),
    supabase: { totals: totals(supa, since), tables: group(supa, since) },
    hourly:   hourly(requests, Date.now() - 24 * 3600000),
    slowest:  requests.filter(r => r.t >= since && r.ms >= 1500).slice(-15).reverse(),
    probes:   probes.slice(),
  }
}

const lastProbes = (n) => probes.slice(-n)

module.exports = { middleware, timedFetch, recordProbe, summary, lastProbes }
