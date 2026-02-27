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
// Solo el proveedor dueño (o admin) puede editar la expiración
router.patch('/:id/expiry', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  // Verificar propiedad si es proveedor
  if (req.user.role === 'proveedor') {
    const { data: current } = await supabase
      .from('invite_codes').select('provider_id').eq('id', req.params.id).single()
    if (!current) return res.status(404).json({ message: 'Código no encontrado' })
    if (current.provider_id !== req.user.id)
      return res.status(403).json({ message: 'No es tuyo' })
  }

  const { expires_at } = req.body  // null = sin expiración, string ISO = fecha

  const { data, error } = await supabase
    .from('invite_codes')
    .update({ expires_at: expires_at || null })
    .eq('id', req.params.id)
    .select()
    .single()

  if (error) return res.status(500).json({ message: error.message })

  // Sincronizar expires_at en el usuario distribuidor vinculado
  // para que el admin también vea la nueva fecha en la tabla de usuarios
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
    .from('invite_codes').select('active, provider_id').eq('id', req.params.id).single()

  if (!current) return res.status(404).json({ message: 'No encontrado' })
  if (req.user.role === 'proveedor' && current.provider_id !== req.user.id)
    return res.status(403).json({ message: 'No es tuyo' })

  const { error } = await supabase
    .from('invite_codes').update({ active: !current.active }).eq('id', req.params.id)

  if (error) return res.status(500).json({ message: error.message })
  res.json({ active: !current.active })
})

// ── DELETE /api/invite-codes/:id ─────────────────────────
router.delete('/:id', async (req, res) => {
  if (!canManage(req.user.role))
    return res.status(403).json({ message: 'Sin permisos' })

  if (req.user.role === 'proveedor') {
    const { data: c } = await supabase
      .from('invite_codes').select('provider_id').eq('id', req.params.id).single()
    if (!c || c.provider_id !== req.user.id)
      return res.status(403).json({ message: 'No es tuyo' })
  }

  const { error } = await supabase
    .from('invite_codes').delete().eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Eliminado' })
})

module.exports = router