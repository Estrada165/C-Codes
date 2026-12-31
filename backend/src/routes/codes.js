const router   = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { fetchCodeFromEmail, friendlyError, isLinkOnly } = require('../imapService')
const { markHealth, isRecentlyHealthy } = require('../emailHealth')

router.use(authMiddleware)

const isExpired = (date) => date && new Date(date) < new Date()

// Tipo pedido → tipo guardado en codes_log (para el caché de admin/proveedor)
const cacheTypeFor = (emailType) =>
  emailType === 'login' ? 'OTP' : emailType === 'reset' ? 'LINK' : emailType.toUpperCase()

/* ── Permisos del distribuidor sobre correo + plataforma ──
   Devuelve null si puede, o { status, message } si no. */
async function checkDistributorAccess(user, emailId, platformId, emailType) {
  if (!user.invite_code)
    return { status: 403, message: 'Sin código de acceso. Vuelve a iniciar sesión.' }

  const { data: invite } = await supabase
    .from('invite_codes').select('id, active, expires_at').eq('code', user.invite_code).maybeSingle()
  if (!invite || !invite.active)
    return { status: 403, message: 'Tu código ha sido desactivado.' }
  if (isExpired(invite.expires_at))
    return { status: 403, message: 'Tu código ha expirado. Contacta a tu proveedor.' }

  // Una fila por correo + distribuidor + plataforma
  const { data: assignment } = await supabase
    .from('assignments').select('id, expires_at, allowed_types')
    .eq('invite_code_id', invite.id).eq('email_id', emailId).eq('platform_id', platformId)
    .maybeSingle()
  if (!assignment)
    return { status: 403, message: 'No tienes acceso a esta plataforma para ese correo.' }
  if (isExpired(assignment.expires_at))
    return { status: 403, message: 'Tu acceso a esta plataforma ha vencido. Contacta a tu proveedor.' }

  const allowed = assignment.allowed_types || []
  // 'account' (cambios sensibles) solo si el proveedor lo habilitó explícitamente
  if (emailType === 'account' && !allowed.includes('account'))
    return { status: 403, message: 'Este tipo de código no está habilitado para tu acceso.' }
  // Si hay tipos definidos, solo esos
  if (allowed.length && emailType !== 'any' && !allowed.includes(emailType))
    return { status: 403, message: 'No tienes permiso para solicitar este tipo de código.' }

  return null
}

// ── POST /api/codes/fetch ────────────────────────────────
/* ── Límite de pedidos por usuario (protege el panel y los buzones) ──
   El panel revisa cada 5 s durante 1 min (12 pedidos) + pulsaciones manuales.
   Más de 30 pedidos en 1 min → 429 durante 15 s. En memoria: basta con 1 réplica. */
const RATE_WINDOW_MS = 60 * 1000
const RATE_MAX       = 30
const RATE_LOCK_MS   = 15 * 1000
const rateHits  = new Map()   // userId → [horas]
const rateLocks = new Map()   // userId → bloqueado hasta

function rateLimited(userId) {
  const now = Date.now()
  const until = rateLocks.get(userId) || 0
  if (until > now) return Math.ceil((until - now) / 1000)
  const hits = (rateHits.get(userId) || []).filter(t => now - t < RATE_WINDOW_MS)
  hits.push(now)
  rateHits.set(userId, hits)
  if (hits.length > RATE_MAX) {
    rateLocks.set(userId, now + RATE_LOCK_MS); rateHits.delete(userId)
    return Math.ceil(RATE_LOCK_MS / 1000)
  }
  return 0
}
// Limpieza periódica para que los mapas no crezcan
setInterval(() => {
  const now = Date.now()
  for (const [k, v] of rateLocks) if (v <= now) rateLocks.delete(k)
  for (const [k, v] of rateHits) if (!v.some(t => now - t < RATE_WINDOW_MS)) rateHits.delete(k)
}, 5 * 60 * 1000).unref()

/* ── Pedidos simultáneos: otro usuario pidió el mismo correo+plataforma+tipo en el último minuto ──
   Cada uno recibe su propio código y no se sabe cuál es de quién: el panel avisa y muestra los 3 últimos. */
const SIMUL_MS = 60 * 1000
const recentAsks = new Map()   // clave → Map(userId → hora)
function noteAndCheckConcurrent(key, userId) {
  const now = Date.now()
  const users = recentAsks.get(key) || new Map()
  for (const [u, t] of users) if (now - t > SIMUL_MS) users.delete(u)
  let other = 0
  for (const [u, t] of users) if (u !== userId) other = Math.max(other, t)
  users.set(userId, now)
  recentAsks.set(key, users)
  if (recentAsks.size > 2000) for (const [k, m] of recentAsks) if (![...m.values()].some(t => now - t < SIMUL_MS)) recentAsks.delete(k)
  return other ? Math.round((now - other) / 1000) : null
}

/* ── Una sola lectura del buzón a la vez por correo+plataforma+tipo ──
   Si varios distribuidores del mismo correo piden a la vez (o el panel revisa cada 5 s),
   comparten la misma conexión y el resultado se reutiliza 4 s. Menos carga para Gmail/Outlook. */
const SHARE_MS = 4000
const inflight = new Map()   // clave → { at, promise }
function sharedFetch(emailRecord, platform, emailType) {
  const key = `${emailRecord.id}|${platform.id}|${emailType}|${emailRecord.password?.length || 0}|${emailRecord.imap_host || ''}`
  const hit = inflight.get(key)
  if (hit && Date.now() - hit.at < SHARE_MS) return hit.promise
  const promise = fetchCodeFromEmail(emailRecord, platform, emailType, 3)
  inflight.set(key, { at: Date.now(), promise })
  promise.catch(() => inflight.delete(key))   // un error no se reutiliza
  if (inflight.size > 500) for (const [k, v] of inflight) if (Date.now() - v.at > SHARE_MS) inflight.delete(k)
  return promise
}

