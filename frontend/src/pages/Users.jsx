import { useState, useEffect } from 'react'
import { useAuth } from '../context/useAuth'
import {
  UserCheck, UserX, Trash2, X, Check, Copy, ShieldCheck, Clock, Users as UsersIcon,
  Edit2, Shield, CalendarClock, KeyRound, Coins, Hash, UserRound, Phone, AlertTriangle, Palette,
} from 'lucide-react'
import { toast } from '../components/Toaster'
import ExpiryActionModal from '../components/ExpiryActionModal'
import { PageHeader, Tiles, Notice, Modal, ConfirmDialog, CheckRow, IconBtn, SearchInput, WhatsAppIcon, PhoneInput, waUrl } from '../components/ui'
import { daysLeft, fDate } from '../lib/dates'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

const ROLES = {
  user:         { label: 'Usuario',      cls: 'badge-gray',   desc: 'Acceso básico, gestiona sus propias cuentas' },
  proveedor:    { label: 'Proveedor',    cls: 'badge-violet', desc: 'Registra correos y los asigna a distribuidores' },
  distribuidor: { label: 'Distribuidor', cls: 'badge-cyan',   desc: 'Solo accede a códigos de correos asignados' },
}
const STATUS = {
  pending:  { label: 'Pendiente', cls: 'badge-yellow' },
  active:   { label: 'Activo',    cls: 'badge-green' },
  expired:  { label: 'Expirado',  cls: 'badge-red' },
  inactive: { label: 'Inactivo',  cls: 'badge-red' },
}
// Dos filtros independientes: se combinan (p. ej. Proveedores + Activos)
const ROLE_FILTERS   = { all: 'Todos', proveedor: 'Proveedores', distribuidor: 'Distribuidores', user: 'Usuarios' }
const STATUS_FILTERS = { all: 'Todos', active: 'Activos', expiring: 'Por vencer', inactive: 'Inactivos', pending: 'Pendientes' }

/* ── Modales ──────────────────────────────────────────── */
function EditLimitModal({ user, onSave, onClose }) {
  const [limit,     setLimit]     = useState(user.email_limit === -1 ? '' : user.email_limit)
  const [unlimited, setUnlimited] = useState(user.email_limit === -1)
  const [error,     setError]     = useState('')
  const save = () => {
    if (unlimited) return onSave(user.id, -1)
    const n = Number(limit)
    if (!Number.isInteger(n) || n < 1) return setError('Ingresa un número mayor a 0')
    onSave(user.id, n)
  }
  return (
    <Modal title="Límite de correos" subtitle={user.name} icon={Hash} width={380} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={save}><Check size={14} /> Guardar</button></>}>
      <div>
        <label className="label">Cantidad permitida</label>
        <input type="number" min="1" max="999" value={limit} onChange={e => { setLimit(e.target.value); setError('') }} disabled={unlimited} placeholder="Ej: 5" className="input-field" />
      </div>
      <CheckRow on={unlimited} onClick={() => { setUnlimited(u => !u); setLimit(''); setError('') }}>Ilimitado</CheckRow>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

function EditCostModal({ user, onSave, onClose }) {
  const [cost, setCost] = useState(user.monthly_cost || '')
  return (
    <Modal title="Costo mensual" subtitle={user.name} icon={Coins} width={360} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={() => onSave(user.id, cost ? Number(cost) : null)}><Check size={14} /> Guardar</button></>}>
      <div>
        <label className="label">Monto en soles (S/)</label>
        <input type="number" min="0" step="0.50" value={cost} onChange={e => setCost(e.target.value)} placeholder="Ej: 20.00" className="input-field" autoFocus />
        <p className="hint">Se usa en el mensaje de renovación por WhatsApp.</p>
      </div>
    </Modal>
  )
}

