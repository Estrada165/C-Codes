const router  = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')

router.use(authMiddleware)

// ── GET /api/assignments/my — distribuidor ve sus correos ──
router.get('/my', async (req, res) => {
  let inviteCode = req.user.invite_code
  if (!inviteCode) {
    const { data: userData } = await supabase
      .from('users').select('invite_code').eq('id', req.user.id).single()
    if (!userData?.invite_code) return res.json([])
    inviteCode = userData.invite_code
  }

  const { data: ic } = await supabase
    .from('invite_codes').select('id, active, expires_at').eq('code', inviteCode).single()

  if (!ic) return res.json([])
  if (!ic.active) return res.status(403).json({ message: 'Tu acceso ha sido desactivado.' })
  if (ic.expires_at && new Date(ic.expires_at) < new Date())
    return res.status(403).json({ message: 'Tu acceso ha expirado. Contacta a tu proveedor.' })

  const { data, error } = await supabase
    .from('assignments')
    .select(`
      id, created_at, expires_at, allowed_types,
      emails(id, email),
      platform:platforms(id, name, color)
    `)
    .eq('invite_code_id', ic.id)

  if (error) return res.status(500).json({ message: error.message })

  // Excluir vencidas
  const active = (data || []).filter(a => !a.expires_at || new Date(a.expires_at) > new Date())
  res.json(active)
})

// ── Actividad de los distribuidores (también la usa /api/dashboard del proveedor) ──
async function buildActivity(user) {
  const isProveedor = user.role === 'proveedor'
  let codesQuery = supabase.from('invite_codes').select('id, code, label, phone, provider_id').eq('active', true)
  if (isProveedor) codesQuery = codesQuery.eq('provider_id', user.id)
  const { data: codes } = await codesQuery
  if (!codes?.length) return []

  const { data: distUsers } = await supabase
    .from('users').select('id, name, invite_code, created_at, expires_at, active, phone')
    .eq('role', 'distribuidor').in('invite_code', codes.map(c => c.code))

  const distUserIds = (distUsers || []).map(u => u.id)
  const logsByUser = new Map()
  if (distUserIds.length > 0) {
    const { data: logs } = await supabase
      .from('codes_log').select('user_id, created_at, platform_id, platforms(name, color)')
      .in('user_id', distUserIds).order('created_at', { ascending: false }).limit(10000)
    for (const l of logs || []) {
      if (!logsByUser.has(l.user_id)) logsByUser.set(l.user_id, [])
      logsByUser.get(l.user_id).push(l)
    }
  }
  const userByCode = new Map((distUsers || []).map(u => [u.invite_code, u]))
  const since24h   = new Date(Date.now() - 24 * 3600 * 1000)

  return codes.map(code => {
    const distUser   = userByCode.get(code.code)
    const userLogs   = distUser ? (logsByUser.get(distUser.id) || []) : []
    const byPlatform = {}
    userLogs.forEach(l => { const n = l.platforms?.name || 'Desconocida'; byPlatform[n] = (byPlatform[n] || 0) + 1 })
    return {
      codeId: code.id, code: code.code, label: code.label,
      phone: code.phone || distUser?.phone || null,
      hasUser: !!distUser, userName: distUser?.name || null,
      userId: distUser?.id || null, userActive: distUser?.active ?? null,
      expiresAt: distUser?.expires_at || null,
      totalRequests: userLogs.length,
      today: userLogs.filter(l => new Date(l.created_at) > since24h).length,
      lastRequest: userLogs[0]?.created_at || null,
      lastAccess: distUser?.created_at || null,
      byPlatform, recentLogs: userLogs.slice(0, 5),
    }
  })
}

// ── GET /api/assignments/activity ───────────────────────
router.get('/activity', async (req, res) => {
  if (req.user.role !== 'admin' && req.user.role !== 'proveedor') return res.status(403).json({ message: 'Sin permisos' })
  try { res.json(await buildActivity(req.user)) }
  catch (err) { res.status(500).json({ message: err.message }) }
})

