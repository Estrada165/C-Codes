// StreamPanel · Registro de actividad (auditoría, solo lo ve el admin)
// Guarda quién hizo cada cambio (crear, editar, borrar), los inicios de sesión y los intentos fallidos.
// Se escribe en segundo plano: nunca demora la respuesta al usuario. Se conserva 90 días (monitor.js).
const supabase = require('./supabase')

// Rutas que no son «cambios» o que generan ruido
const SKIP = ['/api/push', '/api/events', '/api/codes/fetch', '/api/system/probe', '/api/emails/test-connection']
const SKIP_RE = [/\/test$/]
// Datos sensibles que nunca se guardan
const SECRET_RE = /pass|token|secret|key|imap|auth|smtp|cookie/i
const ID_RE = /^([0-9a-f]{8}-[0-9a-f-]{27,}|\d+|[A-Za-z0-9_-]{20,})$/i

function clean(value, depth = 0) {
  if (value == null) return value
  if (typeof value === 'string') return value.length > 140 ? `${value.slice(0, 140)}…` : value
  if (typeof value !== 'object') return value
  if (depth > 2) return '…'
  if (Array.isArray(value)) return value.slice(0, 15).map(v => clean(v, depth + 1))
  const out = {}
  for (const [k, v] of Object.entries(value).slice(0, 25)) out[k] = SECRET_RE.test(k) ? '••••' : clean(v, depth + 1)
  return out
}

function hook(req, res, next) {
  if (req.method === 'GET' || req.method === 'OPTIONS') return next()
  const url = (req.originalUrl || '').split('?')[0]
  if (!url.startsWith('/api/') || SKIP.some(s => url.startsWith(s)) || SKIP_RE.some(r => r.test(url))) return next()

  res.on('finish', () => {
    const isLogin = url === '/api/auth/login' || url === '/api/auth/distribuidor'
    // Solo se registran cambios que salieron bien, y los inicios de sesión (también los fallidos)
    if (res.statusCode >= 400 && !isLogin) return
    if (res.statusCode === 429) return
    const parts = url.replace(/^\/api\//, '').split('/')
    const route = `${req.method} /${parts.map(p => (ID_RE.test(p) ? ':id' : p)).join('/')}`
    const target = parts.find(p => ID_RE.test(p)) || null
    const u = req.user
    // El código de un distribuidor es su credencial: no se guarda
    const body = url === '/api/auth/distribuidor' ? {} : url === '/api/auth/login' ? { email: clean(req.body?.email) } : clean(req.body || {})
    const row = {
      user_id:   u?.id || null,
      user_name: u?.name || u?.email || (isLogin ? (req.body?.email || (req.body?.code ? `Código ${String(req.body.code).slice(0, 4)}…` : null)) : null) || (url.startsWith('/api/integration') ? 'StreamVault' : null),
      role:      u?.role || null,
      method:    req.method,
      route,
      section:   parts[0] || null,
      target,
      status:    res.statusCode,
      detail:    Object.keys(body).length ? body : null,
      ip:        req.ip || null,
    }
    supabase.from('audit_log').insert(row).then(({ error }) => { if (error) console.warn('auditoría:', error.message) }, () => {})
  })
  next()
}

// Lista para la página de auditoría (filtros + paginación por fecha)
async function list({ days = 7, section, q, before, limit = 50 }) {
  let query = supabase.from('audit_log')
    .select('id, at, user_id, user_name, role, method, route, section, target, status, detail, ip')
    .gte('at', new Date(Date.now() - Math.min(Number(days) || 7, 90) * 86400000).toISOString())
    .order('at', { ascending: false })
    .limit(Math.min(Number(limit) || 50, 200))
  if (section && section !== 'all') query = section === 'login' ? query.in('route', ['POST /auth/login', 'POST /auth/distribuidor']) : query.eq('section', section)
  if (before) query = query.lt('at', before)
  if (q) {
    const s = String(q).replace(/[%,()]/g, '').slice(0, 60)
    if (s) query = query.or(`user_name.ilike.%${s}%,route.ilike.%${s}%,ip.ilike.%${s}%`)
  }
  const { data, error } = await query
  if (error) throw error
  return data || []
}

module.exports = { hook, list }
