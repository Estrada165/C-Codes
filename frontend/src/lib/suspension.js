// StreamPanel v2 · Si el servidor responde que la cuenta (o el proveedor) está suspendida,
// se cierra la sesión y se vuelve al inicio mostrando el aviso.
const CODES = ['PROVIDER_SUSPENDED', 'ACCOUNT_SUSPENDED', 'DIST_DISABLED']
const KEY   = 'sp_kick'

export function installSuspensionGuard() {
  if (typeof window === 'undefined' || window.__spSuspensionGuard) return
  window.__spSuspensionGuard = true

  const originalFetch = window.fetch.bind(window)
  window.fetch = async (...args) => {
    const res = await originalFetch(...args)
    // Solo con sesión abierta (en el login, la pantalla ya muestra el error)
    if (res.status === 403 && localStorage.getItem('sp_token')) {
      try {
        const data = await res.clone().json()
        if (CODES.includes(data?.code)) {
          sessionStorage.setItem(KEY, JSON.stringify({ code: data.code, message: data.message }))
          ;['sp_token', 'sp_user', 'sp_brand'].forEach(k => localStorage.removeItem(k))
          window.location.replace('/')
        }
      } catch { /* respuesta sin JSON → se ignora */ }
    }
    return res
  }
}

// El Login lee el aviso ({ code, message } o null) y luego lo borra (para que salga una sola vez)
export function readKickNotice() {
  try { return JSON.parse(sessionStorage.getItem(KEY) || 'null') } catch { return null }
}
export function clearKickNotice() {
  try { sessionStorage.removeItem(KEY) } catch { /* ignore */ }
}