// ── GET /api/assignments ─────────────────────────────────
router.get('/', async (req, res) => {
  const isAdmin     = req.user.role === 'admin'
  const isProveedor = req.user.role === 'proveedor'
  if (!isAdmin && !isProveedor) return res.status(403).json({ message: 'Sin permisos' })

  let query = supabase
    .from('assignments')
    .select(`
      id, created_at, expires_at, allowed_types,
      emails(id, email),
      platform:platforms(id, name, color),
      invite_code:invite_codes!assignments_invite_code_id_fkey(*),
      provider:users!assignments_provider_id_fkey(id, name)
    `)
    .order('created_at', { ascending: false })

  if (isProveedor) query = query.eq('provider_id', req.user.id)
  const { data, error } = await query
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

// ── POST /api/assignments ────────────────────────────────
// Crea UNA asignación por plataforma. Llamar una vez por cada plataforma seleccionada.
router.post('/', async (req, res) => {
  const isAdmin     = req.user.role === 'admin'
  const isProveedor = req.user.role === 'proveedor'
  if (!isAdmin && !isProveedor)
    return res.status(403).json({ message: 'Solo proveedores pueden asignar correos' })

  const { emailId, inviteCodeId, platformId, expiresAt } = req.body
  if (!emailId || !inviteCodeId || !platformId)
    return res.status(400).json({ message: 'emailId, inviteCodeId y platformId requeridos' })

  if (isProveedor) {
    const { data: email } = await supabase.from('emails').select('user_id').eq('id', emailId).single()
    if (!email || email.user_id !== req.user.id)
      return res.status(403).json({ message: 'Este correo no te pertenece' })
    const { data: ic } = await supabase.from('invite_codes').select('provider_id').eq('id', inviteCodeId).single()
    if (!ic || ic.provider_id !== req.user.id)
      return res.status(403).json({ message: 'Este código no te pertenece' })
  }

  // Verificar que la vinculation del correo+plataforma no esté vencida ni suspendida
  const { data: vin } = await supabase
    .from('vinculations')
    .select('id, expires_at, active')
    .eq('email_id', emailId)
    .eq('platform_id', platformId)
    .single()

  if (vin) {
    if (vin.active === false)
      return res.status(400).json({ message: 'Esta plataforma está suspendida en ese correo.' })
    if (vin.expires_at && new Date(vin.expires_at) < new Date())
      return res.status(400).json({ message: 'La vinculación de esta plataforma con ese correo ha vencido.' })
  }

  const { allowedTypes } = req.body  // array de tipos: ['login','reset','travel','home'] o null

  const { data, error } = await supabase
    .from('assignments')
    .upsert({
      email_id:       emailId,
      invite_code_id: inviteCodeId,
      platform_id:    platformId,
      provider_id:    req.user.id,
      expires_at:     expiresAt    || null,
      allowed_types:  allowedTypes || null,
    }, { onConflict: 'email_id,invite_code_id,platform_id' })
    .select().single()

  if (error) return res.status(500).json({ message: error.message })
  res.status(201).json({ message: 'Asignación creada', assignment: data })
})

// ── PATCH /api/assignments/:id/expiry ────────────────────
router.patch('/:id/expiry', async (req, res) => {
  if (req.user.role !== 'proveedor')
    return res.status(403).json({ message: 'Solo el proveedor puede editar la vigencia' })

  const { data: a } = await supabase
    .from('assignments').select('provider_id, expires_at').eq('id', req.params.id).single()
  if (!a) return res.status(404).json({ message: 'No encontrada' })
  if (a.provider_id !== req.user.id) return res.status(403).json({ message: 'No es tuya' })

  const { action, days, expiresAt } = req.body
  let newDate = null

  if (action === 'clear') {
    newDate = null
  } else if (action === 'set' && expiresAt) {
    newDate = new Date(expiresAt).toISOString()
  } else if (action === 'add' && days) {
    const base = a.expires_at && new Date(a.expires_at) > new Date()
      ? new Date(a.expires_at) : new Date()
    base.setDate(base.getDate() + parseInt(days))
    newDate = base.toISOString()
  } else if (action === 'subtract' && days) {
    const base = a.expires_at ? new Date(a.expires_at) : new Date()
    base.setDate(base.getDate() - parseInt(days))
    newDate = base.toISOString()
  }

  const { data, error } = await supabase
    .from('assignments').update({ expires_at: newDate }).eq('id', req.params.id).select().single()
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Vigencia actualizada', expires_at: data.expires_at })
})

// ── PATCH /api/assignments/:id/types ────────────────────
router.patch('/:id/types', async (req, res) => {
  const isAdmin     = req.user.role === 'admin'
  const isProveedor = req.user.role === 'proveedor'
  if (!isAdmin && !isProveedor) return res.status(403).json({ message: 'Sin permisos' })

  if (isProveedor) {
    const { data: a } = await supabase.from('assignments').select('provider_id').eq('id', req.params.id).single()
    if (!a || a.provider_id !== req.user.id) return res.status(403).json({ message: 'No es tuya' })
  }

  const { allowedTypes } = req.body
  if (!Array.isArray(allowedTypes) || allowedTypes.length === 0)
    return res.status(400).json({ message: 'Debe haber al menos un tipo' })

  const { data, error } = await supabase
    .from('assignments').update({ allowed_types: allowedTypes }).eq('id', req.params.id).select().single()
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Tipos actualizados', allowed_types: data.allowed_types })
})

// ── DELETE /api/assignments/:id ──────────────────────────
router.delete('/:id', async (req, res) => {
  const isAdmin     = req.user.role === 'admin'
  const isProveedor = req.user.role === 'proveedor'
  if (!isAdmin && !isProveedor) return res.status(403).json({ message: 'Sin permisos' })

  if (isProveedor) {
    const { data: a } = await supabase.from('assignments').select('provider_id').eq('id', req.params.id).single()
    if (!a || a.provider_id !== req.user.id)
      return res.status(403).json({ message: 'No puedes eliminar esta asignación' })
  }

  const { error } = await supabase.from('assignments').delete().eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Asignación eliminada' })
})

module.exports = router
module.exports.buildActivity = buildActivity