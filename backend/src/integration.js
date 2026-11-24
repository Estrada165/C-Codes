// StreamPanel · Integración con StreamVault (piezas compartidas)
// La tienda del proveedor se identifica con una clave «spk_…». Aquí solo se
// guarda su huella (sha256): si alguien lee la base de datos no obtiene la clave.
const crypto   = require('crypto')
const supabase = require('./supabase')
const { isProviderSuspended } = require('./accountStatus')

const TOKEN_PREFIX = 'spk_'
const ACCESS_PREFIX = 'SV-'
const SOURCE = 'streamvault'

/* ── Tipos de código por plataforma (igual que frontend/src/lib/platformTypes.js) ── */
const TYPE_LABELS = {
  login:   'Inicio de sesión',
  reset:   'Restablecer contraseña',
  travel:  'Modo viaje',
  home:    'Actualizar hogar',
  account: 'Código de 6 dígitos',
}
const SENSITIVE_TYPES = ['account']
const BY_PLATFORM = {
  'netflix':        ['login', 'reset', 'travel', 'home', 'account'],
  'disney+':        ['login', 'travel'],
  'hbo max':        ['login', 'reset'],
  'crunchyroll':    ['login', 'reset'],
  'amazon prime':   ['login', 'reset'],
  'chatgpt':        ['login'],
  'openai':         ['login'],
  'universal plus': ['login', 'reset'],
  'universal':      ['login', 'reset'],
  'spotify':        ['login', 'reset'],
  'paramount+':     ['login', 'reset'],
}
const typeIdsFor = (name) => BY_PLATFORM[(name || '').toLowerCase().trim()] || ['login', 'reset']

/* ── Claves ─────────────────────────────────────────────── */
const hashToken = (t) => crypto.createHash('sha256').update(String(t)).digest('hex')

function newToken() {
  return TOKEN_PREFIX + crypto.randomBytes(24).toString('base64url')
}

// Código de acceso del comprador: largo y aleatorio (no se puede adivinar)
function newAccessCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  const bytes = crypto.randomBytes(12)
  let s = ''
  for (let i = 0; i < 12; i++) s += chars[bytes[i] % chars.length]
  return `${ACCESS_PREFIX}${s}`
}

// Enlace que abre el login de StreamPanel con el código puesto y entra solo
function accessLink(code) {
  const base = (process.env.PUBLIC_APP_URL || (process.env.FRONTEND_URL || '').split(',')[0] || 'http://localhost:5173').trim().replace(/\/+$/, '')
  return `${base}/?ref=${encodeURIComponent(code)}`
}

/* ── Middleware: la tienda se autentica con su clave ───── */
async function integrationAuth(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7).trim() : ''
  if (!token.startsWith(TOKEN_PREFIX))
    return res.status(401).json({ message: 'Clave de integración requerida', code: 'NO_TOKEN' })

  try {
    const { data: row } = await supabase
      .from('integration_tokens')
      .select('id, provider_id, revoked_at, provider:users!integration_tokens_provider_id_fkey(id, name, role, panel_name)')
      .eq('token_hash', hashToken(token))
      .maybeSingle()
    if (!row || row.revoked_at)
      return res.status(401).json({ message: 'La clave no es válida o fue revocada. Genera una nueva en StreamPanel.', code: 'BAD_TOKEN' })
    if (row.provider?.role !== 'proveedor' && row.provider?.role !== 'admin')
      return res.status(403).json({ message: 'La clave no pertenece a un proveedor', code: 'BAD_TOKEN' })
    if (await isProviderSuspended(row.provider_id, { noCache: true }).catch(() => false))
      return res.status(403).json({ message: 'Tu cuenta de StreamPanel está suspendida', code: 'PROVIDER_SUSPENDED' })

    req.integration = { tokenId: row.id, providerId: row.provider_id, provider: row.provider }
    // Último uso: como mucho una escritura por minuto
    if (!req.app.locals.tokenSeen) req.app.locals.tokenSeen = new Map()
    const seen = req.app.locals.tokenSeen
    if (Date.now() - (seen.get(row.id) || 0) > 60_000) {
      seen.set(row.id, Date.now())
      supabase.from('integration_tokens').update({ last_used_at: new Date().toISOString() }).eq('id', row.id).then(() => {}, () => {})
    }
    next()
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
}

/* ── Límite de intentos en memoria (por IP o por clave) ── */
function rateLimit({ windowMs, max, key = (req) => req.ip, message = 'Demasiados intentos. Espera unos minutos.' }) {
  const hits = new Map()
  return (req, res, next) => {
    const k = key(req)
    const now = Date.now()
    const list = (hits.get(k) || []).filter(t => now - t < windowMs)
    if (list.length >= max) {
      res.set('Retry-After', String(Math.ceil(windowMs / 1000)))
      return res.status(429).json({ message, code: 'RATE_LIMIT' })
    }
    list.push(now); hits.set(k, list)
    if (hits.size > 5000) for (const [kk, v] of hits) if (!v.some(t => now - t < windowMs)) hits.delete(kk)
    next()
  }
}

// Busca un correo del proveedor sin importar mayúsculas ni espacios
async function findProviderEmail(providerId, email) {
  const clean = String(email || '').trim().toLowerCase()
  if (!clean || !clean.includes('@')) return null
  const { data } = await supabase
    .from('emails')
    .select('id, email, active, last_check_ok, vinculations(id, platform_id, active, expires_at)')
    .eq('user_id', providerId)
  return (data || []).find(e => String(e.email || '').trim().toLowerCase() === clean) || null
}

module.exports = {
  TOKEN_PREFIX, ACCESS_PREFIX, SOURCE, TYPE_LABELS, SENSITIVE_TYPES, typeIdsFor,
  hashToken, newToken, newAccessCode, accessLink, integrationAuth, rateLimit, findProviderEmail,
}
