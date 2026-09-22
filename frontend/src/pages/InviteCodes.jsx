import { useState, useEffect } from 'react'
import { Plus, Copy, Check, Trash2, KeyRound, X, Ticket, Clock, CalendarClock, Search, Phone } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const APP_URL = import.meta.env.VITE_APP_URL || window.location.origin

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
  let s = ''
  for (let i = 0; i < 6; i++) s += chars[Math.floor(Math.random() * chars.length)]
  return `DIST-${s}`
}

function fDate(iso) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
  })
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}

function WhatsAppIcon({ size = 16 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}

/* ── Modal: Nuevo código ─────────────────────────────── */
function NewCodeModal({ onDone, onClose }) {
  const [label,    setLabel]    = useState('')
  const [phone,    setPhone]    = useState('')
  const [code,     setCode]     = useState(generateCode())
  const [days,     setDays]     = useState('')
  const [noExpiry, setNoExpiry] = useState(true)
  const [saving,   setSaving]   = useState(false)
  const [error,    setError]    = useState('')

  const handleSave = async () => {
    if (!code.trim()) return
    setSaving(true)
    setError('')
    try {
      let expires_at = null
      if (!noExpiry && days && Number(days) > 0) {
        const d = new Date()
        d.setDate(d.getDate() + Number(days))
        expires_at = d.toISOString()
      }
      const res  = await fetch(`${API}/invite-codes`, {
        method:  'POST',
        headers: authHeaders(),
        body:    JSON.stringify({
          code:       code.trim().toUpperCase(),
          label:      label.trim() || undefined,
          phone:      phone.trim() || undefined,
          expires_at: expires_at   || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al crear'); setSaving(false); return }
      onDone(data, phone.trim(), label.trim())
    } catch {
      setError('Error de conexión')
      setSaving(false)
    }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Nuevo código de acceso</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Para compartir con tu distribuidor</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex', borderRadius: 8 }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div>
            <label className="label">Nombre del distribuidor</label>
            <input type="text" value={label} onChange={e => setLabel(e.target.value)}
              placeholder="Ej: Cliente Netflix Lima" className="input-field" />
          </div>
          <div>
            <label className="label">WhatsApp del distribuidor (opcional)</label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#25d366', pointerEvents: 'none', display: 'flex' }}>
                <WhatsAppIcon size={15} />
              </div>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="+51 999 999 999" className="input-field" style={{ paddingLeft: 40 }} />
            </div>
            <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
              Con código de país. Al crear, podrás enviar el código por WhatsApp.
            </p>
          </div>
          <div>
            <label className="label">Código de acceso</label>
            <div style={{ display: 'flex', gap: 8 }}>
              <input type="text" value={code}
                onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                className="input-field mono"
                style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '0.15em', fontSize: '1rem' }}
                maxLength={20} />
              <button type="button" onClick={() => setCode(generateCode())}
                style={{ padding: '0 14px', borderRadius: 14, border: '1px solid var(--border)', background: 'var(--input-bg)', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.78rem', fontWeight: 600, fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap' }}>
                Nuevo
              </button>
            </div>
          </div>
          <div>
            <label className="label">Duración del acceso</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 10 }}>
              {[7, 15, 30, 60].map(d => (
                <button key={d} type="button" onClick={() => { setDays(d); setNoExpiry(false) }}
                  style={{ padding: '10px 0', borderRadius: 12, border: `1px solid ${days === d && !noExpiry ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: days === d && !noExpiry ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: days === d && !noExpiry ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                  {d}d
                </button>
              ))}
            </div>
            <input type="number" min="1" max="3650" value={days}
              onChange={e => { setDays(Number(e.target.value)); setNoExpiry(false) }}
              placeholder="Días personalizados" className="input-field" disabled={noExpiry}
              style={{ marginBottom: 10 }} />
            <button onClick={() => { setNoExpiry(u => !u); setDays('') }}
              style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: noExpiry ? '#a78bfa' : 'var(--text-muted)', fontSize: '0.84rem', fontFamily: 'Outfit, sans-serif', fontWeight: 500 }}>
              <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${noExpiry ? '#7c3aed' : 'var(--text-muted)'}`, background: noExpiry ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                {noExpiry && <Check size={11} color="white" />}
              </div>
              Sin expiración (ilimitado)
            </button>
          </div>
          {error && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.82rem', color: '#fca5a5' }}>
              {error}
            </div>
          )}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving || !code.trim()} style={{ padding: '12px 20px' }}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Crear código</>}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Modal: Editar / Renovar días ───────────────────── */
function EditExpiryModal({ code, onDone, onClose }) {
  const [days,     setDays]     = useState('')
  const [noExpiry, setNoExpiry] = useState(!code.expires_at)
  const [mode,     setMode]     = useState('add')   // 'add' | 'set'
  const [saving,   setSaving]   = useState(false)
  const [error,    setError]    = useState('')

  const dl      = daysLeft(code.expires_at)
  const expired = code.expires_at && dl !== null && dl <= 0

  const handleSave = async () => {
    setSaving(true)
    setError('')
    try {
      let expires_at = null

      if (!noExpiry) {
        const n = Number(days)
        if (!n || n < 1) { setError('Ingresa un número de días válido'); setSaving(false); return }

        if (mode === 'add' && code.expires_at && !expired) {
          // Sumar días a la fecha actual de expiración
          const base = new Date(code.expires_at)
          base.setDate(base.getDate() + n)
          expires_at = base.toISOString()
        } else {
          // Fijar desde hoy
          const base = new Date()
          base.setDate(base.getDate() + n)
          expires_at = base.toISOString()
        }
      }

      const res  = await fetch(`${API}/invite-codes/${code.id}/expiry`, {
        method:  'PATCH',
        headers: authHeaders(),
        body:    JSON.stringify({ expires_at }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al guardar'); setSaving(false); return }
      onDone()
    } catch {
      setError('Error de conexión')
      setSaving(false)
    }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <CalendarClock size={20} color="#a78bfa" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Editar expiración</h3>
              <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.72rem', color: '#a78bfa' }}>{code.code}</p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Estado actual */}
          <div style={{ padding: '10px 14px', borderRadius: 12, background: expired ? 'rgba(239,68,68,0.08)' : code.expires_at ? 'rgba(251,191,36,0.07)' : 'rgba(34,197,94,0.07)', border: `1px solid ${expired ? 'rgba(239,68,68,0.2)' : code.expires_at ? 'rgba(251,191,36,0.2)' : 'rgba(34,197,94,0.2)'}`, fontSize: '0.78rem', color: expired ? '#fca5a5' : code.expires_at ? '#fbbf24' : '#86efac' }}>
            {!code.expires_at
              ? '♾ Sin expiración — acceso ilimitado'
              : expired
                ? `⚠ Expirado el ${fDate(code.expires_at)}`
                : `⏳ Expira el ${fDate(code.expires_at)} · ${dl} día${dl !== 1 ? 's' : ''} restante${dl !== 1 ? 's' : ''}`}
          </div>

          {/* Modo: sumar vs fijar — solo si no está expirado y tiene fecha */}
          {code.expires_at && !expired && !noExpiry && (
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                { id: 'add', label: '➕ Sumar días', sub: 'A la fecha actual' },
                { id: 'set', label: '📅 Fijar desde hoy', sub: 'Reemplaza la fecha' },
              ].map(m => (
                <button key={m.id} onClick={() => setMode(m.id)}
                  style={{ padding: '10px 12px', borderRadius: 12, border: `1px solid ${mode === m.id ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: mode === m.id ? 'rgba(124,58,237,0.1)' : 'var(--input-bg)', cursor: 'pointer', textAlign: 'left', fontFamily: 'Outfit, sans-serif' }}>
                  <div style={{ fontSize: '0.8rem', fontWeight: 700, color: mode === m.id ? '#c4b5fd' : 'var(--text-primary)' }}>{m.label}</div>
                  <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginTop: 2 }}>{m.sub}</div>
                </button>
              ))}
            </div>
          )}

          {/* Días rápidos */}
          {!noExpiry && (
            <>
              <div>
                <label className="label">
                  {mode === 'add' && code.expires_at && !expired ? 'Días a agregar' : 'Días desde hoy'}
                </label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4,1fr)', gap: 8, marginBottom: 10 }}>
                  {[7, 15, 30, 60].map(d => (
                    <button key={d} type="button" onClick={() => setDays(d)}
                      style={{ padding: '10px 0', borderRadius: 12, border: `1px solid ${days === d ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: days === d ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: days === d ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                      {d}d
                    </button>
                  ))}
                </div>
                <input type="number" min="1" max="3650" value={days}
                  onChange={e => setDays(Number(e.target.value))}
                  placeholder="Días personalizados" className="input-field" />
              </div>

              {/* Preview de la nueva fecha */}
              {days > 0 && (
                <div style={{ padding: '9px 14px', borderRadius: 10, background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.15)', fontSize: '0.76rem', color: '#c4b5fd' }}>
                  {(() => {
                    const base = (mode === 'add' && code.expires_at && !expired)
                      ? new Date(code.expires_at)
                      : new Date()
                    const preview = new Date(base)
                    preview.setDate(preview.getDate() + Number(days))
                    return `Nueva fecha de expiración: ${preview.toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' })}`
                  })()}
                </div>
              )}
            </>
          )}

          {/* Sin expiración */}
          <button onClick={() => { setNoExpiry(u => !u); setDays('') }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: noExpiry ? '#a78bfa' : 'var(--text-muted)', fontSize: '0.84rem', fontFamily: 'Outfit, sans-serif', fontWeight: 500 }}>
            <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${noExpiry ? '#7c3aed' : 'var(--text-muted)'}`, background: noExpiry ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {noExpiry && <Check size={11} color="white" />}
            </div>
            Sin expiración (ilimitado)
          </button>

          {error && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.82rem', color: '#fca5a5' }}>
              {error}
            </div>
          )}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving || (!noExpiry && !days)}
            style={{ padding: '12px 20px' }}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Modal: WhatsApp ─────────────────────────────────── */
function WhatsAppModal({ code, label, phone: initPhone, onClose }) {
  const [phone, setPhone] = useState(initPhone || '')
  const msg = encodeURIComponent(
    `¡Hola${label ? ` ${label}` : ''}! 👋\n\nTe comparto tu código de acceso a la plataforma:\n\n` +
    `🔑 *${code}*\n\n` +
    `📌 Pasos para ingresar:\n1. Ingresa a: ${APP_URL}\n2. Haz clic en "Código distribuidor"\n3. Introduce el código y accede a tus correos asignados\n\n` +
    `Cualquier duda, escríbeme. ¡Éxito! 🚀`
  )
  const cleanPhone = phone.replace(/\D/g, '')
  const waUrl = `https://wa.me/${cleanPhone}?text=${msg}`

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 420 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(37,211,102,0.12)', border: '1px solid rgba(37,211,102,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#25d366' }}>
              <WhatsAppIcon size={22} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Enviar por WhatsApp</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Código creado correctamente ✓</p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div style={{ background: 'rgba(37,211,102,0.05)', border: '1px solid rgba(37,211,102,0.15)', borderRadius: 14, padding: '14px 16px' }}>
            <p style={{ margin: '0 0 8px', fontSize: '0.7rem', fontWeight: 700, color: 'rgba(37,211,102,0.7)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Vista previa del mensaje</p>
            <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)', lineHeight: 1.7, whiteSpace: 'pre-wrap' }}>
              {`¡Hola${label ? ` ${label}` : ''}! 👋\n\nTe comparto tu código de acceso:\n\n🔑 `}
              <strong style={{ color: 'var(--text-primary)', letterSpacing: '0.1em' }}>{code}</strong>
              {`\n\nIngresa a ${APP_URL} → "Código distribuidor" → introduce el código. 🚀`}
            </p>
          </div>
          <div>
            <label className="label">Número de WhatsApp</label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#25d366', pointerEvents: 'none', display: 'flex' }}>
                <WhatsAppIcon size={15} />
              </div>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="+51 999 999 999" className="input-field" style={{ paddingLeft: 40 }} autoFocus />
            </div>
            <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
              Incluye el código de país, ej: +51 para Perú
            </p>
          </div>
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Ahora no</button>
          <a href={waUrl} target="_blank" rel="noopener noreferrer" onClick={onClose}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '12px 20px', borderRadius: 14, background: '#25d366', color: 'white', fontWeight: 700, fontSize: '0.88rem', fontFamily: 'Outfit, sans-serif', textDecoration: 'none', cursor: cleanPhone.length < 7 ? 'not-allowed' : 'pointer', opacity: cleanPhone.length < 7 ? 0.5 : 1, pointerEvents: cleanPhone.length < 7 ? 'none' : 'auto' }}>
            <WhatsAppIcon size={16} /> Abrir WhatsApp
          </a>
        </div>
      </div>
    </div>
  )
}

/* ── Modal: Editar teléfono ─────────────────────────── */
function EditPhoneModal({ code, onDone, onClose }) {
  const [phone,  setPhone]  = useState(code.phone || '')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      const res  = await fetch(`${API}/invite-codes/${code.id}/phone`, {
        method: 'PATCH', headers: authHeaders(),
        body: JSON.stringify({ phone: phone.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error'); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <div style={{ width: 40, height: 40, borderRadius: 11, background: 'rgba(37,211,102,0.1)', border: '1px solid rgba(37,211,102,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#25d366' }}>
              <WhatsAppIcon size={18} />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Editar WhatsApp</h3>
              <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>{code.code}</p>
            </div>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div>
            <label className="label">Número de WhatsApp</label>
            <div style={{ position: 'relative' }}>
              <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: '#25d366', pointerEvents: 'none', display: 'flex' }}>
                <WhatsAppIcon size={15} />
              </div>
              <input type="tel" value={phone} onChange={e => setPhone(e.target.value)}
                placeholder="+51 999 999 999" className="input-field" style={{ paddingLeft: 40 }} autoFocus />
            </div>
            <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
              Incluye el código de país. Deja vacío para quitar el número.
            </p>
          </div>
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.82rem', color: '#fca5a5' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving} style={{ padding: '11px 18px' }}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  )
}

/* ── Main ────────────────────────────────────────────── */
export default function InviteCodes() {
  const [codes,      setCodes]      = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showAdd,    setShowAdd]    = useState(false)
  const [editExpiry, setEditExpiry] = useState(null) // código a editar
  const [waModal,    setWaModal]    = useState(null)
const [copied,     setCopied]     = useState(null)
const [editPhone,  setEditPhone]  = useState(null)
const [search,     setSearch]     = useState('')

  const load = async () => {
    setLoading(true)
    try {
      const res  = await fetch(`${API}/invite-codes`, { headers: authHeaders() })
      const data = await res.json()
      if (Array.isArray(data)) setCodes(data)
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleCopy   = (code) => { navigator.clipboard.writeText(code); setCopied(code); setTimeout(() => setCopied(null), 2000) }
  const handleToggle = async (id) => { await fetch(`${API}/invite-codes/${id}/toggle`, { method: 'PATCH', headers: authHeaders() }); load() }
  const handleDelete = async (id) => { await fetch(`${API}/invite-codes/${id}`, { method: 'DELETE', headers: authHeaders() }); load() }
  const handleCreated = (data, phone, label) => { setShowAdd(false); load(); setWaModal({ code: data.code, label, phone }) }
const filtered = codes.filter(c => {
  const q = search.toLowerCase()
  return (
    c.code.toLowerCase().includes(q) ||
    (c.label || '').toLowerCase().includes(q)
  )
})
  return (
    <div style={{ maxWidth: 800 }}>
      {/* Header */}
      <div className="anim-fade-up" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>PROVEEDOR · ACCESO</p>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>Códigos de acceso</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Genera y comparte códigos con tus distribuidores</p>
        </div>
        <button className="btn-primary" onClick={() => setShowAdd(true)}>
          <Plus size={17} /> Nuevo código
        </button>
      </div>

{!loading && codes.length > 0 && (
  <div className="anim-fade-up-1" style={{ position: 'relative', marginBottom: 16 }}>
    <Search size={15} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
    <input
      value={search} onChange={e => setSearch(e.target.value)}
      placeholder="Buscar por código o nombre del distribuidor..."
      className="input-field" style={{ paddingLeft: 40 }}
    />
  </div>
)}

      {/* Lista */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}>
          <span className="spinner" style={{ width: 32, height: 32, borderWidth: 3, display: 'inline-block' }} />
        </div>
      ) : filtered.length === 0 ? (
        <div className="card anim-fade-up-1" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <Ticket size={28} color="rgba(167,139,250,0.5)" />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Sin códigos creados</h3>
          <p style={{ margin: '0 0 24px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Crea un código y compártelo con tu distribuidor para que pueda acceder al panel
          </p>
          <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Crear primer código</button>
        </div>
      ) : (
        <div className="anim-fade-up-1" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(c => {
            const dl      = daysLeft(c.expires_at)
            const expired = c.expires_at && dl !== null && dl <= 0
            const phone   = c.phone || ''
            const cleanPh = phone.replace(/\D/g, '')
            const msg     = encodeURIComponent(
              `¡Hola${c.label ? ` ${c.label}` : ''}! 👋\n\nTe comparto tu código:\n\n🔑 *${c.code}*\n\nIngresa a ${APP_URL} → "Código distribuidor" → introduce el código. 🚀`
            )
            const waUrl = `https://wa.me/${cleanPh}?text=${msg}`

            return (
              <div key={c.id} className="card" style={{ padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap', opacity: c.active && !expired ? 1 : 0.6 }}>

                {/* Icono */}
                <div style={{ width: 42, height: 42, borderRadius: 12, background: c.active && !expired ? 'rgba(124,58,237,0.12)' : 'rgba(255,255,255,0.04)', border: `1px solid ${c.active && !expired ? 'rgba(124,58,237,0.2)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <KeyRound size={18} color={c.active && !expired ? '#a78bfa' : 'var(--text-muted)'} />
                </div>

                {/* Info */}
                <div style={{ flex: 1, minWidth: 150 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, flexWrap: 'wrap' }}>
                    <span className="mono" style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '0.12em' }}>{c.code}</span>
                    <button onClick={() => handleCopy(c.code)} title="Copiar código"
                      style={{ background: 'none', border: 'none', color: copied === c.code ? '#86efac' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 2 }}>
                      {copied === c.code ? <Check size={13} /> : <Copy size={13} />}
                    </button>
                    <span style={{ padding: '2px 9px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 700, background: expired ? 'rgba(239,68,68,0.1)' : c.active ? 'rgba(34,197,94,0.1)' : 'rgba(255,255,255,0.05)', color: expired ? '#fca5a5' : c.active ? '#86efac' : 'var(--text-muted)', border: `1px solid ${expired ? 'rgba(239,68,68,0.2)' : c.active ? 'rgba(34,197,94,0.2)' : 'var(--border)'}` }}>
                      {expired ? 'Expirado' : c.active ? 'Activo' : 'Inactivo'}
                    </span>
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                    <p style={{ margin: 0, fontSize: '0.74rem', fontWeight: 600, color: 'var(--text-primary)' }}>{c.label || 'Sin nombre'}</p>
                    {c.expires_at ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: '0.68rem', fontWeight: 600, color: expired || (dl !== null && dl <= 7) ? '#fbbf24' : 'var(--text-secondary)' }}>
                        <Clock size={10} />
                        {expired ? `Expiró ${fDate(c.expires_at)}` : `${dl}d restantes · ${fDate(c.expires_at)}`}
                      </span>
                    ) : (
                      <span style={{ fontSize: '0.68rem', fontWeight: 600, color: 'var(--text-secondary)' }}>Sin expiración</span>
                    )}
                  </div>
                </div>

                {/* Acciones */}
                <div style={{ display: 'flex', gap: 8, flexShrink: 0, flexWrap: 'wrap', alignItems: 'center' }}>

                  {/* WhatsApp */}
{cleanPh.length >= 7 ? (
  <a href={waUrl} target="_blank" rel="noopener noreferrer" title="Enviar por WhatsApp"
    style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(37,211,102,0.1)', border: '1px solid rgba(37,211,102,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#25d366', textDecoration: 'none' }}>
    <WhatsAppIcon size={16} />
  </a>
) : (
  <button onClick={() => setWaModal({ code: c.code, label: c.label, phone: '' })} title="Enviar por WhatsApp"
    style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(37,211,102,0.06)', border: '1px solid rgba(37,211,102,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'rgba(37,211,102,0.6)' }}>
    <WhatsAppIcon size={16} />
  </button>
)}

{/* Editar teléfono */}
<button onClick={() => setEditPhone(c)} title="Editar número de WhatsApp"
  style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(37,211,102,0.06)', border: '1px solid rgba(37,211,102,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'rgba(37,211,102,0.7)' }}
  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(37,211,102,0.14)'; e.currentTarget.style.borderColor = 'rgba(37,211,102,0.4)' }}
  onMouseLeave={e => { e.currentTarget.style.background = 'rgba(37,211,102,0.06)'; e.currentTarget.style.borderColor = 'rgba(37,211,102,0.2)' }}>
  <Phone size={14} />
</button>

                  {/* ── NUEVO: Editar expiración ── */}
                  <button onClick={() => setEditExpiry(c)} title="Editar expiración / Renovar"
                    style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: '#a78bfa' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.16)'; e.currentTarget.style.borderColor = 'rgba(124,58,237,0.4)' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.08)'; e.currentTarget.style.borderColor = 'rgba(124,58,237,0.2)' }}>
                    <CalendarClock size={15} />
                  </button>

                  {/* Activar/Desactivar */}
                  <button onClick={() => handleToggle(c.id)}
                    style={{ padding: '7px 12px', borderRadius: 10, border: `1px solid ${c.active ? 'rgba(251,191,36,0.3)' : 'rgba(34,197,94,0.3)'}`, background: c.active ? 'rgba(251,191,36,0.08)' : 'rgba(34,197,94,0.08)', color: c.active ? '#fbbf24' : '#86efac', fontSize: '0.73rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', whiteSpace: 'nowrap' }}>
                    {c.active ? 'Desactivar' : 'Activar'}
                  </button>

                  {/* Eliminar */}
                  <button onClick={() => handleDelete(c.id)} title="Eliminar código"
                    style={{ width: 36, height: 36, borderRadius: 10, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                    onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.2)'; e.currentTarget.style.color = '#f87171' }}
                    onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                    <Trash2 size={15} />
                  </button>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showAdd    && <NewCodeModal    onDone={handleCreated} onClose={() => setShowAdd(false)} />}
      {editExpiry && <EditExpiryModal code={editExpiry} onDone={() => { setEditExpiry(null); load() }} onClose={() => setEditExpiry(null)} />}
      {waModal    && <WhatsAppModal   code={waModal.code} label={waModal.label} phone={waModal.phone} onClose={() => setWaModal(null)} />}
      {editPhone  && <EditPhoneModal  code={editPhone} onDone={() => { setEditPhone(null); load() }} onClose={() => setEditPhone(null)} />}  
    </div>
  )
}