// body: { emailId, platformId, emailType = 'any', retry? }
// `retry` lo envía el panel v2 mientras espera el correo: en ese caso
// "no hay nada todavía" responde 200 con results: [] para seguir esperando.
router.post('/fetch', async (req, res) => {
  try {
    const { emailId, platformId, emailType = 'any', retry } = req.body
    const isWaiting = typeof retry === 'number'

    const concurrentAgo = noteAndCheckConcurrent(`${emailId}|${platformId}|${emailType}`, req.user.id)
    const concurrent = concurrentAgo === null ? null : { secondsAgo: concurrentAgo }

    const wait = rateLimited(req.user.id)
    if (wait) return res.status(429).json({
      code: 'RATE_LIMIT', retryAfter: wait,
      message: `Demasiados pedidos seguidos. Espera ${wait} s y vuelve a intentarlo.`,
    })
    if (!emailId || !platformId)
      return res.status(400).json({ message: 'emailId y platformId requeridos' })

    const { data: emailRecord } = await supabase
      .from('emails').select('*').eq('id', emailId).maybeSingle()
    if (!emailRecord) return res.status(404).json({ message: 'Correo no encontrado' })

    // ── Permisos ─────────────────────────────────────────
    const role = req.user.role
    if (role === 'distribuidor') {
      const denied = await checkDistributorAccess(req.user, emailId, platformId, emailType)
      if (denied) return res.status(denied.status).json({ message: denied.message })
    } else if (role !== 'admin' && emailRecord.user_id !== req.user.id) {
      return res.status(403).json({ message: 'Sin permisos sobre este correo.' })
    }

    const { data: platform } = await supabase
      .from('platforms').select('*').eq('id', platformId).maybeSingle()
    if (!platform) return res.status(404).json({ message: 'Plataforma no encontrada' })

    // ── Buscar correos nuevos (y anotar la salud del buzón) ──
    let freshResults
    try {
      freshResults = await sharedFetch(emailRecord, platform, emailType)
      if (!isRecentlyHealthy(emailRecord)) markHealth(emailId, true)
    } catch (err) {
      const friendly = friendlyError(err)
      // Solo si falló la conexión/login: un correo ilegible no vuelve «rojo» al buzón
      if (err.connectionError) markHealth(emailId, false, friendly)
      console.error(`Error de correo | ${emailRecord.email} | ${emailRecord.imap_protocol || 'imap'} ${emailRecord.imap_host || '(auto)'} | ${err.message}`)
      return res.status(502).json({
        message: role === 'distribuidor'
          ? 'No pudimos conectar con el correo. Avísale a tu proveedor.'
          : friendly,
      })
    }

    if (freshResults?.length) {
      // Se guarda el primero (con html y link para recuperarlo luego)
      const first = freshResults[0]
      await supabase.from('codes_log').insert({
        user_id:     req.user.id,
        email_id:    emailId,
        platform_id: platformId,
        code:        first.code     || null,
        type:        first.type,
        subject:     first.subject,
        html:        first.html     || null,
        main_link:   first.mainLink || null,
        from_addr:   first.from     || null,
      })
      return res.json({ results: freshResults, fromCache: false, concurrent })
    }

    // ── No hay correos nuevos ────────────────────────────
    // Distribuidores: nunca caché (evita mostrar códigos vencidos)
    if (role === 'distribuidor') {
      if (isWaiting) return res.json({ results: [], fromCache: false })
      return res.status(404).json({ message: 'No hay correos nuevos en este momento. Solicita un nuevo código e inténtalo de nuevo.' })
    }

    // Admin/proveedor: último guardado del mismo tipo
    let cacheQuery = supabase
      .from('codes_log').select('*')
      .eq('email_id', emailId).eq('platform_id', platformId)
      .not('html', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)
    if (emailType && emailType !== 'any') cacheQuery = cacheQuery.eq('type', cacheTypeFor(emailType))

    const { data: lastLog } = await cacheQuery.maybeSingle()
    if (lastLog?.html) {
      return res.json({
        results: [{
          code:       isLinkOnly(platform.name, emailType, lastLog.subject || '') ? null : (lastLog.code || null),
          mainLink:   lastLog.main_link || null,
          type:       lastLog.type,
          platform:   platform.name,
          from:       lastLog.from_addr || '',
          subject:    lastLog.subject   || '',
          html:       lastLog.html,
          receivedAt: new Date(lastLog.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
          dateIso:    lastLog.created_at,
        }],
        fromCache: true,
        cachedAt:  lastLog.created_at,
      })
    }

    if (isWaiting) return res.json({ results: [], fromCache: false })
    return res.status(404).json({ message: 'No se encontró ningún correo reciente de esta plataforma' })
  } catch (err) {
    console.error('Error fetching code:', err.message)
    res.status(500).json({ message: err.message })
  }
})

// ── GET /api/codes/history ───────────────────────────────
router.get('/history', async (req, res) => {
  try {
    let query = supabase.from('codes_log').select('id, user_id, email_id, platform_id, code, type, subject, created_at, main_link, from_addr, platforms(name, color), emails(email)')   // sin html: lista liviana
    if (req.user.role !== 'admin') query = query.eq('user_id', req.user.id)

    const { data, error } = await query.order('created_at', { ascending: false }).limit(50)
    if (error) throw error
    res.json(data)
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

module.exports = router