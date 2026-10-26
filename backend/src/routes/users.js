const router  = require('express').Router()
const bcrypt  = require('bcryptjs')
const supabase = require('../supabase')
const { authMiddleware, adminOnly } = require('../authMiddleware')

// ── Rutas públicas (cualquier usuario autenticado) ───────
router.patch('/me/name', authMiddleware, async (req, res) => {
  const { name } = req.body
  if (!name?.trim()) return res.status(400).json({ message: 'Nombre requerido' })
  const { error } = await supabase.from('users').update({ name: name.trim() }).eq('id', req.user.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Nombre actualizado', name: name.trim() })
})

router.patch('/me/password', authMiddleware, async (req, res) => {
  const { current, newPass } = req.body
  if (!current || !newPass)  return res.status(400).json({ message: 'Datos incompletos' })
  if (newPass.length < 6)    return res.status(400).json({ message: 'Mínimo 6 caracteres' })
  const { data: user } = await supabase.from('users').select('password').eq('id', req.user.id).single()
  if (!user) return res.status(404).json({ message: 'Usuario no encontrado' })
  const valid = await bcrypt.compare(current, user.password)
  if (!valid) return res.status(401).json({ message: 'Contraseña actual incorrecta' })
  const hash = await bcrypt.hash(newPass, 10)
  const { error } = await supabase.from('users').update({ password: hash }).eq('id', req.user.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Contraseña actualizada' })
})

// ── Branding del panel (v2) ──────────────────────────────
// Proveedor → su propio branding · Distribuidor → el de su proveedor · Admin → null
const BRAND_COLS = 'panel_name, panel_logo_url, panel_accent'

async function resolveProviderId(me) {
  if (me.role === 'proveedor') return me.id
  if (me.role !== 'distribuidor') return null
  if (me.provider_id) return me.provider_id
  if (me.invite_code) {
    const { data: ic } = await supabase
      .from('invite_codes').select('created_by').eq('code', me.invite_code).maybeSingle()
    return ic?.created_by || null
  }
  return null
}

router.get('/me/branding', authMiddleware, async (req, res) => {
  try {
    const { data: me } = await supabase
      .from('users').select('id, role, provider_id, invite_code').eq('id', req.user.id).single()
    if (!me) return res.status(404).json({ message: 'Usuario no encontrado' })

    const providerId = await resolveProviderId(me)
    if (!providerId) return res.json({ panel_name: null, panel_logo_url: null, panel_accent: null, owner: me.role === 'admin' ? 'admin' : null })

    const { data: p } = await supabase.from('users').select(BRAND_COLS).eq('id', providerId).maybeSingle()
    res.json({
      panel_name:     p?.panel_name     || null,
      panel_logo_url: p?.panel_logo_url || null,
      panel_accent:   p?.panel_accent   || null,
      owner: me.role === 'proveedor' ? 'self' : 'provider',
    })
  } catch (err) {
    // Si las columnas aún no existen (SQL no ejecutado) no rompemos el panel
    res.json({ panel_name: null, panel_logo_url: null, panel_accent: null, owner: null })
  }
})

router.patch('/me/branding', authMiddleware, async (req, res) => {
  const { data: me } = await supabase.from('users').select('role').eq('id', req.user.id).single()
  if (me?.role !== 'proveedor') return res.status(403).json({ message: 'Solo los proveedores pueden personalizar su panel' })

  const clean = v => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null)
  const update = {}
  const { panel_name, panel_logo_url, panel_accent } = req.body

  if (panel_name !== undefined) {
    const v = clean(panel_name)
    if (v && v.length > 40) return res.status(400).json({ message: 'El nombre admite máximo 40 caracteres' })
    update.panel_name = v
  }
  if (panel_logo_url !== undefined) {
    const v = clean(panel_logo_url)
    if (v && (!/^https?:\/\/\S+$/i.test(v) || v.length > 500)) return res.status(400).json({ message: 'URL de logo inválida (debe empezar con http:// o https://)' })
    update.panel_logo_url = v
  }
  if (panel_accent !== undefined) {
    const v = clean(panel_accent)
    if (v && !/^#[0-9a-f]{6}$/i.test(v)) return res.status(400).json({ message: 'Color inválido (formato #RRGGBB)' })
    update.panel_accent = v ? v.toLowerCase() : null
  }
  if (!Object.keys(update).length) return res.status(400).json({ message: 'Nada que actualizar' })

  const { data, error } = await supabase.from('users').update(update).eq('id', req.user.id).select(BRAND_COLS).single()
  if (error) return res.status(500).json({ message: error.message })
  res.json({ ...data, owner: 'self' })
})

// ── Solo admin ───────────────────────────────────────────
router.use(authMiddleware, adminOnly)

router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('users')
    .select('id, name, email, role, active, pending, email_limit, provider_id, invite_code, expires_at, phone, created_at, monthly_cost')
    .order('created_at', { ascending: false })
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)  
})

