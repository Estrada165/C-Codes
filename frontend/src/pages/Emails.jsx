import { useState, useEffect } from 'react'
import { Plus, Mail, Trash2, X, Check, AlertTriangle, Clock, Calendar, Settings, Pencil, PauseCircle, PlayCircle, PlusCircle, MinusCircle, Search } from 'lucide-react'
import { useAuth } from '../context/useAuth'


const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const KNOWN_DOMAINS = ['gmail.com','googlemail.com','outlook.com','hotmail.com','live.com',
  'msn.com','outlook.es','hotmail.es','live.es','outlook.pe','hotmail.pe',
  'yahoo.com','yahoo.es','ymail.com','yahoo.com.pe','icloud.com','me.com','mac.com']

function token() { return localStorage.getItem('sp_token') }
function authHeaders() { return { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` } }
function addDays(days) { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0] }
function addDaysFromBase(base, days) {
  const d = base && new Date(base) > new Date() ? new Date(base) : new Date()
  d.setDate(d.getDate() + days); return d.toISOString().split('T')[0]
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}

function ExpiryBadge({ expiresAt, small = false }) {
  const dl = daysLeft(expiresAt)
  if (!expiresAt) return <span style={{ fontSize: small ? '0.6rem' : '0.66rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Sin límite</span>
  const expired = dl < 0
  const cls   = expired ? 'expiry-danger' : dl <= 3 ? 'expiry-danger' : dl <= 7 ? 'expiry-warn' : 'expiry-ok'
  const label = expired ? 'Vencido' : dl === 0 ? 'Hoy' : `${dl}d`
  const sz    = small ? 9 : 11
  return (
    <div className={cls} style={{ fontSize: small ? '0.6rem' : '0.64rem' }}>
      <Clock size={sz} />
      {label}
    </div>
  )
}

function Toast({ msg, type, onClose }) {
  return (
    <div className="toast" style={{ borderColor: type === 'success' ? 'rgba(34,197,94,0.25)' : 'rgba(239,68,68,0.25)' }}>
      <div style={{ width: 28, height: 28, borderRadius: 8, background: type === 'success' ? 'rgba(34,197,94,0.12)' : 'rgba(239,68,68,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
        {type === 'success' ? <Check size={14} color="#86efac" /> : <AlertTriangle size={14} color="#fca5a5" />}
      </div>
      <span style={{ flex: 1 }}>{msg}</span>
      <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2, display: 'flex' }}><X size={14} /></button>
    </div>
  )
}

function ConfirmModal({ email, onConfirm, onCancel }) {
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <Trash2 size={20} color="#f87171" />
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Eliminar correo</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>No se puede deshacer</p>
            </div>
          </div>
        </div>
        <div className="divider" />
        <div className="modal-body">
          <div style={{ background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', borderRadius: 12, padding: '12px 16px' }}>
            <p style={{ margin: 0, fontSize: '0.82rem', color: '#fca5a5' }}>
              ¿Eliminar <strong style={{ color: '#f87171' }}>{email}</strong> y sus vinculaciones?
            </p>
          </div>
        </div>
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onCancel}>Cancelar</button>
          <button className="btn-danger" onClick={onConfirm}><Trash2 size={14} /> Eliminar</button>
        </div>
      </div>
    </div>
  )
}

// ── Modal editar vigencia de vinculación ─────────────────
function VinExpiryModal({ emailId, vin, platformName, onDone, onClose }) {
  const [action, setAction] = useState('add')
  const [days,   setDays]   = useState(30)
  const [custom, setCustom] = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const preview = () => {
    if (action === 'clear') return 'Sin fecha de vencimiento'
    if (action === 'set')   return custom ? `Vence el ${custom}` : 'Elige una fecha'
    if (action === 'add')   return days ? `Vence el ${addDaysFromBase(vin.expires_at, days)}` : '—'
    if (action === 'subtract') {
      if (!vin.expires_at) return 'Sin fecha base'
      const b = new Date(vin.expires_at); b.setDate(b.getDate() - (days || 0))
      return b > new Date() ? `Vence el ${b.toISOString().split('T')[0]}` : '⚠ Quedaría vencida'
    }
    return ''
  }

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      const body = { action }
      if (action === 'add' || action === 'subtract') body.days = days
      if (action === 'set') body.expiresAt = custom
      const res  = await fetch(`${API}/emails/${emailId}/vinculations/${vin.id}/expiry`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error'); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Editar vigencia</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              Plataforma: <span style={{ color: '#a78bfa', fontWeight: 700 }}>{platformName}</span>
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.15)', borderRadius: 12, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Estado actual</span>
            <ExpiryBadge expiresAt={vin.expires_at} />
          </div>

          <div>
            <label className="label">Acción</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                { id: 'add',      label: '+ Sumar días'    },
                { id: 'subtract', label: '− Quitar días'   },
                { id: 'set',      label: '📅 Fecha exacta' },
                { id: 'clear',    label: '∞ Sin límite'    },
              ].map(opt => (
                <button key={opt.id} onClick={() => setAction(opt.id)}
                  style={{ padding: '9px 12px', borderRadius: 12, border: `1px solid ${action === opt.id ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: action === opt.id ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: action === opt.id ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.78rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          {(action === 'add' || action === 'subtract') && (
            <div>
              <label className="label">Días</label>
              <div style={{ display: 'flex', gap: 6, marginBottom: 8 }}>
                {[7, 15, 30, 60].map(d => (
                  <button key={d} onClick={() => setDays(d)}
                    style={{ padding: '6px 12px', borderRadius: 20, border: `1px solid ${days === d ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: days === d ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: days === d ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                    {d}d
                  </button>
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

          <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.12)', borderRadius: 10, padding: '9px 12px' }}>
            <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Vista previa: </span>
            <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#c4b5fd' }}>{preview()}</span>
          </div>

          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Modal agregar correo ─────────────────────────────────
function AddModal({ platforms, onDone, onClose }) {
  const [emailVal, setEmailVal]         = useState('')
  const [passVal, setPassVal]           = useState('')
  const [selPlatforms, setSelPlatforms] = useState([])
  const [duration, setDuration]         = useState(30)
  const [customDate, setCustomDate]     = useState('')
  const [saving, setSaving]             = useState(false)
  const [error, setError]               = useState('')
  const [imapHost, setImapHost]         = useState('')
  const [imapPort, setImapPort]         = useState('993')
  const [imapSsl, setImapSsl]           = useState(true)
  const [imapProtocol, setImapProtocol] = useState('imap')

  const domain      = emailVal.split('@')[1]?.toLowerCase() || ''
  const isKnown     = KNOWN_DOMAINS.includes(domain)
  const needsManual = domain && !isKnown
  // Mostrar secciones progresivamente
  const showServer   = needsManual                          // dominio custom → mostrar config servidor
  const showPlatVig  = domain && passVal.trim().length > 0  // hay correo+clave → mostrar plataformas y vigencia

  const toggle      = (id) => setSelPlatforms(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])
  const getExpiry   = () => duration === 0 ? customDate : addDays(duration)
  const handleProtocol = (proto) => {
    setImapProtocol(proto)
    setImapPort(proto === 'pop3' ? '995' : '993')
    setImapSsl(true)
  }

  const handleSubmit = async (e) => {
    e.preventDefault(); setSaving(true); setError('')
    try {
      const body = { email: emailVal.trim(), password: passVal.trim(), platforms: selPlatforms, expiresAt: getExpiry() }
      if (needsManual && imapHost) {
        body.imapHost = imapHost.trim(); body.imapPort = parseInt(imapPort) || 993
        body.imapSsl = imapSsl; body.imapProtocol = imapProtocol
      }
      const res  = await fetch(`${API}/emails`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error'); setSaving(false); return }
      onDone(emailVal.trim())
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  const PlatVigencia = () => (
    <>
      <div>
        <label className="label">Plataformas vinculadas</label>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {platforms.map(({ id, name, color }) => {
            const active = selPlatforms.includes(id)
            return (
              <button key={id} type="button" onClick={() => toggle(id)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 20, border: `1px solid ${active ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: active ? 'rgba(124,58,237,0.15)' : 'var(--input-bg)', color: active ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                <div style={{ width: 9, height: 9, borderRadius: 3, background: color }} />{name}{active && <Check size={11} />}
              </button>
            )
          })}
        </div>
        <p className="mono" style={{ margin: '6px 0 0', fontSize: '0.6rem', color: 'var(--text-muted)' }}>Vigencia inicial compartida — puedes ajustarla por plataforma después.</p>
      </div>
      <div>
        <label className="label">Vigencia de la cuenta</label>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 7 }}>
          {[{label:'7d',days:7},{label:'15d',days:15},{label:'30d',days:30},{label:'6m',days:180},{label:'Custom',days:0}].map(({ label, days }) => (
            <button key={label} type="button" onClick={() => setDuration(days)}
              style={{ padding: '9px 4px', borderRadius: 11, border: `1px solid ${duration === days ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: duration === days ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: duration === days ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4 }}>
              <Calendar size={10} />{label}
            </button>
          ))}
        </div>
        {duration === 0
          ? <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-field" style={{ marginTop: 8 }} required />
          : <p className="mono" style={{ margin: '6px 0 0', fontSize: '0.63rem', color: 'var(--text-muted)' }}>Vence el: <strong style={{ color: '#a78bfa' }}>{getExpiry()}</strong></p>
        }
      </div>
    </>
  )

  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Agregar correo</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {!domain ? 'Ingresa tus credenciales' : isKnown ? '✓ Dominio reconocido' : '⚙ Dominio personalizado — configura el servidor'}
            </p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <form onSubmit={handleSubmit} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}>
          <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

            {/* Siempre visible: correo + clave */}
            <div>
              <label className="label">Correo electrónico</label>
              <input type="text" value={emailVal} onChange={e => setEmailVal(e.target.value)}
                placeholder="correo@dominio.com" className="input-field" required />
            </div>
            <div>
              <label className="label">Contraseña / Clave de aplicación</label>
              <input type="password" value={passVal} onChange={e => setPassVal(e.target.value)}
                placeholder="Contraseña IMAP o clave de app" className="input-field" required />
              {domain && isKnown && (
                <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: '#86efac' }}>
                  ✓ Gmail, Outlook, Yahoo — configuración automática
                </p>
              )}
            </div>

            {/* Se expande automáticamente si es dominio custom */}
            {showServer && (
              <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.2)', borderRadius: 12, padding: 16, animation: 'fadeIn 0.2s ease' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <Settings size={14} color="#a78bfa" />
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#c4b5fd' }}>Configuración del servidor</span>
                  <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>Dominio: {domain}</span>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Protocolo</label>
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                    {['imap','pop3'].map(proto => (
                      <button key={proto} type="button" onClick={() => handleProtocol(proto)}
                        style={{ padding: 9, borderRadius: 10, border: `1px solid ${imapProtocol === proto ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: imapProtocol === proto ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: imapProtocol === proto ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'monospace' }}>
                        {proto.toUpperCase()}
                      </button>
                    ))}
                  </div>
                </div>
                <div style={{ marginBottom: 12 }}>
                  <label className="label">Servidor {imapProtocol.toUpperCase()}</label>
                  <input type="text" value={imapHost} onChange={e => setImapHost(e.target.value)}
                    placeholder={imapProtocol === 'pop3' ? `pop3.${domain}` : `imap.${domain}`}
                    className="input-field" />
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                  <div>
                    <label className="label">Puerto</label>
                    <input type="number" value={imapPort} onChange={e => setImapPort(e.target.value)} className="input-field" />
                    <p className="mono" style={{ margin: '3px 0 0', fontSize: '0.58rem', color: 'var(--text-muted)' }}>IMAP: 993 · POP3: 995</p>
                  </div>
                  <div>
                    <label className="label">Encriptación</label>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                      {[{label:'SSL/TLS',val:true},{label:'Sin SSL',val:false}].map(opt => (
                        <button key={String(opt.val)} type="button" onClick={() => setImapSsl(opt.val)}
                          style={{ padding: '7px 10px', borderRadius: 10, border: `1px solid ${imapSsl === opt.val ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: imapSsl === opt.val ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: imapSsl === opt.val ? '#c4b5fd' : 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Se expande cuando hay correo + clave listos */}
            {showPlatVig && (
              <div style={{ animation: 'fadeIn 0.2s ease' }}>
                <PlatVigencia />
              </div>
            )}

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5' }}>
                {error}
              </div>
            )}
          </div>
          <div className="divider" />
          <div className="modal-footer">
            <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn-primary" disabled={saving || !emailVal.trim() || !passVal.trim()}>
              {saving ? <><span className="spinner" /> Guardando...</> : <><Mail size={15} /> Guardar correo</>}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Modal gestión de plataformas (agregar/ver las del correo) ──
function ManagePlatformsModal({ email, allPlatforms, onDone, onClose }) {
  const currentVinPlatIds = new Set((email.vinculations || []).map(v => v.platform_id || v.platforms?.id))
  const available = allPlatforms.filter(p => !currentVinPlatIds.has(p.id))

  const [selected,   setSelected]   = useState([])
  const [duration,   setDuration]   = useState(30)
  const [customDate, setCustomDate] = useState('')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState('')

  const toggle = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const getExpiry = () => duration === 0 ? customDate : addDays(duration)

  const handleSave = async () => {
    if (selected.length === 0) return
    setSaving(true); setError('')
    try {
      // Crear una vinculation por cada plataforma seleccionada
      const results = await Promise.all(selected.map(platId =>
        fetch(`${API}/emails/${email.id}/vinculations`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ platform_id: platId, expires_at: getExpiry(), active: true })
        })
      ))
      const failed = results.filter(r => !r.ok)
      if (failed.length > 0) { setError('Algunas plataformas no se pudieron agregar'); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Gestionar plataformas</h3>
            <p className="mono" style={{ margin: '3px 0 0', fontSize: '0.68rem', color: 'var(--text-muted)' }}>{email.email}</p>
          </div>
          <button type="button" onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Plataformas actuales */}
          <div>
            <label className="label">Plataformas vinculadas actualmente</label>
            {(email.vinculations || []).length === 0 ? (
              <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>Ninguna</p>
            ) : (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 7 }}>
                {(email.vinculations || []).map(v => {
                  const p = allPlatforms.find(p => p.id === (v.platform_id || v.platforms?.id)) || v.platforms
                  if (!p) return null
                  return (
                    <div key={v.id} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '5px 10px', borderRadius: 20, background: 'var(--input-bg)', border: '1px solid var(--border)', fontSize: '0.78rem', fontWeight: 600, color: 'var(--text-secondary)' }}>
                      <div style={{ width: 7, height: 7, borderRadius: 2, background: p.color, flexShrink: 0 }} />
                      {p.name}
                      {!v.active && <span style={{ fontSize: '0.6rem', color: '#fbbf24' }}>· suspendida</span>}
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Agregar nuevas */}
          {available.length > 0 ? (
            <>
              <div>
                <label className="label">Agregar plataformas</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                  {available.map(p => {
                    const active = selected.includes(p.id)
                    return (
                      <button key={p.id} type="button" onClick={() => toggle(p.id)}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 20, border: `1px solid ${active ? 'rgba(139,92,246,0.5)' : 'var(--border)'}`, background: active ? 'rgba(139,92,246,0.15)' : 'var(--input-bg)', color: active ? 'var(--violet-bright)' : 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                        <div style={{ width: 8, height: 8, borderRadius: 2, background: p.color }} />{p.name}{active && <Check size={11} />}
                      </button>
                    )
                  })}
                </div>
              </div>

              {selected.length > 0 && (
                <div>
                  <label className="label">Vigencia para las nuevas</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 7 }}>
                    {[{l:'7d',d:7},{l:'15d',d:15},{l:'30d',d:30},{l:'6m',d:180},{l:'∞',d:-1}].map(({ l, d }) => (
                      <button key={l} type="button" onClick={() => setDuration(d === -1 ? null : d)}
                        style={{ padding: '8px 4px', borderRadius: 10, border: `1px solid ${duration === (d === -1 ? null : d) ? 'rgba(139,92,246,0.4)' : 'var(--border)'}`, background: duration === (d === -1 ? null : d) ? 'rgba(139,92,246,0.12)' : 'var(--input-bg)', color: duration === (d === -1 ? null : d) ? 'var(--violet-bright)' : 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                        {l}
                      </button>
                    ))}
                  </div>
                  {duration === 0 && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-field" style={{ marginTop: 8 }} />}
                  {duration && duration > 0 && <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>Vence el: <strong style={{ color: 'var(--violet-light)' }}>{addDays(duration)}</strong></p>}
                </div>
              )}
            </>
          ) : (
            <div style={{ padding: '14px 16px', borderRadius: 12, background: 'var(--input-bg)', border: '1px solid var(--border)', fontSize: '0.82rem', color: 'var(--text-muted)', textAlign: 'center' }}>
              Este correo ya tiene todas las plataformas disponibles vinculadas
            </div>
          )}

          {error && <div style={{ background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger-border)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: 'var(--color-danger)' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button type="button" className="btn-ghost" onClick={onClose}>Cerrar</button>
          {selected.length > 0 && (
            <button type="button" className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <><span className="spinner" /> Guardando...</> : <><Plus size={15} /> Agregar {selected.length} plataforma{selected.length > 1 ? 's' : ''}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Página principal ─────────────────────────────────────
export default function Emails() {
  const { user } = useAuth()
  const isAdmin  = user?.role === 'admin'

  const [emails,     setEmails]     = useState([])
  const [platforms,  setPlatforms]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showAdd,    setShowAdd]    = useState(false)
  const [confirmId,  setConfirmId]  = useState(null)
  const [editVin,    setEditVin]    = useState(null)  // { emailId, vin, platformName }
  const [toast,      setToast]      = useState(null)
  const [toggling,   setToggling]   = useState(null)  // vinId en proceso
  const [managePlat, setManagePlat] = useState(null)  // { email } — modal gestión plataformas
  const [search, setSearch]         = useState('')

  const showToast = (msg, type = 'success') => { setToast({ msg, type }); setTimeout(() => setToast(null), 3500) }

  const load = async () => {
    try {
      const [eRes, pRes] = await Promise.all([
        fetch(`${API}/emails`,    { headers: authHeaders() }),
        fetch(`${API}/platforms`, { headers: authHeaders() }),
      ])
      const [eData, pData] = await Promise.all([eRes.json(), pRes.json()])
      if (Array.isArray(eData)) setEmails(eData)
      if (Array.isArray(pData)) setPlatforms(pData)
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleDelete = async () => {
    try {
      const res = await fetch(`${API}/emails/${confirmId}`, { method: 'DELETE', headers: authHeaders() })
      if (res.ok) { showToast('Correo eliminado', 'error'); load() }
    } catch { /* ignore */ }
    setConfirmId(null)
  }

  const handleToggle = async (emailId, vinId, currentActive) => {
    setToggling(vinId)
    try {
      const res  = await fetch(`${API}/emails/${emailId}/vinculations/${vinId}/toggle`, { method: 'PATCH', headers: authHeaders() })
      const data = await res.json()
      if (res.ok) { showToast(`Plataforma ${data.active ? 'activada' : 'suspendida'}`); load() }
      else showToast(data.message || 'Error', 'error')
    } catch { showToast('Error de conexión', 'error') }
    setToggling(null)
  }

  const handleRemoveVin = async (emailId, vinId, platName) => {
    if (!window.confirm(`¿Eliminar ${platName} de este correo?`)) return
    try {
      const res = await fetch(`${API}/emails/${emailId}/vinculations/${vinId}`, { method: 'DELETE', headers: authHeaders() })
      if (res.ok) { showToast(`${platName} eliminada`); load() }
      else { const d = await res.json(); showToast(d.message || 'Error', 'error') }
    } catch { showToast('Error de conexión', 'error') }
  }

  // Admin solo puede editar/eliminar sus propios correos
  const canEdit = (email) => isAdmin ? email.user_id === user.id : true
  const filtered = emails.filter(e =>
  e.email.toLowerCase().includes(search.toLowerCase())
)

  return (
    <div style={{ maxWidth: 920 }}>
      {/* Header */}
      <div className="anim-fade-up" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>GESTIÓN · CORREOS</p>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>
            {isAdmin ? 'Todos los correos' : 'Mis correos'}
          </h1>
          {isAdmin && <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Vista admin — puedes editar solo tus propios correos</p>}
        </div>
        <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={17} strokeWidth={2.5} /> Agregar correo</button>
      </div>


{/* Buscador */}
{!loading && emails.length > 0 && (
  <div className="anim-fade-up-1" style={{ position: 'relative', marginBottom: 16 }}>
    <Search size={15} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
    <input
      value={search} onChange={e => setSearch(e.target.value)}
      placeholder="Buscar por correo..."
      className="input-field" style={{ paddingLeft: 40 }}
    />
  </div>
)}
      {/* Stats */}
      {!loading && emails.length > 0 && (
        <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Total correos',       value: emails.length,                                                                           color: '#a78bfa', icon: <Mail size={17} color="#a78bfa" /> },
            { label: 'Plataformas activas', value: emails.reduce((s,e) => s + (e.vinculations||[]).filter(v=>v.active).length, 0),          color: '#86efac', icon: <Check size={17} color="#86efac" /> },
            { label: 'Por vencer (≤7d)',    value: emails.reduce((s,e) => s + (e.vinculations||[]).filter(v=>{ const dl=daysLeft(v.expires_at); return dl!==null && dl>=0 && dl<=7 }).length, 0), color: '#fbbf24', icon: <Clock size={17} color="#fbbf24" /> },
          ].map(s => (
            <div key={s.label} style={{ background: `${s.color}15`, border: `1px solid ${s.color}30`, borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{s.icon}</div>
              <div>
                <div style={{ fontSize: '1.5rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>{s.label}</div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Lista */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 32, height: 32, borderWidth: 3, display: 'inline-block' }} /></div>
      ): filtered.length === 0 ? (
        <div className="card anim-fade-up-1" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <Mail size={28} color="rgba(167,139,250,0.5)" />
          </div>
          {search ? 'Sin resultados para tu búsqueda' : 'Sin correos registrados'}
          <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Sin correos registrados</h3>
          <p style={{ margin: '0 0 24px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Agrega tu primer correo para empezar</p>
          <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Agregar correo</button>
        </div>
      ) : (
        <div className="anim-fade-up-1" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(email => {
            const vins     = email.vinculations || []
            const editable = canEdit(email)
            const protocol = email.imap_protocol?.toUpperCase() || (email.imap_host ? 'CUSTOM' : null)

            return (
              <div key={email.id} className="card" style={{ padding: '18px 20px' }}>
                {/* Cabecera correo */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: vins.length > 0 ? 14 : 0, flexWrap: 'wrap' }}>
                  <div style={{ width: 42, height: 42, borderRadius: 12, background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Mail size={18} color="#a78bfa" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email.email}</p>
                      {protocol && (
                        <span className="mono" style={{ fontSize: '0.58rem', fontWeight: 700, padding: '2px 6px', borderRadius: 6, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', color: '#a78bfa', flexShrink: 0 }}>
                          {protocol}
                        </span>
                      )}
                    </div>
                    {isAdmin && email.users && (
                      <p style={{ margin: '2px 0 0', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
                        👤 {email.users?.name || email.users?.email}
                        {!editable && <span style={{ marginLeft: 6, color: 'rgba(251,191,36,0.7)', fontSize: '0.62rem' }}>· solo lectura</span>}
                      </p>
                    )}
                    {vins.length === 0 && <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>Sin plataformas vinculadas</p>}
                  </div>

                  {/* Acciones del correo */}
                  <div style={{ display: 'flex', gap: 6, flexShrink: 0, alignItems: 'center' }}>
                    {editable && (
                      <>
                        <button onClick={() => setManagePlat({ email })} title="Gestionar plataformas"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '6px 11px', borderRadius: 20, border: '1px solid rgba(139,92,246,0.3)', background: 'rgba(139,92,246,0.08)', color: 'var(--violet-light)', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}
                          onMouseEnter={e => e.currentTarget.style.background = 'rgba(139,92,246,0.16)'}
                          onMouseLeave={e => e.currentTarget.style.background = 'rgba(139,92,246,0.08)'}>
                          <Plus size={11} /> Plataforma
                        </button>
                        <button onClick={() => setConfirmId(email.id)} title="Eliminar correo"
                          style={{ width: 34, height: 34, borderRadius: 9, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.2)'; e.currentTarget.style.color = '#f87171' }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                          <Trash2 size={14} />
                        </button>
                      </>
                    )}
                  </div>
                </div>

                {/* Plataformas — una fila por vinculación */}
                {vins.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {vins.map(v => {
                      const platName = v.platforms?.name || 'Plataforma'
                      const platColor = v.platforms?.color || '#7c3aed'
                      const suspended = !v.active
                      const dl = daysLeft(v.expires_at)
                      const expired = v.expires_at && dl < 0

                      return (
                        <div key={v.id} style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, background: suspended ? 'rgba(255,255,255,0.02)' : expired ? 'rgba(239,68,68,0.04)' : 'var(--input-bg)', border: `1px solid ${suspended ? 'rgba(255,255,255,0.06)' : expired ? 'rgba(239,68,68,0.15)' : 'var(--border)'}`, flexWrap: 'wrap', opacity: suspended ? 0.55 : 1 }}>

                          {/* Indicador plataforma */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 100 }}>
                            <div style={{ width: 28, height: 28, borderRadius: 8, background: platColor, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              <span style={{ color: 'white', fontWeight: 800, fontSize: '0.7rem' }}>{platName[0]}</span>
                            </div>
                            <div>
                              <span style={{ fontSize: '0.82rem', fontWeight: 700, color: suspended ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: suspended ? 'line-through' : 'none' }}>{platName}</span>
                              {suspended && <span style={{ marginLeft: 7, fontSize: '0.62rem', color: '#fbbf24', fontWeight: 600 }}>Suspendida</span>}
                            </div>
                          </div>

                          {/* Vigencia */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
                            <ExpiryBadge expiresAt={v.expires_at} small />
                          </div>

                          {/* Acciones por plataforma — solo si puede editar */}
                          {editable && (
                            <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                              {/* Editar vigencia */}
                              <button onClick={() => setEditVin({ emailId: email.id, vin: v, platformName: platName })} title="Editar vigencia"
                                style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.1)'; e.currentTarget.style.color = '#a78bfa' }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                                <Clock size={13} />
                              </button>

                              {/* Suspender/Activar */}
                              <button onClick={() => handleToggle(email.id, v.id, v.active)} disabled={toggling === v.id} title={suspended ? 'Activar' : 'Suspender'}
                                style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = suspended ? 'rgba(34,197,94,0.1)' : 'rgba(251,191,36,0.1)'; e.currentTarget.style.color = suspended ? '#86efac' : '#fbbf24' }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                                {toggling === v.id
                                  ? <span className="spinner" style={{ width: 11, height: 11, borderWidth: 2 }} />
                                  : suspended ? <PlayCircle size={13} /> : <PauseCircle size={13} />
                                }
                              </button>

                              {/* Eliminar plataforma */}
                              <button onClick={() => handleRemoveVin(email.id, v.id, platName)} title="Eliminar plataforma"
                                style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                                onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.color = '#f87171' }}
                                onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                                <X size={13} />
                              </button>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showAdd    && <AddModal platforms={platforms} onDone={(addr) => { setShowAdd(false); showToast(`Correo ${addr} registrado`); load() }} onClose={() => setShowAdd(false)} />}
      {confirmId  && <ConfirmModal email={emails.find(e => e.id === confirmId)?.email} onConfirm={handleDelete} onCancel={() => setConfirmId(null)} />}
      {editVin    && <VinExpiryModal emailId={editVin.emailId} vin={editVin.vin} platformName={editVin.platformName} onDone={() => { setEditVin(null); showToast('Vigencia actualizada'); load() }} onClose={() => setEditVin(null)} />}
      {managePlat && <ManagePlatformsModal email={managePlat.email} allPlatforms={platforms} onDone={() => { setManagePlat(null); showToast('Plataformas actualizadas'); load() }} onClose={() => setManagePlat(null)} />}
      {toast      && <Toast msg={toast.msg} type={toast.type} onClose={() => setToast(null)} />}
    </div>
  )
}