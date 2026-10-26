const router  = require('express').Router()
const bcrypt  = require('bcryptjs')
const supabase = require('../supabase')
const { authMiddleware, adminOnly } = require('../authMiddleware')
const { invalidateUser } = require('../accountStatus')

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
      .from('invite_codes').select('provider_id').eq('code', me.invite_code).maybeSingle()
    return ic?.provider_id || null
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

// v2 · Cualquier cambio del admin sobre un usuario (activar, vencer, rol…) se aplica al instante
// en el bloqueo de proveedores/distribuidores (sin esperar los 30 s de caché)
router.param('id', (req, res, next, id) => {
  res.on('finish', () => invalidateUser(id))   // después de guardar el cambio
  next()
})

router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('users')
    .select('id, name, email, role, active, pending, email_limit, provider_id, invite_code, expires_at, phone, created_at, monthly_cost, panel_name')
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

// PATCH /api/users/:id/expiry
//   v2: { action: 'add' | 'subtract' | 'set' | 'clear', days?, expiresAt? }
//     add      → suma días a la fecha actual si aún no venció (si venció, desde hoy)
//     subtract → resta días a la fecha actual
//     set      → fecha exacta (aaaa-mm-dd)
//     clear    → sin expiración
//   v1 (compatibilidad): { days } → hoy + días · days = 0 → sin expiración
// Perú es UTC-5 todo el año (sin horario de verano).
// Antes se usaba toLocaleString + setHours, que depende de la zona del SERVIDOR:
// en tu PC (Lima) daba bien, pero en Railway (UTC) guardaba 00:00 UTC = 19:00
// del día ANTERIOR en Lima → al sumar 30 días se veían 29, y no cuadraba con «Fecha exacta».
// Ahora siempre devuelve las 00:00 de Lima (05:00 UTC), igual que la acción 'set'.
const LIMA_OFFSET_MS = 5 * 60 * 60 * 1000
function limaMidnightPlus(base, days) {
  const lima = new Date(new Date(base).getTime() - LIMA_OFFSET_MS)   // fecha "de calendario" en Lima
  return new Date(Date.UTC(lima.getUTCFullYear(), lima.getUTCMonth(), lima.getUTCDate() + days, 5, 0, 0))
}
router.patch('/:id/expiry', async (req, res) => {
  const { action, days, expiresAt } = req.body
  const n = parseInt(days, 10)
  let expires_at = null

  if (!action) {
    if (n > 0) expires_at = limaMidnightPlus(Date.now(), n).toISOString()
  } else {
    const { data: u } = await supabase.from('users').select('expires_at').eq('id', req.params.id).single()
    if (!u) return res.status(404).json({ message: 'Usuario no encontrado' })
    const current = u.expires_at ? new Date(u.expires_at) : null
    const now = new Date()

    if (action === 'clear') {
      expires_at = null
    } else if (action === 'set') {
      if (!expiresAt || isNaN(new Date(`${expiresAt}T00:00:00`))) return res.status(400).json({ message: 'Fecha inválida' })
      expires_at = new Date(`${expiresAt}T05:00:00.000Z`).toISOString()   // 00:00 de Lima
    } else if (action === 'add') {
      if (!(n > 0)) return res.status(400).json({ message: 'Días inválidos' })
      const base = current && current > now ? current : now
      expires_at = limaMidnightPlus(base, n).toISOString()
    } else if (action === 'subtract') {
      if (!(n > 0)) return res.status(400).json({ message: 'Días inválidos' })
      if (!current) return res.status(400).json({ message: 'El usuario no tiene fecha de expiración para restar' })
      expires_at = limaMidnightPlus(current, -n).toISOString()
    } else {
      return res.status(400).json({ message: 'Acción inválida' })
    }
  }

  const { error } = await supabase.from('users').update({ expires_at }).eq('id', req.params.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Expiración actualizada', expires_at })
})

// PATCH /api/users/:id/phone — el admin corrige el WhatsApp de cualquier usuario
router.patch('/:id/phone', async (req, res) => {
  const phone = typeof req.body.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null
  if (phone && phone.replace(/\D/g, '').length < 7) return res.status(400).json({ message: 'Número inválido' })
  const { data: u, error } = await supabase.from('users').update({ phone }).eq('id', req.params.id).select('role, invite_code').single()
  if (error) return res.status(500).json({ message: error.message })
  // Si es distribuidor, mantener sincronizado el número de su código
  if (u?.role === 'distribuidor' && u.invite_code) {
    await supabase.from('invite_codes').update({ phone }).eq('code', u.invite_code)
  }
  res.json({ message: 'Número actualizado', phone })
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
      .from('invite_codes').select('id').eq('provider_id', userId)
    const inviteIds = (userInviteCodes || []).map(c => c.id)

    if (inviteIds.length > 0) {
      // Borrar assignments vinculados a esos códigos
      await supabase.from('assignments').delete().in('invite_code_id', inviteIds)
      // Borrar los invite_codes
      await supabase.from('invite_codes').delete().eq('provider_id', userId)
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