function EditPhoneModal({ user, onSave, onClose }) {
  const [phone, setPhone] = useState(user.phone || '')
  const [error, setError] = useState('')
  const save = () => {
    const clean = phone.replace(/\D/g, '')
    if (phone.trim() && clean.length < 7) return setError('Número inválido — incluye el código de país')
    onSave(user.id, phone.trim())
  }
  return (
    <Modal title="WhatsApp" subtitle={user.name} icon={Phone} iconTone="wa" width={380} onClose={onClose}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={save}><Check size={14} /> Guardar</button></>}>
      <div>
        <label className="label">Número de WhatsApp</label>
        <PhoneInput value={phone} onChange={e => { setPhone(e.target.value); setError('') }} autoFocus />
        <p className="hint">Con código de país (+51 para Perú). Déjalo vacío para quitarlo.</p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

function RoleModal({ user, onSave, onClose }) {
  const [role, setRole] = useState(user.role || 'user')
  return (
    <Modal title="Cambiar rol" subtitle={user.name} icon={Shield} width={400} onClose={onClose} bodyGap={8}
      footer={<><button className="btn-ghost" onClick={onClose}>Cancelar</button><button className="btn-primary" onClick={() => onSave(user.id, role)}><Check size={14} /> Guardar rol</button></>}>
      {Object.entries(ROLES).map(([key, cfg]) => (
        <button key={key} type="button" onClick={() => setRole(key)} className={`select-row${role === key ? ' on' : ''}`} style={{ padding: '12px 14px' }}>
          <span className={`badge ${cfg.cls}`} style={{ width: 34, height: 34, padding: 0, justifyContent: 'center', borderRadius: 10 }}><Shield size={15} /></span>
          <span style={{ flex: 1, minWidth: 0 }}>
            <span style={{ display: 'block', fontWeight: 700 }}>{cfg.label}</span>
            <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 500 }}>{cfg.desc}</span>
          </span>
          {role === key && <Check size={16} style={{ color: 'var(--violet-light)' }} />}
        </button>
      ))}
    </Modal>
  )
}

