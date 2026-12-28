import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Copy, Check, Trash2, KeyRound, Ticket, Clock, CalendarClock, Phone, RefreshCw, Power, CheckCircle2, AlertTriangle, InfinityIcon, Pencil, Link2, Share2 } from 'lucide-react'
import { toast } from '../components/Toaster'
import { PageHeader, Tiles, Notice, Modal, ConfirmDialog, Chip, CheckRow, IconBtn, SearchInput, EmptyState, PageLoader, WhatsAppIcon, PhoneInput, waUrl } from '../components/ui'
import { daysLeft, fDate } from '../lib/dates'
import { useApiVersion } from '../lib/apiCache'

const API     = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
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

// Mensaje de WhatsApp (los emojis aquí sí: es texto que recibe el cliente)
// Enlace personal: abre el login con la marca del proveedor y el código ya puesto
export function inviteLink(code) { return `${APP_URL}/?ref=${encodeURIComponent(code)}` }

function inviteMessage(code, label) {
  return `¡Hola${label ? ` ${label}` : ''}! 👋\n\nTe comparto tu acceso a la plataforma:\n\n` +
    `🔗 ${inviteLink(code)}\n\n` +
    `Abre el enlace y pulsa *Acceder* (tu código ya viene puesto).\n` +
    `🔑 Tu código: *${code}*\n\n` +
    `Cualquier duda, escríbeme. ¡Éxito! 🚀`
}

function formatPreview(date) {
  return date.toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' })
}

