import { useState, useEffect } from 'react'
import { Plus, Trash2, X, Check, Mail, Shield, ChevronDown, Ticket, Clock, Calendar, PlusCircle, MinusCircle } from 'lucide-react'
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
function AssignModal({ emails, inviteCodes, platforms, onDone, onClose }) {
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
    const seen = new Set(); const result = []
    vins.forEach(v => {
      const p = (v.platforms && v.platforms.id) ? v.platforms : platforms.find(x => x.id === v.platform_id)
      if (p?.id && !seen.has(p.id)) { seen.add(p.id); result.push(p) }
    })
    return result.length ? result : platforms
  })()

  const isSelected   = id => selPlatforms.some(p => p.id === id)
  const togglePlat   = id => {
    if (isSelected(id)) setSelPlatforms(s => s.filter(p => p.id !== id))
    else setSelPlatforms(s => [...s, { id, duration: globalDur, customDate: '' }])
  }
  const updatePlat   = (id, key, val) => setSelPlatforms(s => s.map(p => p.id === id ? { ...p, [key]: val } : p))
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
          body: JSON.stringify({ emailId, inviteCodeId, platformId: plat.id, expiresAt: getExpiryFor(plat) }),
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
                              <p style={{ margin: '8px 0 6px', fontSize: '0.68rem', color: 'var(--text-muted)', fontWeight: 600 }}>Vigencia para {p.name}</p>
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
function AddPlatformModal({ emailId, inviteCodeId, emailAddr, distLabel, allPlatforms, existingPlatIds, onDone, onClose }) {
  const available  = allPlatforms.filter(p => !existingPlatIds.includes(p.id))
  const [selected,   setSelected]   = useState([])
  const [duration,   setDuration]   = useState(30)
  const [customDate, setCustomDate] = useState('')
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState('')

  const toggle   = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const addDaysL = (days) => { const d = new Date(); d.setDate(d.getDate() + days); return d.toISOString().split('T')[0] }
  const getExpiry = () => duration === null ? null : duration === 0 ? customDate : addDaysL(duration)

  const handleSave = async () => {
    if (!selected.length) return
    setSaving(true); setError('')
    try {
      const results = await Promise.all(selected.map(platformId =>
        fetch(`${API}/assignments`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ emailId, inviteCodeId, platformId, expiresAt: getExpiry() })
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
  const [deleting,    setDeleting]    = useState(null)
  const [addPlatModal, setAddPlatModal] = useState(null) // { emailId, inviteCodeId, emailAddr, distLabel }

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

  const now     = new Date()
  const active  = assignments.filter(a => !a.expires_at || new Date(a.expires_at) > now)
  const expired = assignments.filter(a => a.expires_at && new Date(a.expires_at) <= now)

  return (
    <div style={{ maxWidth: 920 }}>
      <div className="anim-fade-up" style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginBottom: 28, flexWrap: 'wrap', gap: 16 }}>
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
      <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'Asignaciones activas', value: active.length,  color: '#a78bfa', icon: <Shield size={17} color="#a78bfa" /> },
          { label: 'Grupos correo/dist.',  value: groupedList.length, color: '#86efac', icon: <Mail size={17} color="#86efac" /> },
          { label: 'Vencidas',             value: expired.length, color: '#fbbf24', icon: <Clock size={17} color="#fbbf24" /> },
        ].map(s => (
          <div key={s.label} style={{ background: `${s.color}15`, border: `1px solid ${s.color}30`, borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>{s.icon}</div>
            <div>
              <div style={{ fontSize: '1.5rem', fontWeight: 800, color: s.color, lineHeight: 1 }}>{s.value}</div>
              <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600, marginTop: 2 }}>{s.label}</div>
            </div>
          </div>
        ))}
      </div>

      {loading ? (
        <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 32, height: 32, borderWidth: 3, display: 'inline-block' }} /></div>
      ) : groupedList.length === 0 ? (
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
          {groupedList.map(group => {
            const key = `${group.email?.id}__${group.inviteCode?.id}`
            return (
              <div key={key} className="card" style={{ padding: '18px 20px' }}>
                {/* Cabecera grupo */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14, flexWrap: 'wrap' }}>
                  <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <Mail size={16} color="#a78bfa" />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {group.email?.email || 'Correo eliminado'}
                    </p>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 3, flexWrap: 'wrap' }}>
                      <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>→</span>
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 9px', borderRadius: 20, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.2)' }}>
                        <Ticket size={10} color="#a78bfa" />
                        <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 800, color: 'var(--text-primary)' }}>{group.inviteCode?.code || '—'}</span>
                        {group.inviteCode?.label && <span style={{ fontSize: '0.68rem', color: 'var(--text-primary)', fontWeight: 600 }}>· {group.inviteCode.label}</span>}
                      </div>
                      {isAdmin && group.provider && <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>por {group.provider.name}</span>}
                    </div>
                  </div>
                  <span style={{ fontSize: '0.68rem', color: 'var(--text-primary)', fontWeight: 600, flexShrink: 0 }}>{group.platforms.length} plataforma{group.platforms.length !== 1 ? 's' : ''}</span>
                  {isProveedor && (
                    <button onClick={() => setAddPlatModal({ emailId: group.email?.id, inviteCodeId: group.inviteCode?.id, emailAddr: group.email?.email, distLabel: group.inviteCode?.label || group.inviteCode?.code })}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 5, padding: '5px 11px', borderRadius: 20, border: '1px solid rgba(139,92,246,0.3)', background: 'rgba(139,92,246,0.08)', color: 'var(--violet-light)', fontSize: '0.7rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', flexShrink: 0 }}
                      onMouseEnter={e => e.currentTarget.style.background = 'rgba(139,92,246,0.16)'}
                      onMouseLeave={e => e.currentTarget.style.background = 'rgba(139,92,246,0.08)'}>
                      <Plus size={10} /> Plataforma
                    </button>
                  )}
                </div>

                {/* Fila por plataforma */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {group.platforms.map(a => {
                    const dl      = daysLeft(a.expires_at)
                    const expired = a.expires_at && dl < 0
                    return (
                      <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: expired ? 'rgba(239,68,68,0.04)' : 'var(--input-bg)', border: `1px solid ${expired ? 'rgba(239,68,68,0.15)' : 'var(--border)'}`, flexWrap: 'wrap' }}>

                        {/* Plataforma */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 120 }}>
                          <div style={{ width: 28, height: 28, borderRadius: 8, background: a.platform?.color || '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <span style={{ color: 'white', fontWeight: 800, fontSize: '0.7rem' }}>{a.platform?.name?.[0] || '?'}</span>
                          </div>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>{a.platform?.name || 'Plataforma'}</span>
                        </div>

                        {/* Vigencia */}
                        <div style={{ display: 'flex', align: 'center', gap: 8, flexShrink: 0, alignItems: 'center' }}>
                          <ExpiryBadge expiresAt={a.expires_at} />
                          {a.expires_at && <span className="mono" style={{ fontSize: '0.65rem', color: 'var(--text-primary)', fontWeight: 600 }}>{formatDate(a.expires_at)}</span>}
                        </div>

                        {/* Botón editar vigencia — solo proveedor */}
                        {isProveedor && (
                          <button onClick={() => setEditExpiry(a)} title="Editar vigencia"
                            style={{ width: 30, height: 30, borderRadius: 8, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', flexShrink: 0 }}
                            onMouseEnter={e => { e.currentTarget.style.background = 'rgba(124,58,237,0.1)'; e.currentTarget.style.borderColor = 'rgba(124,58,237,0.25)'; e.currentTarget.style.color = '#a78bfa' }}
                            onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                            <Clock size={13} />
                          </button>
                        )}

                        <button onClick={() => handleDelete(a.id)} disabled={deleting === a.id}
                          style={{ width: 30, height: 30, borderRadius: 8, background: 'transparent', border: '1px solid transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: 'var(--text-muted)', flexShrink: 0 }}
                          onMouseEnter={e => { e.currentTarget.style.background = 'rgba(239,68,68,0.1)'; e.currentTarget.style.borderColor = 'rgba(239,68,68,0.2)'; e.currentTarget.style.color = '#f87171' }}
                          onMouseLeave={e => { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.borderColor = 'transparent'; e.currentTarget.style.color = 'var(--text-muted)' }}>
                          {deleting === a.id ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> : <Trash2 size={13} />}
                        </button>
                      </div>
                    )
                  })}
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showAdd     && <AssignModal emails={emails} inviteCodes={inviteCodes} platforms={platforms} onDone={() => { setShowAdd(false); load() }} onClose={() => setShowAdd(false)} />}
      {editExpiry  && <ExpiryModal assignment={editExpiry} onDone={() => { setEditExpiry(null); load() }} onClose={() => setEditExpiry(null)} />}
      {addPlatModal && <AddPlatformModal {...addPlatModal} allPlatforms={platforms} existingPlatIds={groupedList.find(g => g.email?.id === addPlatModal.emailId && g.inviteCode?.id === addPlatModal.inviteCodeId)?.platforms.map(p => p.platform?.id) || []} onDone={() => { setAddPlatModal(null); load() }} onClose={() => setAddPlatModal(null)} />}
    </div>
  )
}