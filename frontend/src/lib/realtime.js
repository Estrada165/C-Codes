// StreamPanel · Actualización al instante
// Escucha /api/events: cuando alguien guarda un cambio, la página abierta se refresca sola.
// Con la pestaña oculta se cierra la conexión; al volver se reconecta y se refresca una vez.
import { useEffect } from 'react'
import { notifyApiChanged } from './apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export function useRealtime(userId) {
  useEffect(() => {
    if (!userId || typeof EventSource === 'undefined') return
    let es = null
    let timer = null
    let hiddenAt = 0

    const refresh = () => { clearTimeout(timer); timer = setTimeout(notifyApiChanged, 350) }   // agrupa ráfagas
    const open = () => {
      const token = localStorage.getItem('sp_token')
      if (!token || es) return
      es = new EventSource(`${API}/events?token=${encodeURIComponent(token)}`)
      es.addEventListener('change', refresh)
    }
    const close = () => { if (es) { es.close(); es = null } }
    const onVis = () => {
      if (document.hidden) { hiddenAt = Date.now(); close() }
      else { open(); if (hiddenAt && Date.now() - hiddenAt > 3000) refresh() }
    }

    open()
    document.addEventListener('visibilitychange', onVis)
    return () => { document.removeEventListener('visibilitychange', onVis); clearTimeout(timer); close() }
  }, [userId])
}