/* ══ Página ════════════════════════════════════════════ */
export default function Users() {
  const { users, fetchUsers, toggleUserActive, approveUser, deleteUser, updateUserLimit } = useAuth()
  const [search,        setSearch]        = useState('')
  const [roleF,         setRoleF]         = useState('all')
  const [statusF,       setStatusF]       = useState('all')
  const [provFilter,    setProvFilter]    = useState('all')
  const [confirm,       setConfirm]       = useState(null)
  const [editLimit,     setEditLimit]     = useState(null)
  const [editRole,      setEditRole]      = useState(null)
  const [editExpiry,    setEditExpiry]    = useState(null)
  const [editCost,      setEditCost]      = useState(null)
  const [editPhone,     setEditPhone]     = useState(null)
  const [copied,        setCopied]        = useState(null)
  const [loadingAction, setLoadingAction] = useState(false)
  const [loaded,        setLoaded]        = useState(false)

  const apiV = useApiVersion()
  useEffect(() => { fetchUsers().finally(() => setLoaded(true)) }, [apiV])

  const nonAdmins     = (users || []).filter(u => u.role !== 'admin')
  const proveedores   = nonAdmins.filter(u => u.role === 'proveedor')
  const proveedorById = Object.fromEntries(proveedores.map(p => [p.id, p]))

  // PATCH genérico con overlay + toast
  const patch = async (path, body, okMsg, close) => {
    setLoadingAction(true)
    try {
      const res  = await fetch(`${API}/users/${path}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) toast(res.status === 404 ? 'Falta actualizar el backend (users.js)' : (data.message || 'Error'), 'error')
      else { await fetchUsers(); close?.(); toast(okMsg) }
    } catch { toast('Error de conexión', 'error') }
    setLoadingAction(false)
  }

  const saveExpiry = async (body) => {
    try {
      const res  = await fetch(`${API}/users/${editExpiry.id}/expiry`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) return { error: data.message || 'Error' }
      await fetchUsers(); setEditExpiry(null); toast('Expiración actualizada')
      return { ok: true }
    } catch { return { error: 'Error de conexión' } }
  }

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopied(text); setTimeout(() => setCopied(null), 2000)
  }

  const handleConfirm = async () => {
    setLoadingAction(true)
    const { action, user: u } = confirm
    try {
      if      (action === 'delete')  { await deleteUser(u.id);       toast(`${u.name} eliminado`, 'warn') }
      else if (action === 'toggle')  { await toggleUserActive(u.id); toast(`${u.name} ${u.active ? 'desactivado' : 'activado'}`, u.active ? 'warn' : 'success') }
      else if (action === 'approve') { await approveUser(u.id);      toast(`${u.name} aprobado`) }
    } catch { toast('Error de conexión', 'error') }
    setConfirm(null); setLoadingAction(false)
  }

  const getStatus = (u) => {
    if (u.pending) return 'pending'
    if (!u.active) return 'inactive'
    if (u.expires_at && new Date(u.expires_at) < new Date()) return 'expired'
    return 'active'
  }
  const matchRole   = (u, f) => f === 'all' || u.role === f
  const matchStatus = (u, f) => {
    const st = getStatus(u)
    if (f === 'all')      return true
    if (f === 'pending')  return u.pending
    if (f === 'active')   return st === 'active'
    if (f === 'inactive') return st === 'inactive' || st === 'expired'
    if (f === 'expiring') { const d = daysLeft(u.expires_at); return st === 'active' && d !== null && d <= 7 }
    return true
  }

  const q = search.toLowerCase()
  const filtered = nonAdmins.filter(u => {
    const prov = u.provider_id ? proveedorById[u.provider_id] : null
    const hay  = [u.name, u.email, u.invite_code, u.phone, u.panel_name, prov?.name].filter(Boolean).join(' ').toLowerCase()
    const matchProv = provFilter === 'all' || u.id === provFilter || u.provider_id === provFilter
    return hay.includes(q) && matchRole(u, roleF) && matchStatus(u, statusF) && matchProv
  })

  const expiringSoon = nonAdmins.filter(u => { const d = daysLeft(u.expires_at); return d !== null && d >= 0 && d <= 7 && !u.pending }).length
  const activeProv   = provFilter !== 'all' ? proveedores.find(p => p.id === provFilter) : null

  const rows = filtered.map(u => {
    const isDistrib   = u.role === 'distribuidor' && !!u.invite_code
    const isProveedor = u.role === 'proveedor'
    const dl          = daysLeft(u.expires_at)
    const cleanPhone  = (u.phone || '').replace(/\D/g, '')
    const renewMsg    = `Hola ${u.name}, tu acceso al panel vence en ${dl} día${dl !== 1 ? 's' : ''}.\n\n¿Deseas renovar?` +
      (u.monthly_cost ? `\n\nCosto de renovación: S/ ${Number(u.monthly_cost).toFixed(2)}/mes` : '')
    return {
      u, isDistrib, isProveedor, dl, renewMsg,
      st: getStatus(u),
      prov: u.provider_id ? proveedorById[u.provider_id] : null,
      role: ROLES[u.role] || ROLES.user,
      showRenew: isProveedor && u.expires_at && dl !== null && dl <= 7 && dl > 0 && cleanPhone.length >= 7,
    }
  })

  /* ── Celdas (las comparten la tabla y las tarjetas) ── */
  const Identity = ({ r }) => (
    <div className="u-ident">
      <div className="u-avatar" data-kind={r.isDistrib ? 'dist' : 'brand'} style={{ width: 36, height: 36 }}>{(r.u.name?.[0] || 'D').toUpperCase()}</div>
      <div style={{ minWidth: 0 }}>
        <p className="ellipsis u-name">{r.u.name}</p>
        {r.isDistrib ? (
          <div className="u-sub">
            <span className="mono" style={{ color: 'var(--brand-2)', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 3 }}><KeyRound size={10} /> {r.u.invite_code}</span>
            <button onClick={() => handleCopy(r.u.invite_code)} title="Copiar código" className="mini-x">{copied === r.u.invite_code ? <Check size={11} /> : <Copy size={11} />}</button>
          </div>
        ) : <p className="mono ellipsis u-sub">{r.u.email}</p>}
        {r.prov && (
          <button onClick={() => setProvFilter(r.prov.id)} className="u-tag" title={`Ver todo de ${r.prov.name}`}>
            <UserRound size={10} /> de {r.prov.name}
          </button>
        )}
        {r.isProveedor && r.u.panel_name && (
          <span className="u-tag static" title="Nombre de su panel"><Palette size={10} /> {r.u.panel_name}</span>
        )}
      </div>
    </div>
  )
  const RoleStatus = ({ r }) => (
    <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <button onClick={() => !r.isDistrib && setEditRole(r.u)} disabled={r.isDistrib} className={`badge ${r.role.cls} badge-btn`} title={r.isDistrib ? '' : 'Cambiar rol'}>
        {r.role.label} {!r.isDistrib && <Edit2 size={9} />}
      </button>
      <span className={`badge ${STATUS[r.st].cls}`}>{STATUS[r.st].label}</span>
    </div>
  )
  const Expiry = ({ r }) => {
    const tone = r.dl === null ? '' : r.dl < 0 ? 'danger' : r.dl <= 7 ? 'warn' : 'ok'
    return (
      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        <div className={`exp-box exp-${tone || 'none'}`}>
          <strong>{r.u.expires_at ? (r.dl < 0 ? 'Vencido' : r.dl === 0 ? 'Hoy' : `${r.dl} día${r.dl !== 1 ? 's' : ''}`) : 'Sin límite'}</strong>
          {r.u.expires_at && <span className="mono">{fDate(r.u.expires_at)}</span>}
        </div>
        {r.isDistrib
          ? <span title="Se gestiona desde el código del proveedor" style={{ display: 'flex', color: 'var(--text-hint)' }}><KeyRound size={12} /></span>
          : <IconBtn title="Editar / renovar" size={28} onClick={() => setEditExpiry(r.u)}><CalendarClock size={14} /></IconBtn>}
        {r.showRenew && <IconBtn title={`Avisar renovación a ${r.u.name}`} tone="wa" solid size={28} href={waUrl(r.u.phone, r.renewMsg)}><WhatsAppIcon size={12} /></IconBtn>}
      </div>
    )
  }
  const Plan = ({ r }) => (
    <div className="u-plan">
      <button onClick={() => !r.isDistrib && setEditLimit(r.u)} disabled={r.isDistrib} className="plan-chip" title="Límite de correos">
        <Hash size={11} /> <strong>{r.u.email_limit === -1 ? '∞' : r.u.email_limit}</strong> correos
      </button>
      {r.isProveedor && (
        <button onClick={() => setEditCost(r.u)} className="plan-chip" title="Costo mensual">
          <Coins size={11} /> <strong>{r.u.monthly_cost ? `S/ ${Number(r.u.monthly_cost).toFixed(2)}` : '—'}</strong>
        </button>
      )}
    </div>
  )
  const Phone2 = ({ r }) => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
      {r.u.phone
        ? <IconBtn title={`Abrir WhatsApp ${r.u.phone}`} tone="wa" solid size={28} href={waUrl(r.u.phone)}><WhatsAppIcon size={13} /></IconBtn>
        : null}
      <button onClick={() => setEditPhone(r.u)} className="phone-btn" title="Editar número">
        <span className="mono ellipsis">{r.u.phone || 'Agregar'}</span> <Edit2 size={10} />
      </button>
    </div>
  )
  const Actions = ({ r }) => (
    <div style={{ display: 'flex', gap: 6, justifyContent: 'flex-end' }}>
      {r.u.pending
        ? <IconBtn title="Aprobar" tone="success" solid size={32} onClick={() => setConfirm({ user: r.u, action: 'approve' })}><UserCheck size={15} /></IconBtn>
        : <IconBtn title={r.u.active ? 'Desactivar' : 'Activar'} tone={r.u.active ? 'warn' : 'success'} solid size={32} onClick={() => setConfirm({ user: r.u, action: 'toggle' })}>
            {r.u.active ? <UserX size={15} /> : <UserCheck size={15} />}
          </IconBtn>}
      <IconBtn title="Eliminar" tone="danger" solid size={32} onClick={() => setConfirm({ user: r.u, action: 'delete' })}><Trash2 size={15} /></IconBtn>
    </div>
  )

  return (
    <div style={{ maxWidth: 1200 }}>
      <PageHeader eyebrow={['Administración', 'Usuarios']} title="Gestión de usuarios" subtitle="Proveedores, distribuidores y usuarios del panel" />

      <Tiles className="anim-fade-up-1 tiles-4" items={[
        { label: 'Total',           value: nonAdmins.length,                                   icon: UsersIcon,     tone: 'brand' },
        { label: 'Activos',         value: nonAdmins.filter(u => getStatus(u) === 'active').length, icon: ShieldCheck, tone: 'success' },
        { label: 'Pendientes',      value: nonAdmins.filter(u => u.pending).length,            icon: Clock,         tone: nonAdmins.some(u => u.pending) ? 'warn' : 'muted' },
        { label: 'Vencen en 7 días', value: expiringSoon,                                      icon: AlertTriangle, tone: expiringSoon ? 'danger' : 'muted' },
      ]} />

      <div className="toolbar anim-fade-up-2">
        <SearchInput value={search} onChange={setSearch} className="" style={{ flex: 1, minWidth: 220, marginBottom: 0 }} placeholder="Buscar por nombre, correo, código, teléfono o panel..." />
        {proveedores.length > 0 && (
          <select value={provFilter} onChange={e => setProvFilter(e.target.value)} className={`input-field${provFilter !== 'all' ? ' is-active' : ''}`} style={{ width: 'auto', minWidth: 190, cursor: 'pointer' }}>
            <option value="all">Todos los proveedores</option>
            {proveedores.map(p => <option key={p.id} value={p.id}>{p.name}{p.panel_name ? ` · ${p.panel_name}` : ''}</option>)}
          </select>
        )}
      </div>

      <div className="filter-row anim-fade-up-2">
        <div className="filter-group">
          <span className="filter-cap">Rol</span>
          <div className="seg">
            {Object.keys(ROLE_FILTERS).map(f => (
              <button key={f} className={roleF === f ? 'active' : ''} onClick={() => setRoleF(f)}>
                {ROLE_FILTERS[f]} <span className="count">{nonAdmins.filter(u => matchRole(u, f) && matchStatus(u, statusF)).length}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="filter-group">
          <span className="filter-cap">Estado</span>
          <div className="seg">
            {Object.keys(STATUS_FILTERS).map(f => (
              <button key={f} className={statusF === f ? 'active' : ''} onClick={() => setStatusF(f)}>
                {STATUS_FILTERS[f]} <span className="count">{nonAdmins.filter(u => matchStatus(u, f) && matchRole(u, roleF)).length}</span>
              </button>
            ))}
          </div>
        </div>
        {(roleF !== 'all' || statusF !== 'all') && (
          <button className="btn-ghost btn-sm" onClick={() => { setRoleF('all'); setStatusF('all') }}><X size={12} /> Limpiar</button>
        )}
        {activeProv && (
          <span className="chip active static">
            <UserRound size={13} /> {activeProv.name}
            <button onClick={() => setProvFilter('all')} className="mini-x" aria-label="Quitar filtro"><X size={13} /></button>
          </span>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="card anim-fade-up-3" style={{ padding: 60, textAlign: 'center' }}>
          {!loaded ? <span className="spinner" style={{ width: 28, height: 28, borderWidth: 3, display: 'inline-block' }} /> : (
            <>
              <UsersIcon size={28} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.4 }} />
              <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 }}>No hay usuarios que coincidan</p>
            </>
          )}
        </div>
      ) : (
        <>
          {/* Escritorio */}
          <div className="card anim-fade-up-3 users-table">
            <table className="data-table">
              <thead>
                <tr><th style={{ width: '30%' }}>Usuario</th><th>Rol · estado</th><th>Vence</th><th>Plan</th><th>WhatsApp</th><th style={{ textAlign: 'right' }}>Acciones</th></tr>
              </thead>
              <tbody>
                {rows.map(r => (
                  <tr key={r.u.id}>
                    <td><Identity r={r} /></td>
                    <td><RoleStatus r={r} /></td>
                    <td><Expiry r={r} /></td>
                    <td><Plan r={r} /></td>
                    <td style={{ maxWidth: 170 }}><Phone2 r={r} /></td>
                    <td><Actions r={r} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Móvil / tablet */}
          <div className="users-cards anim-fade-up-3">
            {rows.map(r => (
              <div key={r.u.id} className="card u-card">
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                  <div style={{ flex: 1, minWidth: 0 }}><Identity r={r} /></div>
                  <span className={`badge ${STATUS[r.st].cls}`}>{STATUS[r.st].label}</span>
                </div>
                <div className="u-rows">
                  <div><span>Rol</span><button onClick={() => !r.isDistrib && setEditRole(r.u)} disabled={r.isDistrib} className={`badge ${r.role.cls} badge-btn`}>{r.role.label} {!r.isDistrib && <Edit2 size={9} />}</button></div>
                  <div><span>Vence</span><Expiry r={r} /></div>
                  <div><span>Plan</span><Plan r={r} /></div>
                  <div><span>WhatsApp</span><Phone2 r={r} /></div>
                </div>
                <div className="u-foot">
                  <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>Registro {fDate(r.u.created_at, '—')}</span>
                  <Actions r={r} />
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {confirm && (
        <ConfirmDialog loading={loadingAction} onCancel={() => setConfirm(null)} onConfirm={handleConfirm}
          tone={confirm.action === 'delete' ? 'danger' : confirm.action === 'approve' || !confirm.user.active ? 'success' : 'brand'}
          icon={confirm.action === 'delete' ? Trash2 : confirm.action === 'approve' || !confirm.user.active ? UserCheck : UserX}
          title={confirm.action === 'delete' ? 'Eliminar usuario' : confirm.action === 'approve' ? 'Aprobar usuario' : confirm.user.active ? 'Desactivar usuario' : 'Activar usuario'}
          confirmLabel={confirm.action === 'delete' ? 'Eliminar' : 'Confirmar'}
          message={confirm.action === 'delete' ? <>¿Eliminar permanentemente a <strong>{confirm.user.name}</strong>{confirm.user.role === 'proveedor' ? ' junto con sus correos, códigos y distribuidores' : ''}?</>
            : confirm.action === 'approve' ? <>¿Aprobar la cuenta de <strong>{confirm.user.name}</strong>?</>
            : confirm.user.active ? <>¿Desactivar la cuenta de <strong>{confirm.user.name}</strong>?</>
            : <>¿Reactivar la cuenta de <strong>{confirm.user.name}</strong>?</>} />
      )}
      {editLimit && <EditLimitModal user={editLimit} onClose={() => setEditLimit(null)}
        onSave={async (id, limit) => { setLoadingAction(true); await updateUserLimit(id, limit); setEditLimit(null); setLoadingAction(false); toast('Límite actualizado') }} />}
      {editRole  && <RoleModal user={editRole} onClose={() => setEditRole(null)} onSave={(id, role) => patch(`${id}/role`, { role }, 'Rol actualizado', () => setEditRole(null))} />}
      {editCost  && <EditCostModal user={editCost} onClose={() => setEditCost(null)} onSave={(id, cost) => patch(`${id}/cost`, { cost }, 'Costo actualizado', () => setEditCost(null))} />}
      {editPhone && <EditPhoneModal user={editPhone} onClose={() => setEditPhone(null)} onSave={(id, phone) => patch(`${id}/phone`, { phone }, 'Número actualizado', () => setEditPhone(null))} />}
      {editExpiry && <ExpiryActionModal expiresAt={editExpiry.expires_at} onSubmit={saveExpiry} onClose={() => setEditExpiry(null)}
        subtitle={<span>{editExpiry.name}{editExpiry.monthly_cost ? ` · S/ ${Number(editExpiry.monthly_cost).toFixed(2)}/mes` : ''}</span>} />}

      {loadingAction && !confirm && (
        <div className="busy-overlay"><span className="spinner" style={{ width: 34, height: 34, borderWidth: 3 }} /></div>
      )}
    </div>
  )
}
