// StreamPanel v2 · Salud del correo
// Guarda si la última conexión al buzón funcionó. Nunca lanza error:
// si las columnas aún no existen en Supabase, simplemente no hace nada.
const supabase = require('./supabase')

const RECENT_MS = 10 * 60 * 1000   // si ya se marcó OK hace < 10 min, no se vuelve a escribir

// ok: true (conectó) · false (falló) · null (credenciales cambiaron, sin revisar)
async function markHealth(emailId, ok, errorMsg = null) {
  if (!emailId) return
  const update = ok === null
    ? { last_check_at: null, last_check_ok: null, last_error: null }
    : { last_check_at: new Date().toISOString(), last_check_ok: ok, last_error: ok ? null : String(errorMsg || '').slice(0, 240) }
  try {
    const { error } = await supabase.from('emails').update(update).eq('id', emailId)
    if (error && !/column|schema cache/i.test(error.message)) console.warn('markHealth:', error.message)
  } catch { /* ignore */ }
}

// Evita escribir en cada pedido de código si el correo ya estaba sano hace poco
function isRecentlyHealthy(emailRecord) {
  return emailRecord?.last_check_ok === true
    && emailRecord.last_check_at
    && Date.now() - new Date(emailRecord.last_check_at).getTime() < RECENT_MS
}

module.exports = { markHealth, isRecentlyHealthy }