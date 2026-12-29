const router   = require('express').Router()
const supabase  = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { buildActivity } = require('./assignments')

// Sin la columna html (el correo completo pesa ~25 KB por fila y aquí no se muestra)
const LOG_COLS = 'id, user_id, email_id, platform_id, code, type, subject, created_at, main_link, from_addr, platforms(name, color), emails(email)'

router.use(authMiddleware)

// ── GET /api/dashboard ───────────────────────────────────
router.get('/', async (req, res) => {
  try {
    const { role, id: userId } = req.user

    // ════════════════════════════════════════════════════
    // ADMIN
    // ════════════════════════════════════════════════════
    if (role === 'admin') {
      const now      = new Date()
      const in7days  = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString()
      const todayStart = new Date(new Date().setHours(0,0,0,0)).toISOString()

      const [
        { count: totalEmails },
        { count: activeEmails },
        { count: totalUsers  },
        { count: pendingUsers },
        { count: codesToday  },
        { data:  recentCodes },
        { data:  expiringUsers },    // proveedores/users con expires_at próximo
        { data:  expiringCodes },    // códigos de distribuidores próximos a vencer
      ] = await Promise.all([
        supabase.from('emails').select('*', { count: 'exact', head: true }),
        supabase.from('emails').select('*', { count: 'exact', head: true }).eq('active', true),
        supabase.from('users').select('*', { count: 'exact', head: true }).neq('role', 'admin'),
        supabase.from('users').select('*', { count: 'exact', head: true }).eq('pending', true),
        supabase.from('codes_log').select('id', { count: 'exact', head: true })
          .gte('created_at', todayStart),
        supabase.from('codes_log')
          .select(LOG_COLS)
          .order('created_at', { ascending: false })
          .limit(6),
        // Usuarios (no distribuidores) con expires_at en los próximos 7 días
        supabase.from('users')
          .select('id, name, email, role, phone, expires_at')
          .neq('role', 'admin')
          .neq('role', 'distribuidor')
          .lte('expires_at', in7days)
          .gte('expires_at', now.toISOString())
          .order('expires_at', { ascending: true })
          .limit(10),
        // Códigos de distribuidores (invite_codes) con expires_at en los próximos 7 días
        supabase.from('invite_codes')
          .select('id, code, label, phone, expires_at, active, provider:users!invite_codes_provider_id_fkey(id, name)')
          .eq('active', true)
          .lte('expires_at', in7days)
          .gte('expires_at', now.toISOString())
          .order('expires_at', { ascending: true })
          .limit(10),
      ])

      return res.json({
        role: 'admin',
        stats: {
          totalEmails:   totalEmails  || 0,
          activeEmails:  activeEmails || 0,
          totalUsers:    totalUsers   || 0,
          pendingUsers:  pendingUsers || 0,
          codesToday:    codesToday   || 0,
        },
        recentCodes:    recentCodes    || [],
        expiringUsers:  expiringUsers  || [],   // proveedores/users
        expiringCodes:  expiringCodes  || [],   // códigos distribuidor
      })
    }

    // ════════════════════════════════════════════════════
    // PROVEEDOR
    // ════════════════════════════════════════════════════
    if (role === 'proveedor') {
      const todayStart = new Date(new Date().setHours(0,0,0,0)).toISOString()

      const [
        { count: myEmails },
        { count: myCodeToday },
        { data:  myVinculations },
        { data:  myRecentCodes  },
        { data:  myInviteCodes  },
        { count: myAssignments  },
        activity,
      ] = await Promise.all([
        supabase.from('emails').select('id', { count: 'exact', head: true }).eq('user_id', userId),
        supabase.from('codes_log').select('id', { count: 'exact', head: true })
          .eq('user_id', userId)
          .gte('created_at', todayStart),
        supabase.from('vinculations')
          .select('platform_id, emails!inner(user_id)')
          .eq('emails.user_id', userId),
        supabase.from('codes_log')
          .select(LOG_COLS)
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(6),
        // Todo lo del dashboard en un solo pedido (antes eran 4)
        supabase.from('invite_codes').select('id, code, label, phone, expires_at, active').eq('provider_id', userId),
        supabase.from('assignments').select('id', { count: 'exact', head: true }).eq('provider_id', userId),
        buildActivity(req.user).catch(() => null),
      ])

      const uniquePlatforms = new Set((myVinculations || []).map(v => v.platform_id)).size

      return res.json({
        role: 'proveedor',
        prov: { codes: myInviteCodes || [], assignmentsCount: myAssignments || 0, activity },
        stats: {
          myEmails:    myEmails    || 0,
          myCodeToday: myCodeToday || 0,
          myPlatforms: uniquePlatforms,
        },
        recentCodes: myRecentCodes || [],
      })
    }

    // ════════════════════════════════════════════════════
    // USER normal / distribuidor
    // ════════════════════════════════════════════════════
    const todayStart = new Date(new Date().setHours(0,0,0,0)).toISOString()

    const [
      { count: myEmails },
      { count: myCodeToday },
      { data:  myVinculations },
      { data:  myRecentCodes  },
    ] = await Promise.all([
      supabase.from('emails').select('*', { count: 'exact', head: true }).eq('user_id', userId),
      supabase.from('codes_log').select('id', { count: 'exact', head: true })
        .eq('user_id', userId)
        .gte('created_at', todayStart),
      supabase.from('vinculations')
        .select('platform_id, emails!inner(user_id)')
        .eq('emails.user_id', userId),
      supabase.from('codes_log')
        .select(LOG_COLS)
        .eq('user_id', userId)
        .order('created_at', { ascending: false })
        .limit(6),
    ])

    const uniquePlatforms = new Set((myVinculations || []).map(v => v.platform_id)).size

    return res.json({
      role: 'user',
      stats: {
        myEmails:    myEmails    || 0,
        myCodeToday: myCodeToday || 0,
        myPlatforms: uniquePlatforms,
      },
      recentCodes: myRecentCodes || [],
    })

  } catch (err) {
    console.error('Dashboard error:', err.message)
    res.status(500).json({ message: err.message })
  }
})

module.exports = router