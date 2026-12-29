// StreamPanel · Actividad de red (para la barra de carga superior y el aviso de conexión lenta)
// Se instala ANTES de la caché: solo cuenta los pedidos que de verdad salen a internet,
// las respuestas que salen de la caché son instantáneas y no muestran barra.
import { useEffect, useState } from 'react'

const API   = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const QUIET = ['/codes/fetch', '/push/', '/system/']   // tienen su propio indicador o se piden solos
const EVENT = 'sp:net'
const SLOW_MS = 5000

const pending = new Map()   // id → inicio
let seq = 0

const emit = () => window.dispatchEvent(new CustomEvent(EVENT))

export function installNetActivity() {
  if (typeof window === 'undefined' || window.__spNet) return
  window.__spNet = true
  const base = window.fetch.bind(window)
  window.fetch = (input, init) => {
    const url = typeof input === 'string' ? input : input?.url || ''
    if (!url.startsWith(API) || QUIET.some(q => url.includes(q))) return base(input, init)
    const id = ++seq
    pending.set(id, Date.now())
    emit()
    const slowTimer = setTimeout(emit, SLOW_MS + 50)
    return base(input, init).finally(() => { clearTimeout(slowTimer); pending.delete(id); emit() })
  }
}

// { busy: hay pedidos en curso, slow: alguno lleva más de 5 s }
export function useNetActivity() {
  const read = () => {
    const now = Date.now()
    let slow = false
    for (const t of pending.values()) if (now - t > SLOW_MS) { slow = true; break }
    return { busy: pending.size > 0, slow }
  }
  const [s, setS] = useState(read)
  useEffect(() => {
    const on = () => setS(read())
    window.addEventListener(EVENT, on)
    return () => window.removeEventListener(EVENT, on)
  }, [])
  return s
}
