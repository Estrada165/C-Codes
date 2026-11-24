// StreamPanel · Integración con StreamVault (pantallas del proveedor y del admin)
//   GET    /api/integration/token               → ¿está conectada mi tienda?
//   POST   /api/integration/token               → genera una clave nueva (revoca la anterior)
//   DELETE /api/integration/token               → desconecta la tienda
//   GET    /api/integration/accesses?source=    → accesos por correo (StreamVault / manual)
//   PATCH  /api/integration/accesses/:id/expiry → fecha del acceso (código + sus correos)
//   PATCH  /api/integration/accesses/:id/types  → tipos de código del acceso
const router   = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const { invalidateUser } = require('../accountStatus')
const { hashToken, newToken, accessLink, SOURCE } = require('../integration')

router.use(authMiddleware)

const isStaff = (u) => u?.role === 'admin' || u?.role === 'proveedor'
const missingTable = (e) => e && /integration_tokens|source|external_ref|meta|schema cache|does not exist/i.test(e.message || '')
const SQL_HINT = 'Falta ejecutar el SQL de integración (backend/sql/2026-11_integracion_streamvault.sql) en Supabase.'

/* ══ Clave de la tienda ════════════════════════════════════ */
router.get('/token', async (req, res) => {
  if (req.user.role !== 'proveedor') return res.status(403).json({ message: 'Solo proveedores' })
  const { data, error } = await supabase.from('integration_tokens')
    .select('id, token_hint, created_at, last_used_at')
    .eq('provider_id', req.user.id).is('revoked_at', null)
    .order('created_at', { ascending: false }).limit(1)
  if (error) return res.status(missingTable(error) ? 503 : 500).json({ message: missingTable(error) ? SQL_HINT : error.message })
  const t = data?.[0]
  res.json(t ? { connected: true, hint: t.token_hint, createdAt: t.created_at, lastUsedAt: t.last_used_at } : { connected: false })
})

router.post('/token', async (req, res) => {
  if (req.user.role !== 'proveedor') return res.status(403).json({ message: 'Solo proveedores' })
  const now = new Date().toISOString()
  const { error: revErr } = await supabase.from('integration_tokens').update({ revoked_at: now })
    .eq('provider_id', req.user.id).is('revoked_at', null)
  if (revErr) return res.status(missingTable(revErr) ? 503 : 500).json({ message: missingTable(revErr) ? SQL_HINT : revErr.message })
  const token = newToken()
  const { error } = await supabase.from('integration_tokens').insert({
    provider_id: req.user.id, client: SOURCE, token_hash: hashToken(token), token_hint: token.slice(-4),
  })
  if (error) return res.status(500).json({ message: error.message })
  // La clave completa solo se muestra esta vez
  res.status(201).json({ token, hint: token.slice(-4), createdAt: now })
})

router.delete('/token', async (req, res) => {
  if (req.user.role !== 'proveedor') return res.status(403).json({ message: 'Solo proveedores' })
  const { error } = await supabase.from('integration_tokens').update({ revoked_at: new Date().toISOString() })
    .eq('provider_id', req.user.id).is('revoked_at', null)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ ok: true })
})

