const router  = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')

router.use(authMiddleware)

function canManage(role) {
  return role === 'admin' || role === 'proveedor'
}

// ── GET /api/invite-codes ────────────────────────────────
router.get('/', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  const isAdmin = req.user.role === 'admin'
  let query = supabase
    .from('invite_codes')
    .select('id, code, label, phone, active, expires_at, created_at, provider_id, provider:users!invite_codes_provider_id_fkey(id, name)')
    .order('created_at', { ascending: false })

  if (!isAdmin) query = query.eq('provider_id', req.user.id)

  const { data, error } = await query
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

// ── POST /api/invite-codes ───────────────────────────────
router.post('/', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  const { code, label, phone, expires_at } = req.body
  if (!code) return res.status(400).json({ message: 'Código requerido' })

  const { data, error } = await supabase
    .from('invite_codes')
    .insert({
      code:        code.toUpperCase().trim(),
      label:       label      || null,
      phone:       phone      || null,
      expires_at:  expires_at || null,
      provider_id: req.user.id,
      active:      true,
    })
    .select()
    .single()

  if (error) {
    if (error.code === '23505') return res.status(409).json({ message: 'Ese código ya existe, genera otro' })
    return res.status(500).json({ message: error.message })
  }
  res.status(201).json(data)
})

// ── PATCH /api/invite-codes/:id/expiry ──────────────────
router.patch('/:id/expiry', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  if (req.user.role === 'proveedor') {
    const { data: current } = await supabase
      .from('invite_codes').select('provider_id').eq('id', req.params.id).single()
    if (!current) return res.status(404).json({ message: 'Código no encontrado' })
    if (current.provider_id !== req.user.id)
      return res.status(403).json({ message: 'No es tuyo' })
  }

  const { expires_at } = req.body

  const { data, error } = await supabase
    .from('invite_codes')
    .update({ expires_at: expires_at || null })
    .eq('id', req.params.id)
    .select()
    .single()

  if (error) return res.status(500).json({ message: error.message })

  // Sincronizar expires_at en el usuario distribuidor vinculado
  await supabase
    .from('users')
    .update({ expires_at: expires_at || null })
    .eq('invite_code', data.code)

  res.json({ message: 'Expiración actualizada', expires_at: data.expires_at })
})

// ── PATCH /api/invite-codes/:id/toggle ──────────────────
router.patch('/:id/toggle', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  const { data: current } = await supabase
    .from('invite_codes').select('active, provider_id, code').eq('id', req.params.id).single()

  if (!current) return res.status(404).json({ message: 'No encontrado' })
  if (req.user.role === 'proveedor' && current.provider_id !== req.user.id)
    return res.status(403).json({ message: 'No es tuyo' })

  const newActive = !current.active
  const { error } = await supabase
    .from('invite_codes').update({ active: newActive }).eq('id', req.params.id)

  if (error) return res.status(500).json({ message: error.message })

  // Sincronizar estado activo en el usuario distribuidor vinculado
  await supabase
    .from('users')
    .update({ active: newActive })
    .eq('invite_code', current.code)

  res.json({ active: newActive })
})

// ── DELETE /api/invite-codes/:id ─────────────────────────
// Al borrar un código, también borra el usuario distribuidor y sus datos
router.delete('/:id', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  // Verificar propiedad si es proveedor
  const { data: inviteCode } = await supabase
    .from('invite_codes').select('id, code, provider_id').eq('id', req.params.id).single()

  if (!inviteCode) return res.status(404).json({ message: 'Código no encontrado' })
  if (req.user.role === 'proveedor' && inviteCode.provider_id !== req.user.id)
    return res.status(403).json({ message: 'No es tuyo' })

  try {
    // 1. Buscar el usuario distribuidor vinculado a este código
    const { data: distUser } = await supabase
      .from('users').select('id').eq('invite_code', inviteCode.code).single()

    if (distUser) {
      // 2. Borrar assignments del distribuidor
      await supabase.from('assignments').delete().eq('distribuidor_id', distUser.id)
      // 3. Borrar codes_log del distribuidor
      await supabase.from('codes_log').delete().eq('user_id', distUser.id)
      // 4. Borrar el usuario distribuidor
      await supabase.from('users').delete().eq('id', distUser.id)
    }

    // 5. Borrar assignments vinculados al invite_code
    await supabase.from('assignments').delete().eq('invite_code_id', inviteCode.id)

    // 6. Borrar el invite_code
    const { error } = await supabase
      .from('invite_codes').delete().eq('id', req.params.id)
    if (error) throw error

    res.json({ message: 'Código y distribuidor eliminados' })
  } catch (err) {
    console.error('Error eliminando invite_code:', err.message)
    res.status(500).json({ message: err.message })
  }
})

// ── PATCH /api/invite-codes/:id/phone ───────────────────
router.patch('/:id/phone', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  if (req.user.role === 'proveedor') {
    const { data: current } = await supabase
      .from('invite_codes').select('provider_id').eq('id', req.params.id).single()
    if (!current) return res.status(404).json({ message: 'Código no encontrado' })
    if (current.provider_id !== req.user.id)
      return res.status(403).json({ message: 'No es tuyo' })
  }

  const { phone } = req.body
  const { data, error } = await supabase
    .from('invite_codes')
    .update({ phone: phone?.trim() || null })
    .eq('id', req.params.id)
    .select().single()

  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Teléfono actualizado', phone: data.phone })
})

module.exports = router