router.patch('/:id/approve', async (req, res) => {
  const { error } = await supabase
    .from('users').update({ pending: false, active: true }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Usuario aprobado' })
})

router.patch('/:id/role', async (req, res) => {
  const { role } = req.body
  if (!['user', 'proveedor', 'distribuidor'].includes(role))
    return res.status(400).json({ message: 'Rol inválido' })
  const { error } = await supabase.from('users').update({ role }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: `Rol actualizado a ${role}` })
})

router.patch('/:id/toggle', async (req, res) => {
  const { data: user } = await supabase.from('users').select('active').eq('id', req.params.id).single()
  if (!user) return res.status(404).json({ message: 'No encontrado' })
  const { error } = await supabase
    .from('users').update({ active: !user.active, pending: false }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ active: !user.active })
})

router.patch('/:id/limit', async (req, res) => {
  const { limit } = req.body
  const { error } = await supabase.from('users').update({ email_limit: limit }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Límite actualizado' })
})

router.patch('/:id/expiry', async (req, res) => {
  const { days } = req.body
  let expires_at = null
  if (days && Number(days) > 0) {
    // Calcular fecha en zona horaria de Perú (UTC-5) para evitar desfase de día
    const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'America/Lima' }))
    now.setHours(0, 0, 0, 0)
    now.setDate(now.getDate() + Number(days))
    expires_at = now.toISOString()
  }
  const { error } = await supabase.from('users').update({ expires_at }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Expiración actualizada', expires_at })
})

router.patch('/:id/cost', async (req, res) => {
  const { cost } = req.body
  const { data, error } = await supabase
    .from('users').update({ monthly_cost: cost }).eq('id', req.params.id).select().single()
  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

// DELETE /api/users/:id — elimina en cascada todo lo relacionado
router.delete('/:id', async (req, res) => {
  const userId = req.params.id
  try {
    // 1. Obtener emails del usuario para limpiar sus vinculations y codes_log
    const { data: userEmails } = await supabase
      .from('emails').select('id').eq('user_id', userId)
    const emailIds = (userEmails || []).map(e => e.id)

    if (emailIds.length > 0) {
      // Borrar vinculations de esos correos
      await supabase.from('vinculations').delete().in('email_id', emailIds)
      // Borrar codes_log de esos correos
      await supabase.from('codes_log').delete().in('email_id', emailIds)
      // Borrar los correos
      await supabase.from('emails').delete().eq('user_id', userId)
    }

    // 2. Obtener invite_codes del usuario para limpiar assignments
    const { data: userInviteCodes } = await supabase
      .from('invite_codes').select('id').eq('created_by', userId)
    const inviteIds = (userInviteCodes || []).map(c => c.id)

    if (inviteIds.length > 0) {
      // Borrar assignments vinculados a esos códigos
      await supabase.from('assignments').delete().in('invite_code_id', inviteIds)
      // Borrar los invite_codes
      await supabase.from('invite_codes').delete().eq('created_by', userId)
    }

    // 3. Borrar assignments donde el usuario es distribuidor
    await supabase.from('assignments').delete().eq('distribuidor_id', userId)

    // 4. Borrar codes_log del usuario
    await supabase.from('codes_log').delete().eq('user_id', userId)

    // 5. Si es distribuidor, borrar su invite_code y assignments asociados
    const { data: userToDelete } = await supabase
      .from('users').select('role, invite_code').eq('id', userId).single()

    if (userToDelete?.role === 'distribuidor' && userToDelete?.invite_code) {
      const { data: ic } = await supabase
        .from('invite_codes').select('id').eq('code', userToDelete.invite_code).single()
      if (ic) {
        await supabase.from('assignments').delete().eq('invite_code_id', ic.id)
        await supabase.from('invite_codes').delete().eq('id', ic.id)
      }
    }

    // 6. Desvincular usuarios que tenían este usuario como proveedor
    await supabase.from('users').update({ provider_id: null }).eq('provider_id', userId)

    // 7. Finalmente borrar el usuario
    const { error } = await supabase.from('users').delete().eq('id', userId)
    if (error) throw error

    res.json({ message: 'Usuario eliminado correctamente' })
  } catch (err) {
    console.error('Error eliminando usuario:', err.message)
    res.status(500).json({ message: err.message })
  }
})

module.exports = router