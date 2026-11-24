// StreamPanel · API para StreamVault (la tienda del proveedor)
// Se autentica con la clave «spk_…» que el proveedor genera en Configuración.
// Todo queda limitado a los correos de ESE proveedor, aunque la tienda pida otra cosa.
//
//   GET    /api/integration/v1/me              → a qué panel pertenece la clave
//   GET    /api/integration/v1/platforms       → plataformas y sus tipos de código
//   POST   /api/integration/v1/check           → ¿estos correos están en tu bot?
//   PUT    /api/integration/v1/access/:ref     → crea o actualiza el acceso de un pedido
//   DELETE /api/integration/v1/access/:ref     → desactiva el acceso de un pedido
const router   = require('express').Router()
const supabase = require('../supabase')
const { invalidateUser } = require('../accountStatus')
const {
  SOURCE, TYPE_LABELS, SENSITIVE_TYPES, typeIdsFor,
  newAccessCode, accessLink, integrationAuth, rateLimit, findProviderEmail,
} = require('../integration')

router.use(integrationAuth)
router.use(rateLimit({ windowMs: 60_000, max: 300, key: (req) => req.integration.tokenId, message: 'Demasiadas peticiones de la tienda. Intenta en un minuto.' }))

const REF_RE = /^[A-Za-z0-9-]{8,64}$/
const isExpired = (d) => d && new Date(d) < new Date()
const clip = (v, n) => (v == null ? null : String(v).trim().slice(0, n) || null)

function vinState(email, platformId) {
  const v = (email?.vinculations || []).find(x => x.platform_id === platformId)
  if (!v) return { linked: false }
  return { linked: true, active: v.active !== false, expired: !!isExpired(v.expires_at), expiresAt: v.expires_at || null }
}

/* ── GET /me ────────────────────────────────────────────── */
router.get('/me', (req, res) => {
  const p = req.integration.provider
  res.json({ provider: { id: p.id, name: p.panel_name || p.name }, linkBase: accessLink('X').replace(/X$/, '') })
})

/* ── GET /platforms ─────────────────────────────────────── */
router.get('/platforms', async (req, res) => {
  const { data, error } = await supabase.from('platforms').select('id, name, color, active').order('name')
  if (error) return res.status(500).json({ message: error.message })
  res.json((data || []).filter(p => p.active !== false).map(p => ({
    id: p.id, name: p.name, color: p.color || null,
    types: typeIdsFor(p.name).map(id => ({ id, label: TYPE_LABELS[id], sensitive: SENSITIVE_TYPES.includes(id) })),
  })))
})

