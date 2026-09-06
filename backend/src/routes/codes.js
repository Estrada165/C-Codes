const router   = require('express').Router()
const supabase  = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { fetchCodeFromEmail } = require('../imapService')

router.use(authMiddleware)

// ── POST /api/codes/fetch ────────────────────────────────
router.post('/fetch', async (req, res) => {
  try {
    const { emailId, platformId, emailType = 'any' } = req.body
    if (!emailId || !platformId)
      return res.status(400).json({ message: 'emailId y platformId requeridos' })

    const { data: emailRecord } = await supabase
      .from('emails').select('*').eq('id', emailId).single()
    if (!emailRecord) return res.status(404).json({ message: 'Correo no encontrado' })

    // ── Permisos ─────────────────────────────────────────
    if (req.user.role === 'admin') {
      // ok
    } else if (req.user.role === 'distribuidor') {
      const inviteCode = req.user.invite_code
      if (!inviteCode)
        return res.status(403).json({ message: 'Sin código de acceso. Vuelve a iniciar sesión.' })

      const { data: invite } = await supabase
        .from('invite_codes').select('id, active, expires_at').eq('code', inviteCode).single()

      if (!invite || !invite.active)
        return res.status(403).json({ message: 'Tu código ha sido desactivado.' })
      if (invite.expires_at && new Date(invite.expires_at) < new Date())
        return res.status(403).json({ message: 'Tu código ha expirado. Contacta a tu proveedor.' })

      // Nuevo modelo: una fila por correo+distribuidor+plataforma
      const { data: assignment } = await supabase
        .from('assignments').select('id, expires_at, allowed_types')
        .eq('invite_code_id', invite.id)
        .eq('email_id', emailId)
        .eq('platform_id', platformId)
        .single()

      if (!assignment)
        return res.status(403).json({ message: 'No tienes acceso a esta plataforma para ese correo.' })
      if (assignment.expires_at && new Date(assignment.expires_at) < new Date())
        return res.status(403).json({ message: 'Tu acceso a esta plataforma ha vencido. Contacta a tu proveedor.' })

      // Bloquear siempre tipo 'account' para distribuidores — códigos sensibles de cambio de cuenta
// Tipo 'account' — solo permitido si el proveedor lo habilitó explícitamente en allowed_types
if (emailType === 'account') {
  const allowed = assignment.allowed_types || []
  if (!allowed.includes('account')) {
    return res.status(403).json({ message: 'Este tipo de código no está habilitado para tu acceso.' })
  }
}

      // Validar tipo permitido — si allowed_types está definido, solo esos tipos
      if (assignment.allowed_types && assignment.allowed_types.length > 0 && emailType !== 'any') {
        if (!assignment.allowed_types.includes(emailType)) {
          return res.status(403).json({ message: 'No tienes permiso para solicitar este tipo de código.' })
        }
      }
    } else {
      if (emailRecord.user_id !== req.user.id)
        return res.status(403).json({ message: 'Sin permisos sobre este correo.' })
    }

    const { data: platform } = await supabase
      .from('platforms').select('*').eq('id', platformId).single()
    if (!platform) return res.status(404).json({ message: 'Plataforma no encontrada' })

    // ── Buscar correos nuevos ─────────────────────────────
    const freshResults = await fetchCodeFromEmail(emailRecord, platform, emailType, 3)

    if (freshResults && freshResults.length > 0) {
      // Guardar el primero en BD (con html y link para recuperación futura)
      const first = freshResults[0]
      await supabase.from('codes_log').insert({
        user_id:     req.user.id,
        email_id:    emailId,
        platform_id: platformId,
        code:        first.code      || null,
        type:        first.type,
        subject:     first.subject,
        html:        first.html      || null,
        main_link:   first.mainLink  || null,
        from_addr:   first.from      || null,
      })
      return res.json({ results: freshResults, fromCache: false })
    }

    // ── No hay correos nuevos ────────────────────────────
    // Distribuidores: NO mostrar caché — evita mostrar códigos vencidos
    if (req.user.role === 'distribuidor') {
      return res.status(404).json({
        message: 'No hay correos nuevos en este momento. Solicita un nuevo código e inténtalo de nuevo.'
      })
    }

    // Admin/proveedor: buscar en BD el último (caché tipado)
    let cacheQuery = supabase
      .from('codes_log')
      .select('*')
      .eq('email_id', emailId)
      .eq('platform_id', platformId)
      .not('html', 'is', null)
      .order('created_at', { ascending: false })
      .limit(1)

    // Filtrar caché por tipo si no es 'any'
    if (emailType && emailType !== 'any') {
      cacheQuery = cacheQuery.eq('type', emailType === 'login' ? 'OTP' : emailType === 'reset' ? 'LINK' : emailType.toUpperCase())
    }

    const { data: lastLog } = await cacheQuery.single()

    if (lastLog?.html) {
      const cached = {
        code:        lastLog.code      || null,
        mainLink:    lastLog.main_link || null,
        type:        lastLog.type,
        platform:    platform.name,
        from:        lastLog.from_addr || '',
        subject:     lastLog.subject   || '',
        html:        lastLog.html,
        receivedAt:  new Date(lastLog.created_at).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
        dateIso:     lastLog.created_at,
      }
      return res.json({ results: [cached], fromCache: true, cachedAt: lastLog.created_at })
    }

    // ── Nada encontrado ───────────────────────────────────
    return res.status(404).json({
      message: 'No se encontró ningún correo reciente de esta plataforma'
    })

  } catch (err) {
    console.error('Error fetching code:', err.message)
    res.status(500).json({ message: err.message })
  }
})

// ── GET /api/codes/history ───────────────────────────────
router.get('/history', async (req, res) => {
  const query = req.user.role === 'admin'
    ? supabase.from('codes_log').select('*, platforms(name, color), emails(email)')
    : supabase.from('codes_log').select('*, platforms(name, color), emails(email)').eq('user_id', req.user.id)

  const { data, error } = await query.order('created_at', { ascending: false }).limit(50)
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

module.exports = router