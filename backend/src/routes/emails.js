const router   = require('express').Router()
const supabase  = require('../supabase')
const { authMiddleware } = require('../authMiddleware')

router.use(authMiddleware)

// ── GET /api/emails ──────────────────────────────────────
router.get('/', async (req, res) => {
  const isAdmin = req.user.role === 'admin'
  const query   = isAdmin
    ? supabase.from('emails').select('*, users(id, name, email), vinculations(*, platforms(*))')
    : supabase.from('emails').select('*, vinculations(*, platforms(*))').eq('user_id', req.user.id)

  const { data, error } = await query.order('created_at', { ascending: false })
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

// ── POST /api/emails ─────────────────────────────────────
router.post('/', async (req, res) => {
  try {
    const { email, password, platforms, expiresAt, imapHost, imapPort, imapSsl, imapProtocol } = req.body

    if (!email || !password)
      return res.status(400).json({ message: 'Correo y contraseña requeridos' })

    if (req.user.role !== 'admin') {
      const { data: userData } = await supabase
        .from('users').select('email_limit').eq('id', req.user.id).single()
      const limit = userData?.email_limit ?? 3
      if (limit !== -1) {
        const { count } = await supabase
          .from('emails').select('*', { count: 'exact', head: true }).eq('user_id', req.user.id)
        if (count >= limit)
          return res.status(403).json({ message: `Límite de ${limit} correos alcanzado. Contacta al administrador.` })
      }
    }

    const { data: existing } = await supabase
      .from('emails').select('id').eq('email', email.trim()).eq('user_id', req.user.id).single()
    if (existing)
      return res.status(409).json({ message: 'Este correo ya está registrado en tu cuenta' })

    const record = {
      user_id:       req.user.id,
      email:         email.trim(),
      password:      password.trim(),
      active:        true,
      imap_host:     imapHost     || null,
      imap_port:     imapPort     || null,
      imap_ssl:      imapSsl      !== undefined ? imapSsl : true,
      imap_protocol: imapProtocol || 'imap',
    }

    const { data: newEmail, error } = await supabase
      .from('emails').insert(record).select().single()
    if (error) throw error

    if (platforms?.length > 0) {
      const vins = platforms.map(platformId => ({
        email_id:    newEmail.id,
        platform_id: platformId,
        expires_at:  expiresAt || null,
        active:      true,
      }))
      await supabase.from('vinculations').insert(vins)
    }

    res.status(201).json({ message: 'Correo registrado correctamente', emailId: newEmail.id })
  } catch (err) {
    console.error('Error creating email:', err.message)
    res.status(500).json({ message: err.message })
  }
})

// ── PATCH /api/emails/:id/platforms ─────────────────────
// Reemplaza las plataformas vinculadas a un correo existente
router.patch('/:id/platforms', async (req, res) => {
  try {
    const { platforms, expiresAt } = req.body  // platforms: array de platform_id

    // Verificar propiedad
    const { data: emailRec } = await supabase
      .from('emails').select('user_id').eq('id', req.params.id).single()
    if (!emailRec) return res.status(404).json({ message: 'Correo no encontrado' })
    if (req.user.role !== 'admin' && emailRec.user_id !== req.user.id)
      return res.status(403).json({ message: 'Sin permisos' })

    // Borrar vinculations actuales
    await supabase.from('vinculations').delete().eq('email_id', req.params.id)

    // Insertar las nuevas
    if (platforms?.length > 0) {
      const vins = platforms.map(platformId => ({
        email_id:    req.params.id,
        platform_id: platformId,
        expires_at:  expiresAt || null,
        active:      true,
      }))
      const { error } = await supabase.from('vinculations').insert(vins)
      if (error) throw error
    }

    res.json({ message: 'Plataformas actualizadas' })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── PATCH /api/emails/:id/vinculations/:vinId/expiry ────
// Editar vigencia de una vinculación específica
router.patch('/:id/vinculations/:vinId/expiry', async (req, res) => {
  try {
    const { data: emailRec } = await supabase
      .from('emails').select('user_id').eq('id', req.params.id).single()
    if (!emailRec) return res.status(404).json({ message: 'Correo no encontrado' })
    if (req.user.role !== 'admin' && emailRec.user_id !== req.user.id)
      return res.status(403).json({ message: 'Sin permisos' })

    const { action, days, expiresAt } = req.body

    const { data: vin } = await supabase
      .from('vinculations').select('expires_at').eq('id', req.params.vinId).single()
    if (!vin) return res.status(404).json({ message: 'Vinculación no encontrada' })

    let newDate = null
    if (action === 'clear') {
      newDate = null
    } else if (action === 'set' && expiresAt) {
      newDate = new Date(expiresAt).toISOString()
    } else if (action === 'add' && days) {
      const base = vin.expires_at && new Date(vin.expires_at) > new Date()
        ? new Date(vin.expires_at) : new Date()
      base.setDate(base.getDate() + parseInt(days))
      newDate = base.toISOString()
    } else if (action === 'subtract' && days) {
      const base = vin.expires_at ? new Date(vin.expires_at) : new Date()
      base.setDate(base.getDate() - parseInt(days))
      newDate = base.toISOString()
    }

    const { data, error } = await supabase
      .from('vinculations').update({ expires_at: newDate }).eq('id', req.params.vinId).select().single()
    if (error) throw error
    res.json({ message: 'Vigencia actualizada', expires_at: data.expires_at })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── PATCH /api/emails/:id/vinculations/:vinId/toggle ────
// Suspender/activar una vinculación específica
router.patch('/:id/vinculations/:vinId/toggle', async (req, res) => {
  try {
    const { data: emailRec } = await supabase
      .from('emails').select('user_id').eq('id', req.params.id).single()
    if (!emailRec) return res.status(404).json({ message: 'Correo no encontrado' })
    if (req.user.role !== 'admin' && emailRec.user_id !== req.user.id)
      return res.status(403).json({ message: 'Sin permisos' })

    const { data: vin } = await supabase
      .from('vinculations').select('active').eq('id', req.params.vinId).single()
    if (!vin) return res.status(404).json({ message: 'Vinculación no encontrada' })

    const { data, error } = await supabase
      .from('vinculations').update({ active: !vin.active }).eq('id', req.params.vinId).select().single()
    if (error) throw error
    res.json({ message: `Plataforma ${data.active ? 'activada' : 'suspendida'}`, active: data.active })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── POST /api/emails/:id/vinculations ───────────────────
// Agrega UNA plataforma al correo (sin tocar las existentes)
router.post('/:id/vinculations', async (req, res) => {
  try {
    const { data: emailRec } = await supabase
      .from('emails').select('user_id').eq('id', req.params.id).single()
    if (!emailRec) return res.status(404).json({ message: 'Correo no encontrado' })
    if (req.user.role !== 'admin' && emailRec.user_id !== req.user.id)
      return res.status(403).json({ message: 'Sin permisos' })

    const { platform_id, expires_at, active = true } = req.body
    if (!platform_id) return res.status(400).json({ message: 'platform_id requerido' })

    // Evitar duplicado
    const { data: existing } = await supabase
      .from('vinculations').select('id')
      .eq('email_id', req.params.id).eq('platform_id', platform_id).single()
    if (existing) return res.status(409).json({ message: 'Esta plataforma ya está vinculada' })

    const { data, error } = await supabase
      .from('vinculations')
      .insert({ email_id: req.params.id, platform_id, expires_at: expires_at || null, active })
      .select().single()
    if (error) throw error
    res.status(201).json({ message: 'Plataforma vinculada', vinculation: data })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── DELETE /api/emails/:id/vinculations/:vinId ───────────
// Elimina UNA plataforma del correo y sus assignments asociadas
router.delete('/:id/vinculations/:vinId', async (req, res) => {
  try {
    const { data: emailRec } = await supabase
      .from('emails').select('user_id').eq('id', req.params.id).single()
    if (!emailRec) return res.status(404).json({ message: 'Correo no encontrado' })
    if (req.user.role !== 'admin' && emailRec.user_id !== req.user.id)
      return res.status(403).json({ message: 'Sin permisos' })

    // Obtener el platform_id antes de borrar
    const { data: vin } = await supabase
      .from('vinculations').select('platform_id').eq('id', req.params.vinId).single()

    if (vin) {
      // Borrar assignments que usen este correo + plataforma
      await supabase.from('assignments')
        .delete()
        .eq('email_id', req.params.id)
        .eq('platform_id', vin.platform_id)
    }

    const { error } = await supabase
      .from('vinculations').delete().eq('id', req.params.vinId).eq('email_id', req.params.id)
    if (error) throw error
    res.json({ message: 'Plataforma eliminada' })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── DELETE /api/emails/:id ───────────────────────────────
router.delete('/:id', async (req, res) => {
  const { data: email } = await supabase
    .from('emails').select('user_id').eq('id', req.params.id).single()

  if (!email) return res.status(404).json({ message: 'Correo no encontrado' })
  if (req.user.role !== 'admin' && email.user_id !== req.user.id)
    return res.status(403).json({ message: 'Sin permisos para eliminar este correo' })

  await supabase.from('vinculations').delete().eq('email_id', req.params.id)
  const { error } = await supabase.from('emails').delete().eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })

  res.json({ message: 'Correo eliminado correctamente' })
})

module.exports = router