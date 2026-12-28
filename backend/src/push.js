// StreamPanel v3 · Notificaciones push (Web Push / VAPID)
//
// Variables de entorno (Railway):
//   VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY  → genéralas una vez con: npx web-push generate-vapid-keys
//   VAPID_SUBJECT                        → mailto:tu-correo@ejemplo.com
// Sin esas variables todo sigue funcionando; simplemente no se envían notificaciones.
//
// Avisos automáticos (una revisión cada 30 min, solo entre 9:00 y 21:00 de Lima):
//   · Proveedor:    su acceso al panel vence en 7, 3, 1 o 0 días.
//   · Distribuidor: su acceso vence en 3, 1 o 0 días, y cada plataforma asignada en 3, 1 o 0 días.
//   · Proveedor:    el acceso de uno de SUS distribuidores vence en 3, 1 o 0 días.
//   · Admin:        un proveedor vence en 7, 3, 1 o 0 días.
// Cada aviso se envía una sola vez (tabla push_log).
const webpush  = require('web-push')
const supabase = require('./supabase')

const PUBLIC  = process.env.VAPID_PUBLIC_KEY  || ''
const PRIVATE = process.env.VAPID_PRIVATE_KEY || ''
const SUBJECT = process.env.VAPID_SUBJECT     || 'mailto:soporte@streampanel.app'
const enabled = !!(PUBLIC && PRIVATE)
if (enabled) webpush.setVapidDetails(SUBJECT, PUBLIC, PRIVATE)

const DAY = 86400000
const daysLeft = (iso) => (iso ? Math.ceil((new Date(iso) - Date.now()) / DAY) : null)
const whenText = (d) => (d <= 0 ? 'hoy' : d === 1 ? 'mañana' : `en ${d} días`)
const limaHour = () => (new Date().getUTCHours() + 24 - 5) % 24

/* ── Envío ──────────────────────────────────────────────── */
async function sendToUser(userId, payload) {
  if (!enabled || !userId) return 0
  const { data: subs } = await supabase.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', userId)
  let sent = 0
  for (const s of subs || []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 60 * 60 * 12 })
      sent++
      supabase.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).eq('id', s.id).then(() => {}, () => {})
    } catch (err) {
      // 404/410 = el navegador anuló la suscripción → se borra
      if (err.statusCode === 404 || err.statusCode === 410) await supabase.from('push_subscriptions').delete().eq('id', s.id)
      else console.warn('push:', err.statusCode || '', err.message)
    }
  }
  return sent
}

// Envía solo si ese aviso no se mandó antes (clave única en push_log)
async function sendOnce(userId, kind, ref, payload) {
  const { error } = await supabase.from('push_log').insert({ user_id: userId, kind, ref })
  if (error) return false                      // ya enviado (o tabla sin crear)
  const n = await sendToUser(userId, payload)
  if (!n) await supabase.from('push_log').delete().match({ user_id: userId, kind, ref })   // sin dispositivos: reintentar luego
  return n > 0
}

