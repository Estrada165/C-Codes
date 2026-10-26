// StreamPanel v2 · Toasts globales.
// Uso en cualquier página:  import { toast } from '../components/Toaster'
//                           toast('Guardado')            → éxito
//                           toast('Algo falló', 'error') → error  ('success' | 'error' | 'warn' | 'info')
// <Toaster /> va montado una sola vez en Layout.
import { useEffect, useState } from 'react'
import { Check, AlertTriangle, Info, X } from 'lucide-react'

const EVENT = 'sp:toast'
const DURATION = 3500
let seq = 0

export function toast(msg, type = 'success') {
  try { window.dispatchEvent(new CustomEvent(EVENT, { detail: { id: ++seq, msg, type } })) } catch { /* ignore */ }
}

const ICONS = { success: Check, error: AlertTriangle, warn: AlertTriangle, info: Info }

export default function Toaster() {
  const [items, setItems] = useState([])

  useEffect(() => {
    const timers = new Set()
    const onToast = (e) => {
      const t = { ...e.detail, leaving: false }
      setItems(list => [...list.slice(-3), t])
      const t1 = setTimeout(() => setItems(list => list.map(x => x.id === t.id ? { ...x, leaving: true } : x)), DURATION)
      const t2 = setTimeout(() => setItems(list => list.filter(x => x.id !== t.id)), DURATION + 240)
      timers.add(t1); timers.add(t2)
    }
    window.addEventListener(EVENT, onToast)
    return () => { window.removeEventListener(EVENT, onToast); timers.forEach(clearTimeout) }
  }, [])

  const dismiss = (id) => {
    setItems(list => list.map(x => x.id === id ? { ...x, leaving: true } : x))
    setTimeout(() => setItems(list => list.filter(x => x.id !== id)), 240)
  }

  return (
    <div className="toast-stack" role="status" aria-live="polite">
      {items.map(t => {
        const Icon = ICONS[t.type] || Check
        return (
          <div key={t.id} className={`toast ${t.type}${t.leaving ? ' leaving' : ''}`}>
            <div className="toast-icon"><Icon size={15} /></div>
            <span style={{ flex: 1, minWidth: 0 }}>{t.msg}</span>
            <button onClick={() => dismiss(t.id)} aria-label="Cerrar"
              style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2, display: 'flex' }}>
              <X size={14} />
            </button>
            <div className="toast-bar" style={{ animationDuration: `${DURATION}ms` }} />
          </div>
        )
      })}
    </div>
  )
}
