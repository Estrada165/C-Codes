import { useState, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { Plus, Trash2, Check, Mail, Shield, ChevronDown, Ticket, Clock, Calendar, Settings, ShieldAlert, Share2, Layers } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import PlatformIcon from '../components/PlatformIcon'
import ExpiryActionModal from '../components/ExpiryActionModal'
import { toast } from '../components/Toaster'
import { PageHeader, Tiles, Notice, Modal, ConfirmDialog, Chip, Check2, ExpiryBadge, IconBtn, SearchInput, EmptyState, PageLoader } from '../components/ui'
import { daysLeft, fDate, fDay, addDaysFromNow } from '../lib/dates'
import { typesFor } from '../lib/platformTypes'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

const SENSITIVE_MSG = 'Este código de 6 dígitos puede usarse para cambiar el correo de la cuenta y cerrar todas las sesiones activas. Habilítalo solo si confías plenamente en este distribuidor.'

/* ── Selector de tipos de código (compartido por los 3 modales) ── */
function TypePicker({ platformName, allowed, onToggle, showWarning = true, layout = 'chips' }) {
  const types = typesFor(platformName)
  const sensitiveOn = types.some(t => t.sensitive && allowed.includes(t.id))
  return (
    <>
      <div className={layout === 'list' ? 'type-list' : 'chip-row'}>
        {types.map(t => {
          const on = allowed.includes(t.id)
          return layout === 'list' ? (
            <button key={t.id} type="button" onClick={() => onToggle(t.id)}
              className={`select-row${on ? ' on' : ''}${t.sensitive ? ' sensitive' : ''}`}>
              <Check2 on={on} tone={t.sensitive ? 'warn' : undefined} />
              <span style={{ flex: 1 }}>{t.label}</span>
              {t.sensitive && <ShieldAlert size={14} className="tone-text" style={{ '--tone': 'var(--color-warn)' }} />}
            </button>
          ) : (
            <Chip key={t.id} active={on} tone={t.sensitive ? 'warn' : undefined} onClick={() => onToggle(t.id)}>
              {t.sensitive && <ShieldAlert size={12} />} {t.label}
            </Chip>
          )
        })}
      </div>
      {showWarning && sensitiveOn && (
        <Notice tone="warn" title="Código sensible" style={{ marginTop: 8 }}>{SENSITIVE_MSG}</Notice>
      )}
    </>
  )
}

// Alterna un tipo sin permitir dejar la lista vacía
function toggleIn(list, id) {
  const cur = list || []
  const upd = cur.includes(id) ? cur.filter(t => t !== id) : [...cur, id]
  return upd.length > 0 ? upd : cur
}

/* ── Modal nueva asignación ───────────────────────────── */
function AssignModal({ emails, inviteCodes, platforms, onDone, onClose, initialEmailId = '', initialInviteCodeId = '' }) {
  const [emailId,      setEmailId]      = useState(initialEmailId)
  const [inviteCodeId, setInviteCodeId] = useState(initialInviteCodeId)
  // selPlatforms = [{ id, duration, customDate, allowedTypes }]
  const [selPlatforms, setSelPlatforms] = useState([])
  const [globalDur,    setGlobalDur]    = useState(30)
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState('')

  const email = emails.find(e => e.id === emailId)

  // Plataformas disponibles para el correo seleccionado (sin vinculaciones vencidas o suspendidas)
  const linkedPlatforms = (() => {
    if (!email) return []
    const vins = email.vinculations || []
    if (!vins.length) return platforms
    const now  = new Date()
    const seen = new Set(); const result = []
    vins.forEach(v => {
      if (v.expires_at && new Date(v.expires_at) < now) return
      if (v.active === false) return
      const p = (v.platforms && v.platforms.id) ? v.platforms : platforms.find(x => x.id === v.platform_id)
      if (p?.id && !seen.has(p.id)) { seen.add(p.id); result.push(p) }
    })
    return result
  })()

  const isSelected = id => selPlatforms.some(p => p.id === id)
  const togglePlat = id => {
    if (isSelected(id)) setSelPlatforms(s => s.filter(p => p.id !== id))
    else {
      const platName = linkedPlatforms.find(p => p.id === id)?.name || ''
      setSelPlatforms(s => [...s, { id, duration: globalDur, customDate: '', allowedTypes: typesFor(platName).map(t => t.id) }])
    }
  }
  const updatePlat = (id, key, val) => setSelPlatforms(s => s.map(p => p.id === id ? { ...p, [key]: val } : p))
  const toggleType = (platId, typeId) => setSelPlatforms(s => s.map(p => p.id === platId ? { ...p, allowedTypes: toggleIn(p.allowedTypes, typeId) } : p))
  const getExpiryFor = p => {
    if (p.duration === null) return null
    if (p.duration === 0)   return p.customDate || null
    return addDaysFromNow(p.duration)
  }

  const handleSubmit = async () => {
    if (!emailId || !inviteCodeId) return setError('Selecciona correo y distribuidor')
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
      onDone(selPlatforms.length)
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Nueva asignación" subtitle="Cada plataforma tiene su propia vigencia" icon={Share2} onClose={onClose} width={520}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSubmit} disabled={saving || !emailId || !inviteCodeId}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Crear asignación</>}
        </button>
      </>}>

      {/* Correo */}
      <div>
        <label className="label">Correo</label>
        <div style={{ position: 'relative' }}>
          <select value={emailId} onChange={e => { setEmailId(e.target.value); setSelPlatforms([]) }}
            className="input-field" style={{ appearance: 'none', paddingRight: 40, cursor: 'pointer' }}>
            <option value="">Selecciona un correo</option>
            {emails.map(e => <option key={e.id} value={e.id}>{e.email}</option>)}
          </select>
          <ChevronDown size={16} className="select-caret" />
        </div>
      </div>

      {/* Distribuidor */}
      <div>
        <label className="label">Distribuidor</label>
        {inviteCodes.length === 0 ? (
          <Notice tone="warn">No tienes códigos de distribuidor activos.</Notice>
        ) : (
          <div className="pick-list">
            {inviteCodes.map(ic => {
              const on = inviteCodeId === ic.id
              return (
                <button key={ic.id} type="button" onClick={() => setInviteCodeId(ic.id)} className={`select-row${on ? ' on' : ''}`}>
                  <Ticket size={14} style={{ color: on ? 'var(--violet-light)' : 'var(--text-muted)', flexShrink: 0 }} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="mono" style={{ fontSize: '0.84rem', fontWeight: 800, color: on ? 'var(--violet-light)' : 'var(--text-primary)' }}>{ic.code}</div>
                    {ic.label && <div className="ellipsis" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{ic.label}</div>}
                  </div>
                  <Check2 on={on} />
                </button>
              )
            })}
          </div>
        )}
      </div>

      {/* Vigencia por defecto */}
      {emailId && (
        <div>
          <label className="label">Vigencia por defecto</label>
          <div className="chip-row">
            {[{ l: '15 días', d: 15 }, { l: '30 días', d: 30 }, { l: '60 días', d: 60 }, { l: 'Sin límite', d: null }].map(({ l, d }) => (
              <Chip key={l} active={globalDur === d} onClick={() => { setGlobalDur(d); setSelPlatforms(s => s.map(p => ({ ...p, duration: d, customDate: '' }))) }}>
                <Calendar size={12} /> {l}
              </Chip>
            ))}
          </div>
          <p className="hint">Puedes personalizar cada plataforma abajo.</p>
        </div>
      )}

      {/* Plataformas */}
      {emailId && (
        <div>
          <label className="label">Plataformas</label>
          {linkedPlatforms.length === 0 ? (
            <p className="hint" style={{ margin: 0 }}>Este correo no tiene plataformas vigentes vinculadas.</p>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {linkedPlatforms.map(p => {
                const active  = isSelected(p.id)
                const platCfg = selPlatforms.find(s => s.id === p.id)
                return (
                  <div key={p.id} className={`plat-box${active ? ' on' : ''}`}>
                    <button type="button" onClick={() => togglePlat(p.id)} className="plat-box-head">
                      <PlatformIcon name={p.name} color={p.color} size={28} />
                      <span className="plat-box-name">{p.name}</span>
                      <Check2 on={active} />
                    </button>
                    {active && platCfg && (
                      <div className="plat-box-body">
                        <p className="section-cap">Tipos de código permitidos</p>
                        <TypePicker platformName={p.name} allowed={platCfg.allowedTypes || []} onToggle={id => toggleType(p.id, id)} />

                        <p className="section-cap" style={{ marginTop: 14 }}>Vigencia</p>
                        <div className="chip-row">
                          {[{ l: '7d', d: 7 }, { l: '15d', d: 15 }, { l: '30d', d: 30 }, { l: '60d', d: 60 }, { l: 'Sin límite', d: null }, { l: 'Fecha', d: 0 }].map(({ l, d }) => (
                            <Chip key={l} active={platCfg.duration === d} onClick={() => updatePlat(p.id, 'duration', d)}>{l}</Chip>
                          ))}
                        </div>
                        {platCfg.duration === 0 && (
                          <input type="date" value={platCfg.customDate} onChange={e => updatePlat(p.id, 'customDate', e.target.value)} className="input-field" style={{ marginTop: 8 }} />
                        )}
                        {platCfg.duration > 0 && <p className="hint mono">Vence el <strong>{fDay(addDaysFromNow(platCfg.duration))}</strong></p>}
                        {platCfg.duration === null && <p className="hint mono">Sin fecha de vencimiento</p>}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal agregar plataformas a una asignación existente ── */
function AddPlatformModal({ emailId, inviteCodeId, emailAddr, distLabel, allPlatforms, existingPlatIds, onDone, onClose, isProveedor }) {
  const available = allPlatforms.filter(p => !existingPlatIds.includes(p.id))
  // selected = [{ id, allowedTypes }]
  const [selected,   setSelected]   = useState([])
  const [duration,   setDuration]   = useState(30)
  const [saving,     setSaving]     = useState(false)
  const [error,      setError]      = useState('')

  const isSelected = id => selected.some(s => s.id === id)
  const toggle = id => {
    if (isSelected(id)) setSelected(s => s.filter(x => x.id !== id))
    else {
      const platName = available.find(p => p.id === id)?.name || ''
      setSelected(s => [...s, { id, allowedTypes: typesFor(platName).map(t => t.id) }])
    }
  }
  const toggleType = (platId, typeId) => setSelected(s => s.map(p => p.id === platId ? { ...p, allowedTypes: toggleIn(p.allowedTypes, typeId) } : p))
  const getExpiry  = () => duration === null ? null : addDaysFromNow(duration)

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
      if (results.some(r => !r.ok)) { setError('Algunas plataformas no se pudieron agregar'); setSaving(false); return }
      onDone(selected.length)
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Agregar plataformas" icon={Layers} width={460} onClose={onClose}
      subtitle={<span className="mono">{emailAddr} → <span style={{ color: 'var(--violet-light)' }}>{distLabel}</span></span>}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        {selected.length > 0 && available.length > 0 && (
          <button className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Plus size={15} /> Agregar {selected.length} plataforma{selected.length > 1 ? 's' : ''}</>}
          </button>
        )}
      </>}>

      {available.length === 0 ? (
        <div className="well-msg">Este distribuidor ya tiene acceso a todas las plataformas disponibles para este correo.</div>
      ) : (
        <>
          <div>
            <label className="label">Plataformas a agregar</label>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {available.map(p => {
                const active = isSelected(p.id)
                const selCfg = selected.find(s => s.id === p.id)
                return (
                  <div key={p.id} className={`plat-box${active ? ' on' : ''}`}>
                    <button type="button" onClick={() => toggle(p.id)} className="plat-box-head">
                      <PlatformIcon name={p.name} color={p.color} size={28} />
                      <span className="plat-box-name">{p.name}</span>
                      <Check2 on={active} />
                    </button>
                    {active && selCfg && (
                      <div className="plat-box-body">
                        <p className="section-cap">Tipos de código permitidos</p>
                        <TypePicker platformName={p.name} allowed={selCfg.allowedTypes || []} onToggle={id => toggleType(p.id, id)} showWarning={isProveedor} />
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
              <div className="grid-5">
                {[{ l: '7d', d: 7 }, { l: '15d', d: 15 }, { l: '30d', d: 30 }, { l: '6m', d: 180 }, { l: 'Sin límite', d: null }].map(({ l, d }) => (
                  <Chip key={l} active={duration === d} onClick={() => setDuration(d)} className="chip-block">{l}</Chip>
                ))}
              </div>
              {duration > 0 && <p className="hint mono">Vence el <strong>{fDay(addDaysFromNow(duration))}</strong></p>}
              {duration === null && <p className="hint mono">Sin fecha de vencimiento</p>}
            </div>
          )}
        </>
      )}

      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal editar tipos permitidos ────────────────────── */
function EditTypesModal({ assignment, onDone, onClose }) {
  const { user } = useAuth()
  const canSeeWarning = user?.role === 'proveedor' || user?.role === 'admin'
  const platName = assignment.platform?.name || ''
  const [allowed, setAllowed] = useState(assignment.allowed_types || typesFor(platName).map(t => t.id))
  const [saving,  setSaving]  = useState(false)
  const [error,   setError]   = useState('')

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
    <Modal title="Tipos de código" icon={Settings} width={420} onClose={onClose}
      subtitle={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>{assignment.emails?.email} · <PlatformIcon name={platName} color={assignment.platform?.color} size={16} /> {platName}</span>}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || allowed.length === 0}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
        </button>
      </>}>
      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-secondary)' }}>
        Elige qué tipos de código puede solicitar el distribuidor para esta plataforma.
      </p>
      <TypePicker platformName={platName} allowed={allowed} layout="list" showWarning={canSeeWarning}
        onToggle={id => setAllowed(a => toggleIn(a, id))} />
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ══ Página ════════════════════════════════════════════ */
export default function Assignments() {
  const { user }    = useAuth()
  const isAdmin     = user?.role === 'admin'
  const isProveedor = user?.role === 'proveedor'

  const [assignments,  setAssignments]  = useState([])
  const [emails,       setEmails]       = useState([])
  const [inviteCodes,  setInviteCodes]  = useState([])
  const [platforms,    setPlatforms]    = useState([])
  const [loading,      setLoading]      = useState(true)
  const [showAdd,      setShowAdd]      = useState(false)
  const [editExpiry,   setEditExpiry]   = useState(null)
  const [editTypes,    setEditTypes]    = useState(null)
  const [confirmDel,   setConfirmDel]   = useState(null)   // asignación a eliminar
  const [deleting,     setDeleting]     = useState(null)
  const [addPlatModal, setAddPlatModal] = useState(null)   // { emailId, inviteCodeId, emailAddr, distLabel }
  const [search,       setSearch]       = useState('')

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

  const apiV = useApiVersion()
  useEffect(() => { load() }, [apiV])

  // Llegada desde Correos («Asignar este correo») o Códigos («Asignarle correos»)
  const location = useLocation()
  const navigate = useNavigate()
  const [preset, setPreset] = useState(null)
  useEffect(() => {
    if (loading || !location.state || isAdmin) return
    const { emailId, inviteCodeId } = location.state
    if (emailId || inviteCodeId) { setPreset({ emailId: emailId || '', inviteCodeId: inviteCodeId || '' }); setShowAdd(true) }
    navigate(location.pathname, { replace: true, state: null })
  }, [loading])

  const handleDelete = async () => {
    const a = confirmDel
    setDeleting(a.id)
    try {
      const res = await fetch(`${API}/assignments/${a.id}`, { method: 'DELETE', headers: authHeaders() })
      if (res.ok) toast(`${a.platform?.name || 'Plataforma'} quitada de la asignación`)
      else toast('No se pudo eliminar', 'error')
    } catch { toast('Error de conexión', 'error') }
    await load(); setDeleting(null); setConfirmDel(null)
  }

  const saveExpiry = async (body) => {
    try {
      const res  = await fetch(`${API}/assignments/${editExpiry.id}/expiry`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) return { error: data.message || 'Error' }
      setEditExpiry(null); toast('Vigencia actualizada'); load()
      return { ok: true }
    } catch { return { error: 'Error de conexión' } }
  }

  // Agrupar por correo + distribuidor
  const grouped = assignments.reduce((acc, a) => {
    const key = `${a.emails?.id}__${a.invite_code?.id}`
    if (!acc[key]) acc[key] = { email: a.emails, inviteCode: a.invite_code, provider: a.provider, platforms: [] }
    acc[key].platforms.push(a)
    return acc
  }, {})
  const groupedList = Object.values(grouped)
  const q = search.toLowerCase()
  const filteredGroups = groupedList.filter(g =>
    g.email?.email?.toLowerCase().includes(q) ||
    g.inviteCode?.code?.toLowerCase().includes(q) ||
    g.inviteCode?.label?.toLowerCase().includes(q)
  )

  const now     = new Date()
  const active  = assignments.filter(a => !a.expires_at || new Date(a.expires_at) > now)
  const expired = assignments.filter(a => a.expires_at && new Date(a.expires_at) <= now)

  return (
    <div style={{ maxWidth: 920 }}>
      <PageHeader
        help="assignments"
        eyebrow={[isAdmin ? 'Administración' : 'Proveedor', 'Asignaciones']}
        title="Asignaciones"
        subtitle="Cada plataforma maneja su propia vigencia de forma independiente"
        actions={!isAdmin && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={17} strokeWidth={2.5} /> Nueva asignación</button>}
      />

      <Tiles items={[
        { label: 'Activas',             value: active.length,      icon: Shield, tone: 'brand' },
        { label: 'Correo / distribuidor', value: groupedList.length, icon: Mail,   tone: 'cyan' },
        { label: 'Vencidas',            value: expired.length,     icon: Clock,  tone: expired.length ? 'warn' : 'muted' },
      ]} />

      {!loading && groupedList.length > 0 && (
        <SearchInput value={search} onChange={setSearch} className="anim-fade-up-2" placeholder="Buscar por correo, código o distribuidor..." />
      )}

      {loading ? <PageLoader /> : filteredGroups.length === 0 ? (
        <EmptyState icon={Shield}
          title={search ? 'Sin resultados' : 'Sin asignaciones'}
          text={search ? 'Prueba con otro correo o código.' : 'Asigna correos con plataformas específicas a tus distribuidores.'}
          action={!isAdmin && !search && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Nueva asignación</button>} />
      ) : (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filteredGroups.map(group => {
            const key = `${group.email?.id}__${group.inviteCode?.id}`
            return (
              <div key={key} className="card group-card">
                <div className="group-head">
                  <div className="icon-box" style={{ width: 36, height: 36 }}><Mail size={15} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="ellipsis group-title">{group.email?.email || 'Correo eliminado'}</p>
                    <div className="group-meta">
                      <span className="badge badge-violet mono"><Ticket size={10} /> {group.inviteCode?.code || '—'}</span>
                      {group.inviteCode?.label && <span className="ellipsis" style={{ fontWeight: 600, color: 'var(--text-secondary)' }}>{group.inviteCode.label}</span>}
                      {isAdmin && group.provider && <span>· {group.provider.name}</span>}
                      <span className="group-count">{group.platforms.length} plataforma{group.platforms.length !== 1 ? 's' : ''}</span>
                    </div>
                  </div>
                  {isProveedor && (
                    <button className="btn-ghost btn-sm" onClick={() => setAddPlatModal({ emailId: group.email?.id, inviteCodeId: group.inviteCode?.id, emailAddr: group.email?.email, distLabel: group.inviteCode?.label || group.inviteCode?.code })}>
                      <Plus size={13} /> <span className="hide-xs">Plataforma</span>
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                  {group.platforms.map(a => {
                    const dl = daysLeft(a.expires_at)
                    const isExpired = a.expires_at && dl < 0
                    return (
                      <div key={a.id} className={`item-row${isExpired ? ' is-expired' : ''}`}>
                        <PlatformIcon name={a.platform?.name} color={a.platform?.color} size={30} />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <p className="ellipsis item-title">{a.platform?.name || 'Plataforma'}</p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
                            <ExpiryBadge expiresAt={a.expires_at} small />
                            {a.expires_at && <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{fDate(a.expires_at)}</span>}
                          </div>
                        </div>
                        <div className="row-actions">
                          {isProveedor && (
                            <>
                              <IconBtn title="Editar vigencia" onClick={() => setEditExpiry(a)}><Clock size={14} /></IconBtn>
                              <IconBtn title="Tipos de código" onClick={() => setEditTypes(a)}><Settings size={14} /></IconBtn>
                            </>
                          )}
                          <IconBtn title="Quitar plataforma" tone="danger" onClick={() => setConfirmDel(a)} disabled={deleting === a.id}>
                            {deleting === a.id ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> : <Trash2 size={14} />}
                          </IconBtn>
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

      {showAdd && <AssignModal emails={emails} inviteCodes={inviteCodes} platforms={platforms}
        initialEmailId={preset?.emailId} initialInviteCodeId={preset?.inviteCodeId}
        onDone={(n) => { setShowAdd(false); setPreset(null); toast(`Asignación creada (${n} plataforma${n > 1 ? 's' : ''})`); load() }} onClose={() => { setShowAdd(false); setPreset(null) }} />}

      {editExpiry && <ExpiryActionModal expiresAt={editExpiry.expires_at} onSubmit={saveExpiry} onClose={() => setEditExpiry(null)}
        subtitle={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>{editExpiry.emails?.email} · <PlatformIcon name={editExpiry.platform?.name} color={editExpiry.platform?.color} size={16} /> {editExpiry.platform?.name}</span>} />}

      {editTypes && <EditTypesModal assignment={editTypes} onDone={() => { setEditTypes(null); toast('Tipos de código actualizados'); load() }} onClose={() => setEditTypes(null)} />}

      {addPlatModal && <AddPlatformModal {...addPlatModal} isProveedor={isProveedor} allPlatforms={platforms}
        existingPlatIds={groupedList.find(g => g.email?.id === addPlatModal.emailId && g.inviteCode?.id === addPlatModal.inviteCodeId)?.platforms.map(p => p.platform?.id) || []}
        onDone={(n) => { setAddPlatModal(null); toast(`${n} plataforma${n > 1 ? 's' : ''} agregada${n > 1 ? 's' : ''}`); load() }} onClose={() => setAddPlatModal(null)} />}

      {confirmDel && <ConfirmDialog title="Quitar plataforma"
        message={<>El distribuidor <strong>{confirmDel.invite_code?.label || confirmDel.invite_code?.code}</strong> dejará de ver <strong>{confirmDel.platform?.name}</strong> en <span className="mono">{confirmDel.emails?.email}</span>.</>}
        confirmLabel="Quitar" loading={deleting === confirmDel.id} onConfirm={handleDelete} onCancel={() => setConfirmDel(null)} />}
    </div>
  )
}
