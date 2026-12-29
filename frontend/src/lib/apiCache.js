// StreamPanel v3 · Caché de lectura para la API (sensación instantánea)
//
// - GET a la API: si ya se pidió hace poco, se responde al instante desde memoria.
//     · < FRESH_MS  → se usa tal cual (no se vuelve a pedir).
//     · < STALE_MS  → se muestra al instante y se actualiza en segundo plano; si cambió,
//                     se avisa a las páginas (useApiVersion) para que se refresquen solas.
// - Pedidos iguales al mismo tiempo se unen en uno solo.
// - Cualquier cambio (POST/PATCH/PUT/DELETE) borra la caché: después de guardar siempre se ve lo nuevo.
// - Nunca se guardan códigos, inicio de sesión ni notificaciones. Solo vive en memoria (se borra al recargar).
import { useEffect, useState } from 'react'

const API      = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const FRESH_MS = 10 * 1000
const STALE_MS = 5 * 60 * 1000
const SKIP     = ['/codes/', '/auth/', '/push/', '/public/', '/system/', '/health']

const cache    = new Map()   // clave → { at, status, text }
const inflight = new Map()   // clave → Promise<{ status, text }>
const EVENT    = 'sp:api-updated'
let version    = 0

const keyOf = (url, init) => {
  const h = init?.headers || {}
  const auth = (h instanceof Headers ? h.get('Authorization') : h.Authorization || h.authorization) || ''
  return `${auth.slice(-16)}|${url}`
}
const asResponse = (e) => new Response(e.text, { status: e.status, headers: { 'Content-Type': 'application/json', 'X-SP-Cache': '1' } })

export function clearApiCache() { cache.clear() }

// Otro usuario cambió algo: se vacía la caché y las páginas abiertas se recargan solas (sin parpadeo)
export function notifyApiChanged() {
  cache.clear()
  version++
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(EVENT))
}

export function installApiCache() {
  if (typeof window === 'undefined' || window.__spApiCache) return
  window.__spApiCache = true
  const base = window.fetch.bind(window)

  const load = (url, init, key) => {
    if (inflight.has(key)) return inflight.get(key)
    const p = base(url, init).then(async res => {
      const text = await res.text()
      const entry = { at: Date.now(), status: res.status, text }
      if (res.status === 200) {
        const prev = cache.get(key)
        cache.set(key, entry)
        if (prev && prev.text !== text) { version++; window.dispatchEvent(new CustomEvent(EVENT)) }
      }
      return entry
    }).finally(() => inflight.delete(key))
    inflight.set(key, p)
    return p
  }

  window.fetch = async (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || ''
    const method = (init?.method || (typeof input !== 'string' && input?.method) || 'GET').toUpperCase()
    if (!url.startsWith(API)) return base(input, init)

    if (method !== 'GET') {
      const res = await base(input, init)
      if (!url.includes('/codes/') && !url.includes('/test-connection')) cache.clear()
      return res
    }
    if (SKIP.some(s => url.includes(s))) return base(input, init)

    const key = keyOf(url, init)
    const hit = cache.get(key)
    const age = hit ? Date.now() - hit.at : Infinity
    if (hit && age < FRESH_MS) return asResponse(hit)
    if (hit && age < STALE_MS) { load(url, init, key).catch(() => {}); return asResponse(hit) }
    return asResponse(await load(url, init, key))
  }
}

// Número que cambia cuando llegan datos nuevos en segundo plano: úsalo en las dependencias del useEffect que carga la página
export function useApiVersion() {
  const [v, setV] = useState(version)
  useEffect(() => {
    const on = () => setV(version)
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return v
}