/* ── Revisión de vencimientos ───────────────────────────── */
async function checkReminders() {
  if (!enabled) return
  const h = limaHour()
  if (h < 9 || h >= 21) return   // nada de avisos de madrugada

  // Solo usuarios con al menos un dispositivo suscrito
  const { data: subs } = await supabase.from('push_subscriptions').select('user_id')
  const ids = [...new Set((subs || []).map(s => s.user_id))]
  if (!ids.length) return

  const { data: users } = await supabase.from('users')
    .select('id, name, role, active, expires_at, invite_code').in('id', ids)

  for (const u of users || []) {
    if (u.active === false) continue

    // Admin → proveedores por vencer
    if (u.role === 'admin') {
      const { data: provs } = await supabase.from('users')
        .select('id, name, panel_name, expires_at, active').eq('role', 'proveedor').not('expires_at', 'is', null)
      for (const p of provs || []) {
        if (p.active === false) continue
        const pd = daysLeft(p.expires_at)
        if (pd === null || pd < 0 || ![7, 3, 1, 0].includes(pd)) continue
        const name = p.panel_name ? `${p.name} (${p.panel_name})` : p.name
        await sendOnce(u.id, 'admin-prov', `${p.id}:${p.expires_at}:${pd}`, {
          title: `Proveedor por vencer: ${p.name}`,
          body: `El acceso de ${name} vence ${whenText(pd)}. Recuérdale renovar.`,
          url: '/app/users', tag: `sp-prov-${p.id}`,
        })
      }
      continue
    }

    // Proveedor → distribuidores suyos por vencer
    if (u.role === 'proveedor') {
      const { data: codes } = await supabase.from('invite_codes')
        .select('id, code, label, expires_at, active').eq('provider_id', u.id).not('expires_at', 'is', null)
      for (const c of codes || []) {
        if (c.active === false) continue
        const cd = daysLeft(c.expires_at)
        if (cd === null || cd < 0 || ![3, 1, 0].includes(cd)) continue
        const who = c.label ? `${c.label} (${c.code})` : c.code
        await sendOnce(u.id, 'prov-dist', `${c.id}:${c.expires_at}:${cd}`, {
          title: `Distribuidor por vencer: ${c.label || c.code}`,
          body: `El acceso de ${who} vence ${whenText(cd)}. Puedes renovarlo desde Códigos de acceso.`,
          url: '/app/invite-codes', tag: `sp-dist-${c.id}`,
        })
      }
    }

    // Acceso al panel
    const d = daysLeft(u.expires_at)
    const steps = u.role === 'proveedor' ? [7, 3, 1, 0] : u.role === 'distribuidor' ? [3, 1, 0] : []
    if (d !== null && d >= 0 && steps.includes(d)) {
      const ref = `${u.expires_at}:${d}`
      await sendOnce(u.id, 'access', ref, {
        title: d <= 1 ? '⏳ Tu acceso vence ' + whenText(d) : 'Tu acceso vence pronto',
        body: u.role === 'proveedor'
          ? `Tu acceso al panel vence ${whenText(d)}. Renuévalo para que tus distribuidores sigan sin interrupciones.`
          : `Tu acceso vence ${whenText(d)}. Escríbele a tu proveedor para renovarlo.`,
        url: '/app',
        tag: 'sp-access',
      })
    }

    // Plataformas asignadas al distribuidor
    if (u.role === 'distribuidor' && u.invite_code) {
      const { data: ic } = await supabase.from('invite_codes').select('id').eq('code', u.invite_code).maybeSingle()
      if (!ic) continue
      const { data: asg } = await supabase.from('assignments')
        .select('id, expires_at, platform:platforms(name), emails(email)').eq('invite_code_id', ic.id).not('expires_at', 'is', null)
      for (const a of asg || []) {
        const pd = daysLeft(a.expires_at)
        if (pd === null || pd < 0 || ![3, 1, 0].includes(pd)) continue
        await sendOnce(u.id, 'platform', `${a.id}:${a.expires_at}:${pd}`, {
          title: `${a.platform?.name || 'Una plataforma'} vence ${whenText(pd)}`,
          body: `Tu acceso a ${a.platform?.name || 'la plataforma'}${a.emails?.email ? ` (${a.emails.email})` : ''} vence ${whenText(pd)}. Pide la renovación a tu proveedor.`,
          url: '/app/my-emails',
          tag: `sp-plat-${a.id}`,
        })
      }
    }
  }
}

function startReminders() {
  if (!enabled) { console.log('ℹ️  Notificaciones push desactivadas (faltan VAPID_PUBLIC_KEY / VAPID_PRIVATE_KEY)'); return }
  const run = () => checkReminders().catch(err => console.warn('recordatorios:', err.message))
  setTimeout(run, 20 * 1000)
  setInterval(run, 30 * 60 * 1000).unref()
  console.log('🔔 Recordatorios push activos')
}

module.exports = { enabled, PUBLIC, sendToUser, startReminders, checkReminders }
