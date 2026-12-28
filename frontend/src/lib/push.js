// StreamPanel v3 · Notificaciones en este dispositivo
const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` })

export const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
export const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const supported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window

const b64ToBytes = (b64) => {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, c => c.charCodeAt(0))
}

async function registration() {
  if (!('serviceWorker' in navigator)) return null
  return (await navigator.serviceWorker.getRegistration()) || navigator.serviceWorker.register('/sw.js')
}

// unsupported · needs-install (iPhone sin instalar) · denied · on · off
export async function getPushStatus() {
  if (isIOS() && !isStandalone()) return 'needs-install'
  if (!supported()) return 'unsupported'
  if (Notification.permission === 'denied') return 'denied'
  try {
    const reg = await registration()
    const sub = await reg?.pushManager.getSubscription()
    return sub && Notification.permission === 'granted' ? 'on' : 'off'
  } catch { return 'off' }
}

export async function enablePush() {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error(perm === 'denied' ? 'denied' : 'dismissed')
  const kRes = await fetch(`${API}/push/key`, { headers: headers() })
  const k = await kRes.json().catch(() => ({}))
  if (!k.enabled || !k.key) throw new Error('server-off')
  const reg = await registration()
  await navigator.serviceWorker.ready
  let sub = await reg.pushManager.getSubscription()
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(k.key) })
  const res = await fetch(`${API}/push/subscribe`, { method: 'POST', headers: headers(), body: JSON.stringify({ subscription: sub.toJSON() }) })
  if (!res.ok) throw new Error((await res.json().catch(() => ({}))).message || 'No se pudo activar')
}

export async function disablePush() {
  const reg = await registration()
  const sub = await reg?.pushManager.getSubscription()
  if (!sub) return
  await fetch(`${API}/push/subscribe`, { method: 'DELETE', headers: headers(), body: JSON.stringify({ endpoint: sub.endpoint }) }).catch(() => {})
  await sub.unsubscribe().catch(() => {})
}

export async function sendTestPush() {
  const res = await fetch(`${API}/push/test`, { method: 'POST', headers: headers() })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.message || 'No se pudo enviar la prueba')
}
