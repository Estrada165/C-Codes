// StreamPanel v2 · Modal "Editar vigencia" compartido.
// Lo usan Asignaciones (por plataforma asignada) y Correos (por vinculación).
// Antes era el mismo código copiado dos veces, con emojis en los botones.
import { useState } from 'react'
import { Plus, Minus, CalendarDays, InfinityIcon, Check, Clock } from 'lucide-react'
import { Modal, Notice, Chip, ExpiryBadge } from './ui'
import { addDaysFromBase, isoDay, fDay } from '../lib/dates'

const ACTIONS = [
  { id: 'add',      label: 'Sumar días',   icon: Plus },
  { id: 'subtract', label: 'Quitar días',  icon: Minus },
  { id: 'set',      label: 'Fecha exacta', icon: CalendarDays },
  { id: 'clear',    label: 'Sin límite',   icon: InfinityIcon },
]

/**
 * @param expiresAt  fecha actual (ISO o null)
 * @param subtitle   nodo con el contexto (correo · plataforma)
 * @param onSubmit   async (body) => { ok } | { error }   body = { action, days?, expiresAt? }
 */
export default function ExpiryActionModal({ expiresAt, subtitle, onSubmit, onClose }) {
  const [action, setAction] = useState('add')
  const [days,   setDays]   = useState(30)
  const [custom, setCustom] = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const preview = (() => {
    if (action === 'clear') return { text: 'Sin fecha de vencimiento' }
    if (action === 'set')   return custom ? { text: `Vence el ${fDay(custom)}` } : { text: 'Elige una fecha', muted: true }
    if (action === 'add')   return days ? { text: `Vence el ${fDay(addDaysFromBase(expiresAt, days))}` } : { text: '—', muted: true }
    if (!expiresAt) return { text: 'Sin fecha base para restar', muted: true }
    const b = new Date(expiresAt); b.setDate(b.getDate() - (days || 0))
    return b > new Date() ? { text: `Vence el ${fDay(isoDay(b))}` } : { text: 'Quedaría vencida', warn: true }
  })()

  const handleSave = async () => {
    setSaving(true); setError('')
    const body = { action }
    if (action === 'add' || action === 'subtract') body.days = days
    if (action === 'set') body.expiresAt = custom
    const r = await onSubmit(body)
    if (r?.error) { setError(r.error); setSaving(false) }
  }

  return (
    <Modal title="Editar vigencia" subtitle={subtitle} icon={Clock} width={420} onClose={onClose} bodyGap={14}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || (action === 'set' && !custom)}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
        </button>
      </>}>

      <div className="kv-row">
        <span>Estado actual</span>
        <ExpiryBadge expiresAt={expiresAt} />
      </div>

      <div>
        <label className="label">Acción</label>
        <div className="grid-2">
          {ACTIONS.map(({ id, label, icon: Icon }) => (
            <Chip key={id} active={action === id} onClick={() => setAction(id)} className="chip-block">
              <Icon size={14} /> {label}
            </Chip>
          ))}
        </div>
      </div>

      {(action === 'add' || action === 'subtract') && (
        <div>
          <label className="label">Días</label>
          <div className="chip-row" style={{ marginBottom: 8 }}>
            {[7, 15, 30, 60].map(d => (
              <Chip key={d} active={days === d} onClick={() => setDays(d)}>{d}d</Chip>
            ))}
          </div>
          <input type="number" min="1" max="365" value={days} onChange={e => setDays(parseInt(e.target.value) || '')} className="input-field" />
        </div>
      )}

      {action === 'set' && (
        <div>
          <label className="label">Nueva fecha</label>
          <input type="date" value={custom} onChange={e => setCustom(e.target.value)} className="input-field" />
        </div>
      )}

      <div className={`preview-row${preview.warn ? ' warn' : ''}`}>
        <span>Vista previa</span>
        <strong style={{ opacity: preview.muted ? 0.6 : 1 }}>{preview.text}</strong>
      </div>

      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}
