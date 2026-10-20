import { useState, useEffect } from 'react'
import { Plus, Trash2, X, Check, Mail, Shield, Search , ChevronDown, Ticket, Clock, Calendar, PlusCircle, MinusCircle, Settings } from 'lucide-react'
import { useAuth } from '../context/useAuth'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}
function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit' })
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}
function addDaysFromNow(days) {
  const d = new Date(); d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
}
function addDaysFromBase(base, days) {
  const d = base && new Date(base) > new Date() ? new Date(base) : new Date()
  d.setDate(d.getDate() + days)
  return d.toISOString().split('T')[0]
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

// ── Modal editar vigencia ────────────────────────────────
function ExpiryModal({ assignment, onDone, onClose }) {
  const [action, setAction] = useState('add')
  const [days,   setDays]   = useState(30)
  const [custom, setCustom] = useState('')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const preview = () => {
    if (action === 'clear') return 'Sin fecha de vencimiento'
    if (action === 'set')   return custom ? `Vence el ${custom}` : 'Elige una fecha'
    if (action === 'add')   return days ? `Vence el ${addDaysFromBase(assignment.expires_at, days)}` : '—'
    if (action === 'subtract') {
      if (!assignment.expires_at) return 'Sin fecha base'
      const b = new Date(assignment.expires_at); b.setDate(b.getDate() - (days || 0))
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
      const res  = await fetch(`${API}/assignments/${assignment.id}/expiry`, {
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
              {assignment.emails?.email} · <span style={{ color: assignment.platform?.color }}>{assignment.platform?.name}</span>
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

          <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.15)', borderRadius: 12, padding: '10px 14px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Estado actual</span>
            <ExpiryBadge expiresAt={assignment.expires_at} />
          </div>

          <div>
            <label className="label">Acción</label>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
              {[
                { id: 'add',      label: '+ Sumar días'   },
                { id: 'subtract', label: '− Quitar días'  },
                { id: 'set',      label: '📅 Fecha exacta' },
                { id: 'clear',    label: '∞ Sin límite'   },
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

// ── Modal nueva asignación ───────────────────────────────
function AssignModal({ emails, inviteCodes, platforms, onDone, onClose, isProveedor }) {
  const [emailId,      setEmailId]      = useState('')
  const [inviteCodeId, setInviteCodeId] = useState('')
  // selPlatforms = [{ id, duration, customDate }]
  const [selPlatforms, setSelPlatforms] = useState([])
  const [globalDur,    setGlobalDur]    = useState(30)
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState('')

  const email = emails.find(e => e.id === emailId)

  // Plataformas disponibles para el correo seleccionado
  const linkedPlatforms = (() => {
    if (!email) return []
    const vins = email.vinculations || []
    if (!vins.length) return platforms
    const now  = new Date()
    const seen = new Set(); const result = []
    vins.forEach(v => {
      // Excluir vinculations vencidas
      if (v.expires_at && new Date(v.expires_at) < now) return
      if (v.active === false) return
      const p = (v.platforms && v.platforms.id) ? v.platforms : platforms.find(x => x.id === v.platform_id)
      if (p?.id && !seen.has(p.id)) { seen.add(p.id); result.push(p) }
    })
    return result.length ? result : []
  })()

  // Tipos de código disponibles por plataforma
  const PLATFORM_TYPES = {
    'netflix':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }, { id: 'travel', label: 'Modo viaje' }, { id: 'home', label: 'Actualizar hogar' }, { id: 'account', label: 'Código de 6 dígitos', sensitive: true }],
    'disney+':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'travel', label: 'Modo viaje' }],
    'hbo max':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    'crunchyroll':    [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    'amazon prime':   [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    'chatgpt':        [{ id: 'login', label: 'Inicio de sesión' }],
    'universal plus': [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    'spotify':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    'paramount+':     [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
    '_default':       [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  }
  const getTypesForPlat = (platName) => {
    const key = (platName || '').toLowerCase().trim()
    return PLATFORM_TYPES[key] || PLATFORM_TYPES['_default']
  }

  const isSelected   = id => selPlatforms.some(p => p.id === id)
  const togglePlat   = id => {
    if (isSelected(id)) setSelPlatforms(s => s.filter(p => p.id !== id))
    else {
      const platName = linkedPlatforms.find(p => p.id === id)?.name || ''
      const allTypes = getTypesForPlat(platName).map(t => t.id)
      setSelPlatforms(s => [...s, { id, duration: globalDur, customDate: '', allowedTypes: allTypes }])
    }
  }
  const updatePlat   = (id, key, val) => setSelPlatforms(s => s.map(p => p.id === id ? { ...p, [key]: val } : p))
  const toggleType   = (platId, typeId) => setSelPlatforms(s => s.map(p => {
    if (p.id !== platId) return p
    const current = p.allowedTypes || []
    const updated = current.includes(typeId) ? current.filter(t => t !== typeId) : [...current, typeId]
    return { ...p, allowedTypes: updated.length > 0 ? updated : current } // no permitir dejar vacío
  }))
  const getExpiryFor = p => {
    if (p.duration === null) return null
    if (p.duration === 0)   return p.customDate || null
    return addDaysFromNow(p.duration)
  }

  const handleSubmit = async () => {
    if (!emailId || !inviteCodeId) return setError('Selecciona correo y código')
    if (!selPlatforms.length)      return setError('Selecciona al menos una plataforma')
    setSaving(true); setError('')
    try {
      for (const plat of selPlatforms) {
        const res  = await fetch(`${API}/assignments`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ emailId, inviteCodeId, platformId: plat.id, expiresAt: getExpiryFor(plat), allowedTypes: plat.allowedTypes || null }),
        })
        const data = await res.json()
        if (!res.ok) { setError(data.message || 'Error'); setSaving(false); return }
      }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <div className="overlay">
      <div className="modal">
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Nueva asignación</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Cada plataforma tiene su propia vigencia independiente</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {/* Correo */}
          <div>
            <label className="label">Correo</label>
            <div style={{ position: 'relative' }}>
              <select value={emailId} onChange={e => { setEmailId(e.target.value); setSelPlatforms([]) }}
                className="input-field" style={{ appearance: 'none', paddingRight: 40, cursor: 'pointer' }}>
                <option value="">Selecciona un correo</option>
                {emails.map(e => <option key={e.id} value={e.id}>{e.email}</option>)}
              </select>
              <ChevronDown size={16} style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
            </div>
          </div>

          {/* Código distribuidor */}
          <div>
            <label className="label">Distribuidor</label>
            {inviteCodes.length === 0 ? (
              <div style={{ padding: '12px 16px', borderRadius: 14, background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', fontSize: '0.82rem', color: '#fbbf24' }}>
                No tienes códigos creados.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7, maxHeight: 180, overflowY: 'auto' }}>
                {inviteCodes.map(ic => (
                  <button key={ic.id} type="button" onClick={() => setInviteCodeId(ic.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 12, border: `1px solid ${inviteCodeId === ic.id ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: inviteCodeId === ic.id ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', cursor: 'pointer', textAlign: 'left', fontFamily: 'Outfit, sans-serif' }}>
                    <Ticket size={14} color={inviteCodeId === ic.id ? '#a78bfa' : 'var(--text-muted)'} />
                    <div style={{ flex: 1 }}>
                      <div className="mono" style={{ fontSize: '0.85rem', fontWeight: 800, color: inviteCodeId === ic.id ? '#c4b5fd' : 'var(--text-primary)' }}>{ic.code}</div>
                      {ic.label && <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{ic.label}</div>}
                    </div>
                    {inviteCodeId === ic.id && <Check size={14} color="#a78bfa" />}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Vigencia global por defecto */}
          {emailId && (
            <div>
              <label className="label">Vigencia por defecto</label>
              <div style={{ display: 'flex', gap: 7, flexWrap: 'wrap' }}>
                {[{l:'15d',d:15},{l:'30d',d:30},{l:'60d',d:60},{l:'∞',d:null}].map(({ l, d }) => (
                  <button key={l} type="button" onClick={() => { setGlobalDur(d); setSelPlatforms(s => s.map(p => ({ ...p, duration: d, customDate: '' }))) }}
                    style={{ display: 'flex', alignItems: 'center', gap: 5, padding: '7px 13px', borderRadius: 20, border: `1px solid ${globalDur === d ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: globalDur === d ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', color: globalDur === d ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.76rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                    <Calendar size={11} />{l}
                  </button>
                ))}
              </div>
              <p style={{ margin: '4px 0 0', fontSize: '0.67rem', color: 'var(--text-muted)' }}>Personaliza cada plataforma individualmente abajo</p>
            </div>
          )}

          {/* Plataformas con vigencia independiente */}
          {emailId && (
            <div>
              <label className="label">Plataformas</label>
              {linkedPlatforms.length === 0
                ? <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Sin plataformas vinculadas a este correo</p>
                : (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    {linkedPlatforms.map(p => {
                      const active  = isSelected(p.id)
                      const platCfg = selPlatforms.find(s => s.id === p.id)
                      return (
                        <div key={p.id} style={{ borderRadius: 12, border: `1px solid ${active ? 'rgba(124,58,237,0.35)' : 'var(--border)'}`, background: active ? 'rgba(124,58,237,0.05)' : 'var(--input-bg)', overflow: 'hidden' }}>
                          <button type="button" onClick={() => togglePlat(p.id)}
                            style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', width: '100%', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                            <div style={{ width: 10, height: 10, borderRadius: 3, background: p.color, flexShrink: 0 }} />
                            <span style={{ fontSize: '0.85rem', fontWeight: 700, color: active ? '#c4b5fd' : 'var(--text-primary)', flex: 1, textAlign: 'left' }}>{p.name}</span>
                            <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${active ? '#7c3aed' : 'var(--border)'}`, background: active ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                              {active && <Check size={11} color="white" />}
                            </div>
                          </button>
                          {active && platCfg && (
                            <div style={{ padding: '0 14px 12px', borderTop: '1px solid rgba(124,58,237,0.12)' }}>
                              {/* Tipos de código permitidos */}
                              <p style={{ margin: '8px 0 6px', fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Tipos de código permitidos</p>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 10 }}>
{getTypesForPlat(p.name).map(t => {
  const isAllowed   = (platCfg.allowedTypes || []).includes(t.id)
  const isSensitive = t.sensitive
  return (
    <div key={t.id} style={{ display: 'flex', flexDirection: 'column', gap: 0 }}>
      <button type="button" onClick={() => toggleType(p.id, t.id)}
        style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: isSensitive && isAllowed ? '20px 20px 0 0' : 20, border: `1px solid ${isSensitive ? (isAllowed ? 'rgba(251,191,36,0.5)' : 'rgba(251,191,36,0.25)') : isAllowed ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: isSensitive ? (isAllowed ? 'rgba(251,191,36,0.12)' : 'rgba(251,191,36,0.04)') : isAllowed ? 'rgba(124,58,237,0.15)' : 'transparent', color: isSensitive ? (isAllowed ? '#fbbf24' : 'rgba(251,191,36,0.6)') : isAllowed ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
        {t.label}
      </button>
      {isSensitive && isAllowed && (
        <div style={{ padding: '5px 10px 6px', borderRadius: '0 0 8px 8px', background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', borderTop: 'none', fontSize: '0.65rem', color: '#fbbf24', lineHeight: 1.4 }}>
          ⚠ Código sensible — puede usarse para cambiar el correo de la cuenta y cerrar sesiones.
        </div>
      )}
    </div>
  )
})}
                              </div>
                              <p style={{ margin: '0 0 8px', fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Vigencia para {p.name}</p>
                              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                                {[{l:'7d',d:7},{l:'15d',d:15},{l:'30d',d:30},{l:'60d',d:60},{l:'∞',d:null},{l:'Fecha',d:0}].map(({ l, d }) => (
                                  <button key={l} type="button" onClick={() => updatePlat(p.id, 'duration', d)}
                                    style={{ padding: '5px 10px', borderRadius: 20, border: `1px solid ${platCfg.duration === d ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: platCfg.duration === d ? 'rgba(124,58,237,0.15)' : 'transparent', color: platCfg.duration === d ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                                    {l}
                                  </button>
                                ))}
                              </div>
                              {platCfg.duration === 0 && (
                                <input type="date" value={platCfg.customDate} onChange={e => updatePlat(p.id, 'customDate', e.target.value)} className="input-field" style={{ marginTop: 8, fontSize: '0.8rem' }} />
                              )}
                              {platCfg.duration > 0 && (
                                <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>Vence: <strong style={{ color: '#a78bfa' }}>{addDaysFromNow(platCfg.duration)}</strong></p>
                              )}
                              {platCfg.duration === null && (
                                <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>Sin fecha de vencimiento</p>
                              )}
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
            </div>
          )}

          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSubmit} disabled={saving || !emailId || !inviteCodeId}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Crear asignación</>}
          </button>
        </div>
      </div>
    </div>
  )
}

// ── Página principal ─────────────────────────────────────
// ── Modal agregar plataforma a asignación existente ─────
// Tipos disponibles por plataforma — compartido entre modales
const PLAT_TYPES = {
  'netflix':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }, { id: 'travel', label: 'Modo viaje' }, { id: 'home', label: 'Actualizar hogar' }, { id: 'account', label: 'Código de 6 dígitos', sensitive: true }],
  'disney+':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'travel', label: 'Modo viaje' }],
  'hbo max':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  'crunchyroll':    [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  'amazon prime':   [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  'chatgpt':        [{ id: 'login', label: 'Inicio de sesión' }],
  'universal plus': [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  'spotify':        [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  'paramount+':     [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
  '_default':       [{ id: 'login', label: 'Inicio de sesión' }, { id: 'reset', label: 'Restablecer contraseña' }],
}
const getPlatTypes = (name) => PLAT_TYPES[(name || '').toLowerCase().trim()] || PLAT_TYPES['_default']

function AddPlatformModal({ emailId, inviteCodeId, emailAddr, distLabel, allPlatforms, existingPlatIds, onDone, onClose, isProveedor  }) {
  const available  = allPlatforms.filter(p => !existingPlatIds.includes(p.id))
  // selected = [{ id, allowedTypes: [] }]
  const [selected,   setSelected]   = useState([])
  const [duration,   setDuration]   = useState(30)
  const [customDate, setCustomDate] = useState('')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState('')

  const isSelected  = id => selected.some(s => s.id === id)
  const toggle      = id => {
    if (isSelected(id)) setSelected(s => s.filter(x => x.id !== id))
    else {
      const platName = available.find(p => p.id === id)?.name || ''
      const allTypes = getPlatTypes(platName).map(t => t.id)
      setSelected(s => [...s, { id, allowedTypes: allTypes }])
    }
  }
  const toggleType  = (platId, typeId) => setSelected(s => s.map(p => {
    if (p.id !== platId) return p
    const cur = p.allowedTypes || []
    const upd = cur.includes(typeId) ? cur.filter(t => t !== typeId) : [...cur, typeId]
    return { ...p, allowedTypes: upd.length > 0 ? upd : cur }
  }))
  const addDaysL = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0] }
  const getExpiry = () => duration === null ? null : duration === 0 ? customDate : addDaysL(duration)

  const handleSave = async () => {
    if (!selected.length) return
    setSaving(true); setError('')
    try {
      const results = await Promise.all(selected.map(s =>
        fetch(`${API}/assignments`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ emailId, inviteCodeId, platformId: s.id, expiresAt: getExpiry(), allowedTypes: s.allowedTypes || null })
        })
      ))
      const failed = results.filter(r => !r.ok)
      if (failed.length) { setError('Algunas plataformas no se pudieron agregar'); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Agregar plataformas</h3>
            <p className="mono" style={{ margin: '3px 0 0', fontSize: '0.68rem', color: 'var(--text-muted)' }}>
              {emailAddr} → <span style={{ color: 'var(--violet-light)' }}>{distLabel}</span>
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>

          {available.length === 0 ? (
            <div style={{ padding: '20px', textAlign: 'center', fontSize: '0.82rem', color: 'var(--text-muted)', background: 'var(--input-bg)', borderRadius: 12, border: '1px solid var(--border)' }}>
              Este distribuidor ya tiene acceso a todas las plataformas disponibles para este correo
            </div>
          ) : (
            <>
              <div>
                <label className="label">Plataformas a agregar</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {available.map(p => {
                    const active  = isSelected(p.id)
                    const selCfg  = selected.find(s => s.id === p.id)
                    const types   = getPlatTypes(p.name)
                    return (
                      <div key={p.id} style={{ borderRadius: 12, border: `1px solid ${active ? 'rgba(139,92,246,0.35)' : 'var(--border)'}`, background: active ? 'rgba(139,92,246,0.05)' : 'var(--input-bg)', overflow: 'hidden' }}>
                        <button type="button" onClick={() => toggle(p.id)}
                          style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', width: '100%', background: 'none', border: 'none', cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                          <div style={{ width: 10, height: 10, borderRadius: 3, background: p.color, flexShrink: 0 }} />
                          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: active ? '#c4b5fd' : 'var(--text-primary)', flex: 1, textAlign: 'left' }}>{p.name}</span>
                          <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${active ? '#7c3aed' : 'var(--border)'}`, background: active ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {active && <Check size={11} color="white" />}
                          </div>
                        </button>
                        {active && selCfg && (
                          <div style={{ padding: '0 14px 12px', borderTop: '1px solid rgba(139,92,246,0.12)' }}>
                            <p style={{ margin: '8px 0 6px', fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Tipos de código permitidos</p>
                            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
{types.map(t => {
  const on          = (selCfg.allowedTypes || []).includes(t.id)
  const isSensitive = t.sensitive
  return (
    <div key={t.id} style={{ display: 'flex', flexDirection: 'column' }}>
      <button type="button" onClick={() => toggleType(p.id, t.id)}
        style={{ padding: '5px 11px', borderRadius: isSensitive && on ? '20px 20px 0 0' : 20, border: `1px solid ${isSensitive ? (on ? 'rgba(251,191,36,0.5)' : 'rgba(251,191,36,0.25)') : on ? 'rgba(139,92,246,0.5)' : 'var(--border)'}`, background: isSensitive ? (on ? 'rgba(251,191,36,0.12)' : 'rgba(251,191,36,0.04)') : on ? 'rgba(139,92,246,0.15)' : 'transparent', color: isSensitive ? (on ? '#fbbf24' : 'rgba(251,191,36,0.6)') : on ? 'var(--violet-bright)' : 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
        {t.label}
      </button>
{isSensitive && on && isProveedor && (
  <div style={{ padding: '8px 14px 10px', borderRadius: '0 0 12px 12px', background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', borderTop: 'none', fontSize: '0.72rem', color: '#fbbf24', lineHeight: 1.5 }}>
    ⚠ <strong>Atención:</strong> este código de 6 dígitos puede usarse para cambiar el correo de la cuenta y cerrar todas las sesiones activas. Habilítalo solo si confías plenamente en este distribuidor.
  </div>
)}
    </div>
  )
})}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              </div>

              {selected.length > 0 && (
                <div>
                  <label className="label">Vigencia</label>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5,1fr)', gap: 7 }}>
                    {[{l:'7d',d:7},{l:'15d',d:15},{l:'30d',d:30},{l:'6m',d:180},{l:'∞',d:null}].map(({ l, d }) => (
                      <button key={l} type="button" onClick={() => setDuration(d)}
                        style={{ padding: '8px 4px', borderRadius: 10, border: `1px solid ${duration === d ? 'rgba(139,92,246,0.4)' : 'var(--border)'}`, background: duration === d ? 'rgba(139,92,246,0.12)' : 'var(--input-bg)', color: duration === d ? 'var(--violet-bright)' : 'var(--text-secondary)', fontSize: '0.75rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                        {l}
                      </button>
                    ))}
                  </div>
                  {duration === 0 && <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-field" style={{ marginTop: 8 }} />}
                  {duration && duration > 0 && <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>Vence el: <strong style={{ color: 'var(--violet-light)' }}>{addDaysL(duration)}</strong></p>}
                  {duration === null && <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>Sin fecha de vencimiento</p>}
                </div>
              )}
            </>
          )}

          {error && <div style={{ background: 'var(--color-danger-bg)', border: '1px solid var(--color-danger-border)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: 'var(--color-danger)' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          {selected.length > 0 && available.length > 0 && (
            <button className="btn-primary" onClick={handleSave} disabled={saving}>
              {saving ? <><span className="spinner" /> Guardando...</> : <><Plus size={15} /> Agregar {selected.length} plataforma{selected.length > 1 ? 's' : ''}</>}
            </button>
          )}
        </div>
      </div>
    </div>
  )
}


// ── Modal editar tipos permitidos ───────────────────────
function EditTypesModal({ assignment, onDone, onClose }) {
  const { user } = useAuth()
  const isProveedor = user?.role === 'proveedor' || user?.role === 'admin'
  const platName   = assignment.platform?.name || ''
  const types      = getPlatTypes(platName)
  const [allowed, setAllowed] = useState(assignment.allowed_types || types.map(t => t.id))
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')

  const toggle = (id) => {
    if (allowed.includes(id)) {
      if (allowed.length <= 1) return // no dejar vacío
      setAllowed(a => a.filter(t => t !== id))
    } else {
      setAllowed(a => [...a, id])
    }
  }

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      const res  = await fetch(`${API}/assignments/${assignment.id}/types`, {
        method: 'PATCH', headers: authHeaders(),
        body: JSON.stringify({ allowedTypes: allowed }),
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
            <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--text-primary)' }}>Tipos de código</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
              {assignment.emails?.email} · <span style={{ color: assignment.platform?.color }}>{platName}</span>
            </p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          <p style={{ margin: 0, fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
            Selecciona qué tipos de código puede solicitar el distribuidor para esta plataforma.
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
{types.map(t => {
  const on = allowed.includes(t.id)
  const isSensitive = t.sensitive
  return (
    <div key={t.id}>
      <button type="button" onClick={() => toggle(t.id)}
        style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', width: '100%', borderRadius: isSensitive && on ? '12px 12px 0 0' : 12, border: `1px solid ${isSensitive ? (on ? 'rgba(251,191,36,0.5)' : 'rgba(251,191,36,0.2)') : on ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: isSensitive ? (on ? 'rgba(251,191,36,0.08)' : 'rgba(251,191,36,0.04)') : on ? 'rgba(124,58,237,0.08)' : 'var(--input-bg)', cursor: 'pointer', fontFamily: 'Outfit, sans-serif', textAlign: 'left' }}>
        <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${isSensitive ? (on ? '#fbbf24' : 'rgba(251,191,36,0.4)') : on ? '#7c3aed' : 'var(--border)'}`, background: isSensitive ? (on ? '#fbbf24' : 'transparent') : on ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
          {on && <Check size={11} color={isSensitive ? '#09090b' : 'white'} />}
        </div>
        <span style={{ fontSize: '0.84rem', fontWeight: 600, color: isSensitive ? (on ? '#fbbf24' : 'rgba(251,191,36,0.7)') : on ? '#c4b5fd' : 'var(--text-primary)', flex: 1 }}>{t.label}</span>
      </button>
{isSensitive && on && isProveedor && (
  <div style={{ padding: '8px 14px 10px', borderRadius: '0 0 12px 12px', background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', borderTop: 'none', fontSize: '0.72rem', color: '#fbbf24', lineHeight: 1.5 }}>
    ⚠ <strong>Atención:</strong> este código de 6 dígitos puede usarse para cambiar el correo de la cuenta y cerrar todas las sesiones activas. Habilítalo solo si confías plenamente en este distribuidor.
  </div>
)}
    </div>
  )
})}
          </div>
          {allowed.length === 0 && <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--color-danger)' }}>Debe haber al menos un tipo permitido.</p>}
          {error && <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5' }}>{error}</div>}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={handleSave} disabled={saving || allowed.length === 0}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
          </button>
        </div>
      </div>
    </div>
  )
}

export default function Assignments() {
  const { user }    = useAuth()
  const isAdmin     = user?.role === 'admin'
  const isProveedor = user?.role === 'proveedor'

  const [assignments, setAssignments] = useState([])
  const [emails,      setEmails]      = useState([])
  const [inviteCodes, setInviteCodes] = useState([])
  const [platforms,   setPlatforms]   = useState([])
  const [loading,     setLoading]     = useState(true)
  const [showAdd,     setShowAdd]     = useState(false)
  const [editExpiry,  setEditExpiry]  = useState(null)
  const [editTypes,   setEditTypes]   = useState(null)
  const [deleting,    setDeleting]    = useState(null)
  const [addPlatModal, setAddPlatModal] = useState(null) // { emailId, inviteCodeId, emailAddr, distLabel }
  const [search, setSearch] = useState('')


  const load = async () => {
    try {
      const [aRes, eRes, icRes, pRes] = await Promise.all([
        fetch(`${API}/assignments`,  { headers: authHeaders() }),
        fetch(`${API}/emails`,       { headers: authHeaders() }),
        fetch(`${API}/invite-codes`, { headers: authHeaders() }),
        fetch(`${API}/platforms`,    { headers: authHeaders() }),
      ])
      const [aData, eData, icData, pData] = await Promise.all([aRes.json(), eRes.json(), icRes.json(), pRes.json()])
      if (Array.isArray(aData))  setAssignments(aData)
      if (Array.isArray(eData))  setEmails(eData)
      if (Array.isArray(icData)) setInviteCodes(icData.filter(c => c.active))
      if (Array.isArray(pData))  setPlatforms(pData)
    } catch { /* ignore */ }
    setLoading(false)
  }

  useEffect(() => { load() }, [])

  const handleDelete = async (id) => {
    setDeleting(id)
    await fetch(`${API}/assignments/${id}`, { method: 'DELETE', headers: authHeaders() })
    await load(); setDeleting(null)
  }

  // Agrupar por correo + distribuidor para mostrar bonito
  const grouped = assignments.reduce((acc, a) => {
    const key = `${a.emails?.id}__${a.invite_code?.id}`
    if (!acc[key]) acc[key] = { email: a.emails, inviteCode: a.invite_code, provider: a.provider, platforms: [] }
    acc[key].platforms.push(a)
    return acc
  }, {})
  const groupedList = Object.values(grouped)
  const filteredGroups = groupedList.filter(group => {
  const q = search.toLowerCase()
  return (
    group.email?.email?.toLowerCase().includes(q) ||
    group.inviteCode?.code?.toLowerCase().includes(q) ||
    group.inviteCode?.label?.toLowerCase().includes(q)
  )
})

  const now     = new Date()
  const active  = assignments.filter(a => !a.expires_at || new Date(a.expires_at) > now)
  const expired = assignments.filter(a => a.expires_at && new Date(a.expires_at) <= now)

  return (
    <div style={{ maxWidth: 920 }}>
      <div className="anim-fade-up page-header" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>
            {isAdmin ? 'ADMINISTRACIÓN' : 'PROVEEDOR'} · ASIGNACIONES
          </p>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>Asignaciones</h1>
          <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Cada plataforma maneja su propia vigencia de forma independiente</p>
        </div>
        {!isAdmin && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={17} strokeWidth={2.5} /> Nueva asignación</button>}
      </div>

      {/* Stats */}
      <div className="anim-fade-up-1 stats-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Asignaciones activas', value: active.length,  color: '#a78bfa', icon: <Shield size={17} color="#a78bfa" /> },
          { label: 'Grupos correo/dist.',  value: groupedList.length, color: '#86efac', icon: <Mail size={17} color="#86efac" /> },
          { label: 'Vencidas',             value: expired.length, color: '#fbbf24', icon: <Clock size={17} color="#fbbf24" /> },
        ].map(s => (
          <div key={s.label} style={{ background: `${s.color}15`, border: `1px solid ${s.color}30`, borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)', marginTop: 2 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

{/* Buscador */}
{!loading && groupedList.length > 0 && (
  <div className="anim-fade-up-2" style={{ position: 'relative', marginBottom: 16 }}>
    <Search size={15} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
    <input
      value={search} onChange={e => setSearch(e.target.value)}
      placeholder="Buscar por correo, código o nombre del distribuidor..."
      className="input-field" style={{ paddingLeft: 40 }}
    />
  </div>
)}

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 32, height: 32, borderWidth: 3, display: 'inline-block' }} /></div>
      ) : filteredGroups.length === 0 ? (
        <div className="card anim-fade-up-2" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <Shield size={28} color="rgba(167,139,250,0.5)" />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Sin asignaciones</h3>
          <p style={{ margin: '0 0 24px', fontSize: '0.82rem', color: 'var(--text-muted)' }}>Asigna correos con plataformas específicas a tus distribuidores</p>
          {!isAdmin && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Nueva asignación</button>}
        </div>
      ) : (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filteredGroups.map(group => {
            const key = `${group.email?.id}__${group.inviteCode?.id}`
            return (
              <div key={key} className="card" style={{ padding: '18px 20px' }}>
                                {/* Cabecera grupo — responsiva */}
                <div style={{ marginBottom: 12 }}>
                  {/* Fila 1: icono + correo + botón agregar */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
                    <div style={{ width: 36, height: 36, borderRadius: 10, background: 'rgba(147,51,234,0.1)', border: '1px solid rgba(147,51,234,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <Mail size={15} color="var(--violet-light)" />
                    </div>
                    <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', flex: 1, minWidth: 0 }}>
                      {group.email?.email || 'Correo eliminado'}
                    </p>
                    {isProveedor && (
                      <button onClick={() => setAddPlatModal({ emailId: group.email?.id, inviteCodeId: group.inviteCode?.id, emailAddr: group.email?.email, distLabel: group.inviteCode?.label || group.inviteCode?.code })}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4, padding: '5px 10px', borderRadius: 20, border: '1px solid rgba(147,51,234,0.25)', background: 'rgba(147,51,234,0.07)', color: 'var(--violet-light)', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Inter, sans-serif', flexShrink: 0, whiteSpace: 'nowrap' }}
                        onMouseEnter={e => e.currentTarget.style.background = 'rgba(147,51,234,0.14)'}
                        onMouseLeave={e => e.currentTarget.style.background = 'rgba(147,51,234,0.07)'}>
                        <Plus size={10} /> Plataforma
                      </button>
                    )}
                  </div>
                  {/* Fila 2: código distribuidor + label + n plataformas */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingLeft: 46 }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '3px 10px', borderRadius: 20, background: 'rgba(147,51,234,0.07)', border: '1px solid rgba(147,51,234,0.15)' }}>
                      <Ticket size={10} color="var(--violet-light)" />
                      <span className="mono" style={{ fontSize: '0.72rem', fontWeight: 800, color: 'var(--violet-light)' }}>{group.inviteCode?.code || '—'}</span>
                    </div>
                    {group.inviteCode?.label && (
                      <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-secondary)' }}>{group.inviteCode.label}</span>
                    )}
                    {isAdmin && group.provider && (
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>· {group.provider.name}</span>
                    )}
                    <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>
                      {group.platforms.length} plataforma{group.platforms.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                </div>
                {/* Fila por plataforma */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {group.platforms.map(a => {
                    const dl      = daysLeft(a.expires_at)
                    const expired = a.expires_at && dl < 0
                    return (
                      <div key={a.id} style={{ padding: '10px 12px', borderRadius: 12, background: expired ? 'rgba(220,38,38,0.04)' : 'var(--input-bg)', border: `1px solid ${expired ? 'rgba(220,38,38,0.15)' : 'var(--border)'}` }}>
                        {/* Fila principal: plataforma + acciones */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {/* Plataforma */}
                          <div style={{ width: 26, height: 26, borderRadius: 7, background: a.platform?.color || '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <span style={{ color: 'white', fontWeight: 800, fontSize: '0.68rem' }}>{a.platform?.name?.[0] || '?'}</span>
                          </div>
                          <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--text-primary)', flex: 1, minWidth: 0 }}>{a.platform?.name || 'Plataforma'}</span>

                          {/* Botones — compactos */}
                          <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                            {isProveedor && (
                              <>
                                <button onClick={() => setEditExpiry(a)} title="Editar vigencia"
                                  style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(147,51,234,0.1)'; e.currentTarget.style.color = 'var(--violet-light)' }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                                  <Clock size={13} />
                                </button>
                                <button onClick={() => setEditTypes(a)} title="Editar tipos de código"
                                  style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                                  onMouseEnter={e => { e.currentTarget.style.background = 'rgba(147,51,234,0.1)'; e.currentTarget.style.color = 'var(--violet-light)' }}
                                  onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                                  <Settings size={13} />
                                </button>
                              </>
                            )}
                            <button onClick={() => handleDelete(a.id)} disabled={deleting === a.id}
                              style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)' }}
                              onMouseEnter={e => { e.currentTarget.style.background = 'rgba(220,38,38,0.1)'; e.currentTarget.style.color = '#f87171' }}
                              onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                              {deleting === a.id ? <span className="spinner" style={{ width: 11, height: 11, borderWidth: 2 }} /> : <Trash2 size={13} />}
                            </button>
                          </div>
                        </div>
                        {/* Fila secundaria: vigencia */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 7, paddingLeft: 36 }}>
                          <ExpiryBadge expiresAt={a.expires_at} small />
                          {a.expires_at && (
                            <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{formatDate(a.expires_at)}</span>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

     {showAdd && <AssignModal emails={emails} inviteCodes={inviteCodes} platforms={platforms} isProveedor={isProveedor} onDone={() => { setShowAdd(false); load() }} onClose={() => setShowAdd(false)} />}
      {editExpiry  && <ExpiryModal assignment={editExpiry} onDone={() => { setEditExpiry(null); load() }} onClose={() => setEditExpiry(null)} />}
      {editTypes   && <EditTypesModal assignment={editTypes} onDone={() => { setEditTypes(null); load() }} onClose={() => setEditTypes(null)} />}
      {addPlatModal && <AddPlatformModal {...addPlatModal} allPlatforms={platforms} existingPlatIds={groupedList.find(g => g.email?.id === addPlatModal.emailId && g.inviteCode?.id === addPlatModal.inviteCodeId)?.platforms.map(p => p.platform?.id) || []} onDone={() => { setAddPlatModal(null); load() }} onClose={() => setAddPlatModal(null)} />}
    </div>
  )
}