/* ── Modal: nuevo código ──────────────────────────────── */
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
    setSaving(true); setError('')
    try {
      let expires_at = null
      if (!noExpiry && days && Number(days) > 0) {
        const d = new Date(); d.setDate(d.getDate() + Number(days))
        expires_at = d.toISOString()
      }
      const res  = await fetch(`${API}/invite-codes`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({
          code:       code.trim().toUpperCase(),
          label:      label.trim() || undefined,
          phone:      phone.trim() || undefined,
          expires_at: expires_at   || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al crear'); setSaving(false); return }
      onDone(data, phone.trim(), label.trim())
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Nuevo código de acceso" subtitle="Para compartir con tu distribuidor" icon={Ticket} width={460} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || !code.trim()}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Crear código</>}
        </button>
      </>}>
      <div>
        <label className="label">Nombre del distribuidor</label>
        <input type="text" value={label} onChange={e => setLabel(e.target.value)} placeholder="Ej: Cliente Netflix Lima" className="input-field" />
      </div>
      <div>
        <label className="label">WhatsApp del distribuidor <span className="opt">opcional</span></label>
        <PhoneInput value={phone} onChange={e => setPhone(e.target.value)} />
        <p className="hint">Con código de país. Al crear, podrás enviarle el código por WhatsApp.</p>
      </div>
      <div>
        <label className="label">Código de acceso</label>
        <div style={{ display: 'flex', gap: 8 }}>
          <input type="text" value={code} maxLength={20}
            onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
            className="input-field mono" style={{ textAlign: 'center', fontWeight: 700, letterSpacing: '0.15em', fontSize: '1rem' }} />
          <button type="button" className="btn-ghost btn-icon" style={{ width: 46, height: 46, flexShrink: 0 }} onClick={() => setCode(generateCode())} title="Generar otro">
            <RefreshCw size={16} />
          </button>
        </div>
      </div>
      <div>
        <label className="label">Duración del acceso</label>
        <div className="grid-4" style={{ marginBottom: 10 }}>
          {[7, 15, 30, 60].map(d => (
            <Chip key={d} active={days === d && !noExpiry} onClick={() => { setDays(d); setNoExpiry(false) }} className="chip-block">{d} días</Chip>
          ))}
        </div>
        <input type="number" min="1" max="3650" value={days} disabled={noExpiry}
          onChange={e => { setDays(Number(e.target.value)); setNoExpiry(false) }}
          placeholder="Días personalizados" className="input-field" style={{ marginBottom: 10 }} />
        <CheckRow on={noExpiry} onClick={() => { setNoExpiry(u => !u); setDays('') }}>Sin expiración (ilimitado)</CheckRow>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal: editar / renovar días ─────────────────────── */
function EditExpiryModal({ code, onDone, onClose }) {
  const [days,     setDays]     = useState('')
  const [noExpiry, setNoExpiry] = useState(!code.expires_at)
  const [mode,     setMode]     = useState('add')   // 'add' | 'set'
  const [saving,   setSaving]   = useState(false)
  const [error,    setError]    = useState('')

  const dl      = daysLeft(code.expires_at)
  const expired = code.expires_at && dl !== null && dl <= 0
  const addsToCurrent = mode === 'add' && code.expires_at && !expired

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      let expires_at = null
      if (!noExpiry) {
        const n = Number(days)
        if (!n || n < 1) { setError('Ingresa un número de días válido'); setSaving(false); return }
        const base = addsToCurrent ? new Date(code.expires_at) : new Date()
        base.setDate(base.getDate() + n)
        expires_at = base.toISOString()
      }
      const res  = await fetch(`${API}/invite-codes/${code.id}/expiry`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ expires_at }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al guardar'); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  const status = !code.expires_at
    ? { tone: 'success', icon: InfinityIcon,  text: 'Sin expiración — acceso ilimitado' }
    : expired
      ? { tone: 'danger', icon: AlertTriangle, text: `Expiró el ${fDate(code.expires_at)}` }
      : { tone: 'warn',   icon: Clock,         text: `Expira el ${fDate(code.expires_at)} · ${dl} día${dl !== 1 ? 's' : ''} restante${dl !== 1 ? 's' : ''}` }

  const preview = (() => {
    if (!(days > 0)) return null
    const base = addsToCurrent ? new Date(code.expires_at) : new Date()
    const p = new Date(base); p.setDate(p.getDate() + Number(days))
    return formatPreview(p)
  })()

  return (
    <Modal title="Editar expiración" subtitle={<span className="mono" style={{ color: 'var(--violet-light)' }}>{code.code}</span>} icon={CalendarClock} width={440} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || (!noExpiry && !days)}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Guardar</>}
        </button>
      </>}>

      <Notice tone={status.tone} icon={status.icon}>{status.text}</Notice>

      {code.expires_at && !expired && !noExpiry && (
        <div className="grid-2">
          {[
            { id: 'add', label: 'Sumar días',      sub: 'A la fecha actual' },
            { id: 'set', label: 'Fijar desde hoy', sub: 'Reemplaza la fecha' },
          ].map(m => (
            <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`select-row col${mode === m.id ? ' on' : ''}`}>
              <span style={{ fontWeight: 700 }}>{m.label}</span>
              <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{m.sub}</span>
            </button>
          ))}
        </div>
      )}

      {!noExpiry && (
        <>
          <div>
            <label className="label">{addsToCurrent ? 'Días a agregar' : 'Días desde hoy'}</label>
            <div className="grid-4" style={{ marginBottom: 10 }}>
              {[7, 15, 30, 60].map(d => (
                <Chip key={d} active={days === d} onClick={() => setDays(d)} className="chip-block">{d} días</Chip>
              ))}
            </div>
            <input type="number" min="1" max="3650" value={days} onChange={e => setDays(Number(e.target.value))} placeholder="Días personalizados" className="input-field" />
          </div>
          {preview && (
            <div className="preview-row">
              <span>Nueva expiración</span>
              <strong>{preview}</strong>
            </div>
          )}
        </>
      )}

      <CheckRow on={noExpiry} onClick={() => { setNoExpiry(u => !u); setDays('') }}>Sin expiración (ilimitado)</CheckRow>

      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal: enviar por WhatsApp ───────────────────────── */
function WhatsAppModal({ code, label, phone: initPhone, justCreated, onClose }) {
  const [phone, setPhone] = useState(initPhone || '')
  const cleanPhone = phone.replace(/\D/g, '')
  const url = waUrl(phone, inviteMessage(code, label))

  return (
    <Modal title="Enviar por WhatsApp" icon={() => <WhatsAppIcon size={20} />} iconTone="wa" width={440} onClose={onClose}
      subtitle={justCreated ? <span style={{ color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center', gap: 5 }}><CheckCircle2 size={12} /> Código creado correctamente</span> : <span className="mono">{code}</span>}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Ahora no</button>
        <a href={url} target="_blank" rel="noopener noreferrer" onClick={onClose}
          className={`btn-wa${cleanPhone.length < 7 ? ' disabled' : ''}`} aria-disabled={cleanPhone.length < 7}>
          <WhatsAppIcon size={16} /> Abrir WhatsApp
        </a>
      </>}>
      <div className="wa-preview">
        <p className="section-cap" style={{ color: 'inherit', opacity: 0.75 }}>Vista previa del mensaje</p>
        <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>
          {`¡Hola${label ? ` ${label}` : ''}! 👋\n\nTe comparto tu acceso a la plataforma:\n\n🔗 `}
          <strong style={{ wordBreak: 'break-all' }}>{inviteLink(code)}</strong>
          {`\n\nAbre el enlace y pulsa Acceder (tu código ya viene puesto).\n🔑 Tu código: `}
          <strong className="mono" style={{ letterSpacing: '0.1em' }}>{code}</strong>
          {`\n\nCualquier duda, escríbeme. ¡Éxito! 🚀`}
        </p>
      </div>
      <div>
        <label className="label">Número de WhatsApp</label>
        <PhoneInput value={phone} onChange={e => setPhone(e.target.value)} autoFocus />
        <p className="hint">Incluye el código de país, ej: +51 para Perú.</p>
      </div>
    </Modal>
  )
}

/* ── Modal: editar teléfono ───────────────────────────── */
function EditPhoneModal({ code, onDone, onClose }) {
  const [phone,  setPhone]  = useState(code.phone || '')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      const res  = await fetch(`${API}/invite-codes/${code.id}/phone`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ phone: phone.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(res.status === 404 ? 'Falta actualizar el backend (ruta PATCH /invite-codes/:id/phone).' : (data.message || 'Error'))
        setSaving(false); return
      }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Editar WhatsApp" subtitle={<span className="mono">{code.code}</span>} icon={Phone} iconTone="wa" width={400} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
        </button>
      </>}>
      <div>
        <label className="label">Número de WhatsApp</label>
        <PhoneInput value={phone} onChange={e => setPhone(e.target.value)} autoFocus />
        <p className="hint">Incluye el código de país. Déjalo vacío para quitar el número.</p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal: renombrar distribuidor ────────────────────── */
function EditLabelModal({ code, onDone, onClose }) {
  const [label,  setLabel]  = useState(code.label || '')
  const [saving, setSaving] = useState(false)
  const [error,  setError]  = useState('')

  const handleSave = async () => {
    setSaving(true); setError('')
    try {
      const res  = await fetch(`${API}/invite-codes/${code.id}/label`, {
        method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ label: label.trim() }),
      })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) { setError(res.status === 404 ? 'Falta actualizar el backend (ruta PATCH /invite-codes/:id/label).' : (data.message || 'Error')); setSaving(false); return }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Nombre del distribuidor" subtitle={<span className="mono">{code.code}</span>} icon={Pencil} width={400} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || label.trim() === (code.label || '')}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}
        </button>
      </>}>
      <div>
        <label className="label">Nombre</label>
        <input type="text" value={label} maxLength={60} onChange={e => setLabel(e.target.value)} placeholder="Ej: Juan Pérez" className="input-field" autoFocus />
        <p className="hint">También se actualiza el nombre con el que aparece en el panel.</p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ══ Página ════════════════════════════════════════════ */
export default function InviteCodes() {
  const [codes,      setCodes]      = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showAdd,    setShowAdd]    = useState(false)
  const [editExpiry, setEditExpiry] = useState(null)
  const [waModal,    setWaModal]    = useState(null)
  const [copied,     setCopied]     = useState(null)
  const [editPhone,  setEditPhone]  = useState(null)
  const [editLabel,  setEditLabel]  = useState(null)
  const navigate = useNavigate()
  const [confirm,    setConfirm]    = useState(null)   // { action: 'delete'|'toggle', code }
  const [busy,       setBusy]       = useState(false)
  const [search,     setSearch]     = useState('')
  const [filter,     setFilter]     = useState('all')  // all | active | inactive

  const load = async () => {
    try {
      const res  = await fetch(`${API}/invite-codes`, { headers: authHeaders() })
      const data = await res.json()
      if (Array.isArray(data)) setCodes(data)
    } catch { /* ignore */ }
    setLoading(false)
  }

  const apiV = useApiVersion()
  useEffect(() => { load() }, [apiV])

  const handleCopyLink = (code) => {
    navigator.clipboard.writeText(inviteLink(code)).catch(() => {})
    setCopied(`link:${code}`); setTimeout(() => setCopied(null), 2000)
    toast('Enlace de acceso copiado')
  }
  const handleCopy = (code) => { navigator.clipboard.writeText(code).catch(() => {}); setCopied(code); setTimeout(() => setCopied(null), 2000) }

  const runConfirm = async () => {
    const { action, code } = confirm
    setBusy(true)
    try {
      const res = action === 'delete'
        ? await fetch(`${API}/invite-codes/${code.id}`, { method: 'DELETE', headers: authHeaders() })
        : await fetch(`${API}/invite-codes/${code.id}/toggle`, { method: 'PATCH', headers: authHeaders() })
      if (res.ok) toast(action === 'delete' ? `Código ${code.code} eliminado` : `Código ${code.active ? 'desactivado' : 'activado'}`, action === 'delete' || code.active ? 'warn' : 'success')
      else toast('No se pudo completar la acción', 'error')
    } catch { toast('Error de conexión', 'error') }
    await load(); setBusy(false); setConfirm(null)
  }

  const handleCreated = (data, phone, label) => { setShowAdd(false); load(); setWaModal({ code: data.code, label, phone, justCreated: true }) }

  const isLive = (c) => c.active && !(c.expires_at && daysLeft(c.expires_at) <= 0)
  const q = search.toLowerCase()
  const filtered = codes.filter(c => {
    const matchQ = c.code.toLowerCase().includes(q) || (c.label || '').toLowerCase().includes(q)
    const matchF = filter === 'all' ? true : filter === 'active' ? isLive(c) : !isLive(c)
    return matchQ && matchF
  })
  const liveCount = codes.filter(isLive).length
  const expiring  = codes.filter(c => { const dl = daysLeft(c.expires_at); return c.active && dl !== null && dl > 0 && dl <= 7 }).length

  return (
    <div style={{ maxWidth: 860 }}>
      <PageHeader
        help="invite-codes"
        eyebrow={['Proveedor', 'Acceso']}
        title="Códigos de acceso"
        subtitle="Genera y comparte códigos con tus distribuidores"
        actions={<button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={17} /> Nuevo código</button>}
      />

      {!loading && codes.length > 0 && (
        <>
          <Tiles items={[
            { label: 'Activos',         value: liveCount,                 icon: KeyRound, tone: 'brand' },
            { label: 'Inactivos',       value: codes.length - liveCount,  icon: Power,    tone: 'muted' },
            { label: 'Por vencer (7d)', value: expiring,                  icon: Clock,    tone: expiring ? 'warn' : 'muted' },
          ]} />
          <div className="toolbar anim-fade-up-2">
            <SearchInput value={search} onChange={setSearch} className="" style={{ flex: 1, minWidth: 200, marginBottom: 0 }} placeholder="Buscar por código o distribuidor..." />
            <div className="seg">
              <button className={filter === 'all' ? 'active' : ''} onClick={() => setFilter('all')}>Todos <span className="count">{codes.length}</span></button>
              <button className={filter === 'active' ? 'active' : ''} onClick={() => setFilter('active')}>Activos <span className="count">{liveCount}</span></button>
              <button className={filter === 'inactive' ? 'active' : ''} onClick={() => setFilter('inactive')}>Inactivos <span className="count">{codes.length - liveCount}</span></button>
            </div>
          </div>
        </>
      )}

      {loading ? <PageLoader /> : filtered.length === 0 ? (
        <EmptyState icon={Ticket}
          title={codes.length ? 'Sin resultados' : 'Sin códigos creados'}
          text={codes.length ? 'Ningún código coincide con la búsqueda o el filtro.' : 'Crea un código y compártelo con tu distribuidor para que pueda acceder al panel.'}
          action={!codes.length && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Crear primer código</button>} />
      ) : (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {filtered.map(c => {
            const dl      = daysLeft(c.expires_at)
            const expired = c.expires_at && dl !== null && dl <= 0
            const live    = c.active && !expired
            const cleanPh = (c.phone || '').replace(/\D/g, '')
            return (
              <div key={c.id} className={`card code-card${live ? '' : ' is-off'}`}>
                <div className={`icon-box${live ? '' : ' off'}`} style={{ width: 42, height: 42 }}><KeyRound size={18} /></div>

                <div className="code-card-info">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                    <span className="mono code-card-code">{c.code}</span>
                    <IconBtn title="Copiar código" size={26} tone={copied === c.code ? 'success' : 'brand'} onClick={() => handleCopy(c.code)}>
                      {copied === c.code ? <Check size={13} /> : <Copy size={13} />}
                    </IconBtn>
                    <span className={`badge ${expired ? 'badge-red' : c.active ? 'badge-green' : 'badge-gray'}`}>
                      {expired ? 'Expirado' : c.active ? 'Activo' : 'Inactivo'}
                    </span>
                    {c.source === 'streamvault' && <span className="badge badge-cyan" title={c.meta?.orderCode ? `Pedido ${c.meta.orderCode}` : 'Creado por una venta de StreamVault'}>StreamVault</span>}
                  </div>
                  <div className="group-meta" style={{ marginTop: 4 }}>
                    <button className="label-btn" onClick={() => setEditLabel(c)} title="Cambiar nombre">
                      {c.label || 'Sin nombre'} <Pencil size={10} />
                    </button>
                    {c.expires_at ? (
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: expired || dl <= 7 ? 'var(--color-warn)' : undefined }}>
                        <Clock size={11} /> {expired ? `Expiró ${fDate(c.expires_at)}` : `${dl}d · ${fDate(c.expires_at)}`}
                      </span>
                    ) : <span>Sin expiración</span>}
                    {c.phone && <span className="mono" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}><Phone size={10} /> {c.phone}</span>}
                  </div>
                </div>

                <div className="code-card-actions">
                  {cleanPh.length >= 7
                    ? <IconBtn title="Enviar por WhatsApp" tone="wa" solid size={36} href={waUrl(c.phone, inviteMessage(c.code, c.label))}><WhatsAppIcon size={16} /></IconBtn>
                    : <IconBtn title="Enviar por WhatsApp" tone="wa" size={36} onClick={() => setWaModal({ code: c.code, label: c.label, phone: '' })}><WhatsAppIcon size={16} /></IconBtn>}
                  {live && <IconBtn title="Asignarle correos" size={36} onClick={() => navigate('/app/assignments', { state: { inviteCodeId: c.id } })}><Share2 size={15} /></IconBtn>}
                  <IconBtn title="Copiar enlace de acceso" size={36} tone={copied === `link:${c.code}` ? 'success' : 'brand'} onClick={() => handleCopyLink(c.code)}>
                    {copied === `link:${c.code}` ? <Check size={15} /> : <Link2 size={15} />}
                  </IconBtn>
                  <IconBtn title="Editar número de WhatsApp" tone="wa" size={36} onClick={() => setEditPhone(c)}><Phone size={14} /></IconBtn>
                  <IconBtn title="Editar expiración / renovar" size={36} onClick={() => setEditExpiry(c)}><CalendarClock size={15} /></IconBtn>
                  <IconBtn title={c.active ? 'Desactivar' : 'Activar'} tone={c.active ? 'warn' : 'success'} size={36} onClick={() => setConfirm({ action: 'toggle', code: c })}><Power size={15} /></IconBtn>
                  <IconBtn title="Eliminar código" tone="danger" size={36} onClick={() => setConfirm({ action: 'delete', code: c })}><Trash2 size={15} /></IconBtn>
                </div>
              </div>
            )
          })}
        </div>
      )}

      {showAdd    && <NewCodeModal onDone={handleCreated} onClose={() => setShowAdd(false)} />}
      {editExpiry && <EditExpiryModal code={editExpiry} onDone={() => { setEditExpiry(null); toast('Expiración actualizada'); load() }} onClose={() => setEditExpiry(null)} />}
      {waModal    && <WhatsAppModal {...waModal} onClose={() => setWaModal(null)} />}
      {editLabel  && <EditLabelModal code={editLabel} onDone={() => { setEditLabel(null); toast('Nombre actualizado'); load() }} onClose={() => setEditLabel(null)} />}
      {editPhone  && <EditPhoneModal code={editPhone} onDone={() => { setEditPhone(null); toast('Número actualizado'); load() }} onClose={() => setEditPhone(null)} />}

      {confirm && (
        <ConfirmDialog loading={busy} onCancel={() => setConfirm(null)} onConfirm={runConfirm}
          tone={confirm.action === 'delete' ? 'danger' : confirm.code.active ? 'brand' : 'success'}
          icon={confirm.action === 'delete' ? Trash2 : Power}
          title={confirm.action === 'delete' ? 'Eliminar código' : confirm.code.active ? 'Desactivar código' : 'Activar código'}
          confirmLabel={confirm.action === 'delete' ? 'Eliminar' : confirm.code.active ? 'Desactivar' : 'Activar'}
          message={confirm.action === 'delete'
            ? <>Se eliminará <strong className="mono">{confirm.code.code}</strong>{confirm.code.label ? <> ({confirm.code.label})</> : null}. El distribuidor perderá el acceso.</>
            : confirm.code.active
              ? <>El distribuidor con <strong className="mono">{confirm.code.code}</strong> no podrá entrar hasta que lo reactives.</>
              : <>El distribuidor con <strong className="mono">{confirm.code.code}</strong> podrá volver a entrar.</>} />
      )}
    </div>
  )
}
