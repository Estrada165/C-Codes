const router  = require('express').Router()
const bcrypt  = require('bcryptjs')
const jwt     = require('jsonwebtoken')
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { isProviderSuspended, MESSAGES } = require('../accountStatus')
const { rateLimit } = require('../integration')

// ── POST /api/auth/register ──────────────────────────────
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, phone } = req.body
    if (!name || !email || !password)
      return res.status(400).json({ message: 'Todos los campos son requeridos' })

    const { data: exists } = await supabase
      .from('users').select('id').eq('email', email).single()
    if (exists) return res.status(409).json({ message: 'Este correo ya está registrado' })

    const hash = await bcrypt.hash(password, 10)
    const { data: user, error } = await supabase
      .from('users')
      .insert({
        name,
        email,
        password:    hash,
        phone:       phone?.trim() || null,
        role:        'user',
        active:      false,
        pending:     true,
        email_limit: 5,
      })
      .select().single()

    if (error) throw error
    res.status(201).json({ message: 'Cuenta creada. Espera aprobación del administrador.', userId: user.id })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── POST /api/auth/login ─────────────────────────────────
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body
    const { data: user } = await supabase
      .from('users').select('*').eq('email', email).single()

    if (!user)        return res.status(401).json({ message: 'Credenciales incorrectas.' })
    if (user.pending) return res.status(403).json({ message: 'Tu cuenta está pendiente de aprobación.' })
    if (!user.active) return res.status(403).json({ message: 'Tu cuenta está desactivada. Contacta al administrador.' })

    if (user.expires_at && new Date(user.expires_at) < new Date())
      return res.status(403).json({ message: 'Tu acceso ha expirado. Contacta al administrador para renovarlo.' })

    const valid = await bcrypt.compare(password, user.password)
    if (!valid) return res.status(401).json({ message: 'Credenciales incorrectas.' })

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    )

    res.json({
      token,
      user: { id: user.id, name: user.name, email: user.email, role: user.role, emailLimit: user.email_limit }
    })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── POST /api/auth/distribuidor ──────────────────────────
// Límite de intentos: evita que prueben códigos al azar
const codeLimiter = rateLimit({ windowMs: 10 * 60 * 1000, max: 30, message: 'Demasiados intentos con códigos. Espera 10 minutos.' })

router.post('/distribuidor', codeLimiter, async (req, res) => {
  try {
    const { code } = req.body
    if (!code) return res.status(400).json({ message: 'Código requerido' })

    const cleanCode = code.toUpperCase().trim()

    const { data: invite } = await supabase
      .from('invite_codes')
      .select('*, provider:users!invite_codes_provider_id_fkey(id, name)')
      .eq('code', cleanCode)
      .eq('active', true)
      .single()

    if (!invite) return res.status(401).json({ message: 'Código inválido o inactivo. Contacta a tu proveedor.' })

    if (invite.expires_at && new Date(invite.expires_at) < new Date())
      return res.status(403).json({ message: 'Este código ha expirado. Contacta a tu proveedor para renovarlo.' })

    // v2 · Proveedor desactivado o vencido → sus distribuidores no pueden entrar
    if (await isProviderSuspended(invite.provider_id, { noCache: true }).catch(() => false))
      return res.status(403).json({ message: MESSAGES.PROVIDER_SUSPENDED, code: 'PROVIDER_SUSPENDED' })

    let { data: distUser } = await supabase
      .from('users')
      .select('*')
      .eq('invite_code', cleanCode)
      .single()

    if (!distUser) {
      // ── Crear usuario distribuidor ──────────────────────
      // Copiar expires_at del invite_code para que el admin
      // pueda ver la expiración en el panel de usuarios
      const { data: newUser, error } = await supabase
        .from('users')
        .insert({
          name:        invite.label || `Dist. ${cleanCode}`,
          email:       `dist_${cleanCode.toLowerCase().replace(/-/g, '_')}@streampanel.internal`,
          password:    '',
          role:        'distribuidor',
          active:      true,
          pending:     false,
          provider_id: invite.provider_id,
          invite_code: cleanCode,
          email_limit: -1,
          phone:       invite.phone || null,       // teléfono del distribuidor
          expires_at:  invite.expires_at || null,  // <-- clave: expiración del código
        })
        .select().single()

      if (error) throw error
      distUser = newUser
    } else {
      // ── Usuario ya existe: sincronizar expires_at por si cambió ──
      // Esto asegura que si el proveedor cambió la expiración del código,
      // también se actualiza en el usuario
      const needsUpdate =
        distUser.expires_at !== invite.expires_at ||
        distUser.phone      !== invite.phone

      if (needsUpdate) {
        const { data: updated } = await supabase
          .from('users')
          .update({
            expires_at: invite.expires_at || null,
            phone:      invite.phone      || null,
          })
          .eq('id', distUser.id)
          .select().single()
        if (updated) distUser = updated
      }
    }

    if (!distUser.active)
      return res.status(403).json({ message: 'Tu acceso ha sido desactivado. Contacta a tu proveedor.' })

    const token = jwt.sign(
      { id: distUser.id, email: distUser.email, role: 'distribuidor', name: distUser.name, invite_code: cleanCode },
      process.env.JWT_SECRET,
      { expiresIn: '30d' }
    )

    res.json({
      token,
      user: {
        id:           distUser.id,
        name:         distUser.name,
        email:        distUser.email,
        role:         'distribuidor',
        invite_code:  cleanCode,
        providerName: invite.provider?.name,
      }
    })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

// ── GET /api/auth/me ─────────────────────────────────────
router.get('/me', authMiddleware, async (req, res) => {
  const { data: user } = await supabase
    .from('users')
    .select('id, name, email, role, email_limit, active, invite_code, phone, expires_at')
    .eq('id', req.user.id)
    .single()
  if (!user) return res.status(404).json({ message: 'Usuario no encontrado' })
  res.json({
    id:          user.id,
    name:        user.name,
    email:       user.email,
    role:        user.role,
    emailLimit:  user.email_limit,
    invite_code: user.invite_code || null,
    phone:       user.phone || null,
    expires_at:  user.expires_at || null,
  })
})

module.exports = router