/* ══ Accesos por correo ════════════════════════════════════ */
router.get('/accesses', async (req, res) => {
  if (!isStaff(req.user)) return res.status(403).json({ message: 'Sin permisos' })
  try {
    const source = ['streamvault', 'manual'].includes(req.query.source) ? req.query.source : null
    let q = supabase.from('invite_codes')
      .select('id, code, label, phone, active, expires_at, created_at, source, external_ref, meta, provider_id, provider:users!invite_codes_provider_id_fkey(id, name, panel_name)')
      .order('created_at', { ascending: false })
      .limit(1000)
    if (req.user.role === 'proveedor') q = q.eq('provider_id', req.user.id)
    else if (req.query.providerId) q = q.eq('provider_id', req.query.providerId)
    if (source) q = q.eq('source', source)
    const { data: codes, error } = await q
    if (error) return res.status(missingTable(error) ? 503 : 500).json({ message: missingTable(error) ? SQL_HINT : error.message })
    if (!codes?.length) return res.json([])

    // Asignaciones y usuarios a la vez (antes iban uno tras otro: más lento)
    const ids = codes.map(c => c.id), codeList = codes.map(c => c.code)
    const chunks = (arr) => { const out = []; for (let i = 0; i < arr.length; i += 200) out.push(arr.slice(i, i + 200)); return out }
    const [assignRes, userRes] = await Promise.all([
      Promise.all(chunks(ids).map(part => supabase.from('assignments')
        .select('id, invite_code_id, expires_at, allowed_types, emails(id, email, active, last_check_ok, last_error), platform:platforms(id, name, color)')
        .in('invite_code_id', part))),
      Promise.all(chunks(codeList).map(part => supabase.from('users').select('id, invite_code, created_at').in('invite_code', part))),
    ])
    const assignments = assignRes.flatMap(r => r.data || [])
    const users = userRes.flatMap(r => r.data || [])
    const userByCode = new Map(users.map(u => [u.invite_code, u]))

    // Uso: cuántos códigos pidió y cuándo fue el último
    const usage = new Map()
    const logRes = await Promise.all(chunks(users.map(u => u.id)).map(part => supabase.from('codes_log').select('user_id, created_at')
      .in('user_id', part).order('created_at', { ascending: false }).limit(5000)))
    for (const l of logRes.flatMap(r => r.data || [])) {
      const u = usage.get(l.user_id) || { count: 0, last: null }
      u.count++; if (!u.last) u.last = l.created_at
      usage.set(l.user_id, u)
    }

    res.json(codes.map(c => {
      const u = userByCode.get(c.code)
      const use = u ? usage.get(u.id) : null
      return {
        id: c.id, code: c.code, label: c.label, phone: c.phone, active: c.active,
        expiresAt: c.expires_at, createdAt: c.created_at,
        source: c.source || 'manual', ref: c.external_ref, meta: c.meta || null,
        provider: c.provider ? { id: c.provider.id, name: c.provider.panel_name || c.provider.name } : null,
        link: accessLink(c.code),
        firstLoginAt: u?.created_at || null,
        requests: use?.count || 0, lastRequestAt: use?.last || null,
        assignments: assignments.filter(a => a.invite_code_id === c.id).map(a => ({
          id: a.id, expiresAt: a.expires_at, allowedTypes: a.allowed_types || [],
          email: a.emails ? { id: a.emails.id, email: a.emails.email, active: a.emails.active, ok: a.emails.last_check_ok, error: a.emails.last_error } : null,
          platform: a.platform || null,
        })),
      }
    }))
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

async function ownedInvite(req, res) {
  const { data: ic } = await supabase.from('invite_codes').select('id, code, provider_id, expires_at, source').eq('id', req.params.id).maybeSingle()
  if (!ic) { res.status(404).json({ message: 'Acceso no encontrado' }); return null }
  if (req.user.role !== 'admin' && ic.provider_id !== req.user.id) { res.status(403).json({ message: 'No es tuyo' }); return null }
  return ic
}

// Cambia la fecha del código, de su usuario y de todas sus asignaciones a la vez
router.patch('/accesses/:id/expiry', async (req, res) => {
  if (!isStaff(req.user)) return res.status(403).json({ message: 'Sin permisos' })
  const ic = await ownedInvite(req, res); if (!ic) return
  const { action, days, expiresAt } = req.body || {}
  let next = null
  if (action === 'set' && expiresAt) next = new Date(expiresAt)
  else if (action === 'add' && Number(days) > 0) {
    next = ic.expires_at && new Date(ic.expires_at) > new Date() ? new Date(ic.expires_at) : new Date()
    next.setDate(next.getDate() + Number(days))
  } else if (action !== 'clear') return res.status(400).json({ message: 'Datos inválidos' })
  if (next && isNaN(next)) return res.status(400).json({ message: 'Fecha inválida' })
  const iso = next ? next.toISOString() : null

  const { error } = await supabase.from('invite_codes').update({ expires_at: iso }).eq('id', ic.id)
  if (error) return res.status(500).json({ message: error.message })
  await supabase.from('assignments').update({ expires_at: iso }).eq('invite_code_id', ic.id)
  const { data: u } = await supabase.from('users').select('id').eq('invite_code', ic.code).maybeSingle()
  if (u) { await supabase.from('users').update({ expires_at: iso }).eq('id', u.id); invalidateUser(u.id) }
  res.json({ ok: true, expiresAt: iso })
})

router.patch('/accesses/:id/types', async (req, res) => {
  if (!isStaff(req.user)) return res.status(403).json({ message: 'Sin permisos' })
  const ic = await ownedInvite(req, res); if (!ic) return
  const types = Array.isArray(req.body?.allowedTypes) ? [...new Set(req.body.allowedTypes.map(String))] : []
  if (!types.length) return res.status(400).json({ message: 'Debe haber al menos un tipo' })
  const { error } = await supabase.from('assignments').update({ allowed_types: types }).eq('invite_code_id', ic.id)
  if (error) return res.status(500).json({ message: error.message })
  res.json({ ok: true, allowedTypes: types })
})

module.exports = router
