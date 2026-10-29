const router   = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { fetchCodeFromEmail, friendlyError } = require('../imapService')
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
// body: { emailId, platformId, emailType = 'any', retry? }
// `retry` lo envía el panel v2 mientras espera el correo: en ese caso
// "no hay nada todavía" responde 200 con results: [] para seguir esperando.
router.post('/fetch', async (req, res) => {
  try {
    const { emailId, platformId, emailType = 'any', retry } = req.body
    const isWaiting = typeof retry === 'number'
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
      freshResults = await fetchCodeFromEmail(emailRecord, platform, emailType, 3)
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
      return res.json({ results: freshResults, fromCache: false })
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
          code:       lastLog.code      || null,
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
    let query = supabase.from('codes_log').select('*, platforms(name, color), emails(email)')
    if (req.user.role !== 'admin') query = query.eq('user_id', req.user.id)

    const { data, error } = await query.order('created_at', { ascending: false }).limit(50)
    if (error) throw error
    res.json(data)
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

module.exports = router