/* ── POST /check ────────────────────────────────────────── */
// body: { emails: ['a@b.com', …], platformId? }
router.post('/check', async (req, res) => {
  try {
    const emails = Array.isArray(req.body?.emails) ? req.body.emails.slice(0, 500) : []
    const platformId = req.body?.platformId || null
    const { data: own } = await supabase
      .from('emails')
      .select('id, email, active, last_check_ok, vinculations(id, platform_id, active, expires_at)')
      .eq('user_id', req.integration.providerId)
    const byEmail = new Map((own || []).map(e => [String(e.email || '').trim().toLowerCase(), e]))

    const results = emails.map(raw => {
      const key = String(raw || '').trim().toLowerCase()
      const e = byEmail.get(key)
      if (!e) return { email: raw, found: false }
      const out = { email: raw, found: true, emailActive: e.active !== false, health: e.last_check_ok ?? null }
      if (platformId) Object.assign(out, { platform: vinState(e, platformId) })
      return out
    })
    res.json({ results })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

/* ── PUT /access/:ref ───────────────────────────────────── */
// body: { email, platformId, expiresAt, allowedTypes, label, phone, meta }
router.put('/access/:ref', async (req, res) => {
  try {
    const ref = String(req.params.ref || '')
    if (!REF_RE.test(ref)) return res.status(400).json({ message: 'Referencia inválida', code: 'BAD_REF' })
    const providerId = req.integration.providerId
    const b = req.body || {}

    // 1 · El correo tiene que ser de este proveedor
    const email = await findProviderEmail(providerId, b.email)
    if (!email) return res.status(404).json({ message: 'Ese correo no está registrado en tu StreamPanel', code: 'EMAIL_NOT_FOUND' })
    if (email.active === false) return res.status(409).json({ message: 'Ese correo está desactivado en StreamPanel', code: 'EMAIL_DISABLED' })

    // 2 · La plataforma existe y está vinculada a ese correo
    const { data: platform } = await supabase.from('platforms').select('id, name').eq('id', b.platformId || '').maybeSingle()
    if (!platform) return res.status(404).json({ message: 'La plataforma no existe en StreamPanel', code: 'PLATFORM_NOT_FOUND' })
    const vin = vinState(email, platform.id)
    if (!vin.linked)  return res.status(409).json({ message: `${platform.name} no está vinculada a ese correo en StreamPanel`, code: 'PLATFORM_NOT_LINKED' })
    if (!vin.active)  return res.status(409).json({ message: `${platform.name} está suspendida en ese correo`, code: 'PLATFORM_SUSPENDED' })
    if (vin.expired)  return res.status(409).json({ message: `La vinculación de ${platform.name} con ese correo venció`, code: 'PLATFORM_EXPIRED' })

    // 3 · Tipos: solo los que existen para esa plataforma (nunca lista vacía)
    const valid = typeIdsFor(platform.name)
    let types = Array.isArray(b.allowedTypes) ? [...new Set(b.allowedTypes.filter(t => valid.includes(t)))] : []
    if (!types.length) types = valid.filter(t => !SENSITIVE_TYPES.includes(t))

    const expiresAt = b.expiresAt ? new Date(b.expiresAt) : null
    if (expiresAt && isNaN(expiresAt)) return res.status(400).json({ message: 'Fecha inválida', code: 'BAD_DATE' })
    const expiresIso = expiresAt ? expiresAt.toISOString() : null
    const label = clip(b.label, 60) || 'Cliente StreamVault'
    const phone = clip(b.phone, 30)
    const meta  = b.meta && typeof b.meta === 'object' ? {
      orderCode:   clip(b.meta.orderCode, 40),
      productName: clip(b.meta.productName, 120),
      store:       clip(b.meta.store, 80),          // quién compró en la tienda (distribuidor)
      storePhone:  clip(b.meta.storePhone, 30),
      clientName:  clip(b.meta.clientName, 60),
      deliveryType: clip(b.meta.deliveryType, 30),
      days:        Number(b.meta.days) > 0 ? Math.min(3650, Math.round(Number(b.meta.days))) : null,
      email:       email.email,
      platform:    platform.name,
    } : { email: email.email, platform: platform.name }

    // 4 · Crear o actualizar el código de acceso del pedido
    let { data: invite } = await supabase
      .from('invite_codes').select('id, code, provider_id')
      .eq('source', SOURCE).eq('external_ref', ref).maybeSingle()
    if (invite && invite.provider_id !== providerId)
      return res.status(409).json({ message: 'Ese pedido pertenece a otro proveedor', code: 'REF_TAKEN' })

    if (invite) {
      // Si la tienda no manda algún dato del pedido, se conserva el que ya estaba
      const { data: prev } = await supabase.from('invite_codes').select('meta').eq('id', invite.id).maybeSingle()
      const old = prev?.meta || {}
      for (const k of Object.keys(meta)) if (meta[k] == null && old[k] != null) meta[k] = old[k]
      for (const k of Object.keys(old)) if (!(k in meta)) meta[k] = old[k]
    }
    const fields = { label, phone, expires_at: expiresIso, active: true, meta }
    if (!invite) {
      for (let i = 0; i < 5 && !invite; i++) {
        const { data, error } = await supabase.from('invite_codes')
          .insert({ ...fields, code: newAccessCode(), provider_id: providerId, source: SOURCE, external_ref: ref })
          .select('id, code, provider_id').single()
        if (!error) { invite = data; break }
        if (error.code !== '23505') throw error
        // Choque: o el código aleatorio ya existía, o el mismo pedido llegó dos veces a la vez
        const { data: again } = await supabase.from('invite_codes').select('id, code, provider_id')
          .eq('source', SOURCE).eq('external_ref', ref).maybeSingle()
        if (again) invite = again
      }
      if (!invite) throw new Error('No se pudo generar el código de acceso')
    }
    const { error: upErr } = await supabase.from('invite_codes').update(fields).eq('id', invite.id)
    if (upErr) throw upErr

    // 5 · Si el comprador ya entró alguna vez, su usuario se mantiene al día
    const { data: distUser } = await supabase.from('users').select('id').eq('invite_code', invite.code).maybeSingle()
    if (distUser) {
      await supabase.from('users').update({ name: label, phone, expires_at: expiresIso, active: true }).eq('id', distUser.id)
      invalidateUser(distUser.id)
    }

    // 6 · Una sola asignación: este correo + esta plataforma (si cambió el correo, se reemplaza)
    const { data: current } = await supabase.from('assignments').select('id, email_id, platform_id').eq('invite_code_id', invite.id)
    const stale = (current || []).filter(a => a.email_id !== email.id || a.platform_id !== platform.id).map(a => a.id)
    if (stale.length) await supabase.from('assignments').delete().in('id', stale)
    const { error: asErr } = await supabase.from('assignments').upsert({
      email_id: email.id, invite_code_id: invite.id, platform_id: platform.id,
      provider_id: providerId, expires_at: expiresIso, allowed_types: types,
    }, { onConflict: 'email_id,invite_code_id,platform_id' })
    if (asErr) throw asErr

    res.json({
      ok: true, code: invite.code, link: accessLink(invite.code), active: true,
      expiresAt: expiresIso, email: email.email, platform: platform.name, allowedTypes: types,
    })
  } catch (err) {
    console.error('integration PUT access:', err.message)
    res.status(500).json({ message: err.message })
  }
})

/* ── DELETE /access/:ref ────────────────────────────────── */
// No borra: desactiva (así queda el historial). Un PUT posterior lo reactiva.
router.delete('/access/:ref', async (req, res) => {
  try {
    const ref = String(req.params.ref || '')
    if (!REF_RE.test(ref)) return res.status(400).json({ message: 'Referencia inválida', code: 'BAD_REF' })
    const { data: invite } = await supabase.from('invite_codes').select('id, code, provider_id')
      .eq('source', SOURCE).eq('external_ref', ref).maybeSingle()
    if (!invite) return res.json({ ok: true, missing: true })
    if (invite.provider_id !== req.integration.providerId)
      return res.status(409).json({ message: 'Ese pedido pertenece a otro proveedor', code: 'REF_TAKEN' })

    await supabase.from('invite_codes').update({ active: false }).eq('id', invite.id)
    const { data: distUser } = await supabase.from('users').select('id').eq('invite_code', invite.code).maybeSingle()
    if (distUser) {
      await supabase.from('users').update({ active: false }).eq('id', distUser.id)
      invalidateUser(distUser.id)
    }
    res.json({ ok: true, code: invite.code })
  } catch (err) {
    res.status(500).json({ message: err.message })
  }
})

module.exports = router
