// StreamPanel v2 · Estado de la cuenta en cada petición
// Si el proveedor está desactivado o vencido, él y sus distribuidores quedan fuera
// (aunque ya tengan la sesión abierta). Al reactivarlo vuelven a entrar al instante.
// No borra ni modifica nada: solo bloquea mientras dure la suspensión.
const supabase = require('./supabase')

const TTL_MS = 30 * 1000   // se reconsulta como mucho cada 30 s por usuario

const MESSAGES = {
  PROVIDER_SUSPENDED: 'El acceso de tu proveedor está suspendido. Contáctalo para más información.',
  ACCOUNT_SUSPENDED:  'Tu cuenta está suspendida. Contacta al administrador para reactivarla.',
  DIST_DISABLED:      'Tu acceso ha sido desactivado. Contacta a tu proveedor.',
}

const userCache   = new Map()   // userId     → { at, row }
const inviteCache = new Map()   // inviteCode → { at, providerId }

const fresh = (entry) => entry && Date.now() - entry.at < TTL_MS

async function getUser(id, { noCache = false } = {}) {
  if (!id) return null
  const hit = userCache.get(id)
  if (!noCache && fresh(hit)) return hit.row
  const { data, error } = await supabase
    .from('users').select('id, role, active, pending, expires_at, provider_id').eq('id', id).maybeSingle()
  if (error) throw error
  userCache.set(id, { at: Date.now(), row: data || null })
  return data || null
}

async function providerIdForInvite(code) {
  if (!code) return null
  const hit = inviteCache.get(code)
  if (fresh(hit)) return hit.providerId
  const { data, error } = await supabase
    .from('invite_codes').select('provider_id').eq('code', code).maybeSingle()
  if (error) throw error
  const providerId = data?.provider_id || null
  inviteCache.set(code, { at: Date.now(), providerId })
  return providerId
}

// ¿Está suspendida esta cuenta? (inactiva, pendiente o vencida)
function isSuspended(row) {
  if (!row) return false   // si no existe no bloqueamos aquí (lo manejan las otras rutas)
  if (row.active === false || row.pending === true) return true
  return !!(row.expires_at && new Date(row.expires_at) < new Date())
}

// ¿El proveedor dueño de este código/usuario está suspendido?
async function isProviderSuspended(providerId, opts) {
  if (!providerId) return false
  return isSuspended(await getUser(providerId, opts))
}

// Devuelve null si puede seguir, o { status, code, message } si no.
// tokenUser = lo que viene en el JWT ({ id, role, invite_code })
async function checkAccess(tokenUser) {
  try {
    if (!tokenUser || tokenUser.role === 'admin') return null

    if (tokenUser.role === 'proveedor') {
      return isSuspended(await getUser(tokenUser.id)) ? deny('ACCOUNT_SUSPENDED') : null
    }

    if (tokenUser.role === 'distribuidor') {
      const me = await getUser(tokenUser.id)
      if (me && me.active === false) return deny('DIST_DISABLED')
      // El vencimiento propio del distribuidor lo siguen manejando sus pantallas (aviso de vencido)
      const providerId = me?.provider_id || await providerIdForInvite(tokenUser.invite_code)
      return (await isProviderSuspended(providerId)) ? deny('PROVIDER_SUSPENDED') : null
    }
    return null
  } catch (err) {
    // Si Supabase falla un momento, NO sacamos a todos: se deja pasar
    console.warn('checkAccess:', err.message)
    return null
  }
}

function deny(code) {
  return { status: 403, code, message: MESSAGES[code] }
}

// Llamar cuando el admin cambia el estado/fecha de alguien → efecto inmediato
function invalidateUser(id) { if (id) userCache.delete(id) }

module.exports = { checkAccess, isProviderSuspended, invalidateUser, MESSAGES }