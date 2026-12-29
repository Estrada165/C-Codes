// StreamPanel · Actualización al instante (Server-Sent Events)
//
// Cada pantalla abierta mantiene una conexión liviana con GET /api/events.
// Cuando alguien guarda un cambio (POST/PATCH/PUT/DELETE que sale bien), se avisa
// «cambió X» a quienes les corresponde, y su pantalla se refresca sola.
// Nunca se envían datos por aquí: solo el aviso. Los datos se piden como siempre (con permisos).
//
// A quién llega:  admin → todo · proveedor → sus cambios y los del admin
//                 distribuidor → cambios de su proveedor y del admin
const jwt = require('jsonwebtoken')
const supabase = require('./supabase')

const clients = new Set()   // { res, id, role, providerId }
const HEARTBEAT_MS = 25 * 1000
const SKIP = ['/api/auth', '/api/push', '/api/system', '/api/events', '/api/codes/fetch', '/api/public']

async function providerOf(user) {
  if (user.role !== 'distribuidor') return null
  try {
    const { data: u } = await supabase.from('users').select('invite_code, provider_id').eq('id', user.id).maybeSingle()
    if (u?.provider_id) return u.provider_id
    if (!u?.invite_code) return null
    const { data: ic } = await supabase.from('invite_codes').select('provider_id').eq('code', u.invite_code).maybeSingle()
    return ic?.provider_id || null
  } catch { return null }
}

// GET /api/events?token=…  (EventSource no permite cabeceras, por eso el token va en la URL)
async function stream(req, res) {
  let user
  try { user = jwt.verify(String(req.query.token || ''), process.env.JWT_SECRET) }
  catch { return res.status(401).end() }

  res.writeHead(200, {
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  })
  res.write('retry: 5000\n\n')

  const client = { res, id: user.id, role: user.role, providerId: await providerOf(user) }
  clients.add(client)
  const beat = setInterval(() => res.write(': ping\n\n'), HEARTBEAT_MS)
  req.on('close', () => { clearInterval(beat); clients.delete(client) })
}

function shouldReceive(c, scope) {
  if (c.role === 'admin') return true
  if (scope === 'admin') return false
  if (!scope) return true
  return c.role === 'proveedor' ? c.id === scope : c.providerId === scope
}

function broadcast(section, scope, by) {
  const msg = `event: change\ndata: ${JSON.stringify({ section, by, at: Date.now() })}\n\n`
  for (const c of clients) if (shouldReceive(c, scope)) { try { c.res.write(msg) } catch { /* conexión cerrada */ } }
}

// Middleware: tras un cambio exitoso, avisa a las pantallas abiertas
function changeHook(req, res, next) {
  if (req.method === 'GET' || req.method === 'OPTIONS') return next()
  const url = (req.originalUrl || '').split('?')[0]
  if (!url.startsWith('/api/') || SKIP.some(s => url.startsWith(s))) return next()
  res.on('finish', () => {
    if (res.statusCode >= 400) return
    const section = url.replace(/^\/api\//, '').split('/')[0]
    const u = req.user
    const scope = !u ? null : u.role === 'admin' ? null : u.role === 'proveedor' ? u.id : 'admin'
    broadcast(section, scope, u?.id || null)
  })
  next()
}

const connected = () => clients.size

module.exports = { stream, changeHook, broadcast, connected }
