import { useState, useEffect } from 'react'
import { useAuth } from '../context/useAuth'
import {
  UserCheck, UserX, Trash2, X, Check, Copy,
  Search, ShieldCheck, Clock, Users as UsersIcon,
  Edit2, Shield, CalendarClock, ChevronDown
} from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

function fDate(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleDateString('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
  })
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}

function WhatsAppIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" style={{ color: '#25d366' }}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}

const ROLE_STYLES = {
  user:         { label: 'Usuario',      bg: 'rgba(255,255,255,0.05)', color: 'var(--text-muted)', border: 'var(--border)'            },
  proveedor:    { label: 'Proveedor',    bg: 'rgba(124,58,237,0.12)',  color: '#c4b5fd',           border: 'rgba(124,58,237,0.25)'    },
  distribuidor: { label: 'Distribuidor', bg: 'rgba(34,197,94,0.1)',    color: '#86efac',           border: 'rgba(34,197,94,0.2)'      },
}
const STATUS_CFG = {
  pending:  { label: 'Pendiente', style: { background: 'rgba(251,191,36,0.1)',  color: '#fbbf24', border: '1px solid rgba(251,191,36,0.25)' } },
  active:   { label: 'Activo',    style: { background: 'rgba(34,197,94,0.12)', color: '#86efac', border: '1px solid rgba(34,197,94,0.2)'   } },
  expired:  { label: 'Expirado',  style: { background: 'rgba(239,68,68,0.12)', color: '#fca5a5', border: '1px solid rgba(239,68,68,0.2)'   } },
  inactive: { label: 'Inactivo',  style: { background: 'rgba(239,68,68,0.1)',  color: '#fca5a5', border: '1px solid rgba(239,68,68,0.18)'  } },
}

/* ── Modals ──────────────────────────────────────────── */
function ConfirmModal({ title, message, onConfirm, onCancel, danger }) {
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 380 }}>
        <div className="modal-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: danger ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', border: `1px solid ${danger ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {danger ? <Trash2 size={20} color="#f87171" /> : <UserCheck size={20} color="#86efac" />}
            </div>
            <div>
              <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>{title}</h3>
              <p style={{ margin: '2px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>Esta acción es inmediata</p>
            </div>
          </div>
        </div>
        <div className="divider" />
        <div className="modal-body">
          <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.6 }}>{message}</p>
        </div>
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onCancel}>Cancelar</button>
          {danger
            ? <button className="btn-danger" onClick={onConfirm}><Trash2 size={14} /> Eliminar</button>
            : <button className="btn-primary" onClick={onConfirm} style={{ padding: '11px 18px' }}><Check size={14} /> Confirmar</button>
          }
        </div>
      </div>
    </div>
  )
}

function EditLimitModal({ user, onSave, onClose }) {
  const [limit, setLimit]         = useState(user.email_limit === -1 ? '' : user.email_limit)
  const [unlimited, setUnlimited] = useState(user.email_limit === -1)
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 360 }}>
        <div className="modal-header">
          <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Límite de correos</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            Usuario: <strong style={{ color: 'var(--text-primary)' }}>{user.name}</strong>
          </p>
          <div>
            <label className="label">Cantidad permitida</label>
            <input type="number" min="1" max="999" value={limit}
              onChange={e => setLimit(e.target.value)} disabled={unlimited}
              placeholder="Ej: 5" className="input-field" />
          </div>
          <button onClick={() => { setUnlimited(u => !u); setLimit('') }}
            style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', cursor: 'pointer', padding: 0, color: unlimited ? '#a78bfa' : 'var(--text-muted)', fontSize: '0.84rem', fontFamily: 'Inter, sans-serif', fontWeight: 500 }}>
            <div style={{ width: 18, height: 18, borderRadius: 5, border: `2px solid ${unlimited ? '#7c3aed' : 'var(--text-muted)'}`, background: unlimited ? '#7c3aed' : 'transparent', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              {unlimited && <Check size={11} color="white" />}
            </div>
            Ilimitado
          </button>
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>

<button
  className="btn-primary"
  onClick={() => {
    if (unlimited) {
      onSave(user.id, -1)
    } else {
      onSave(user.id, Number(limit))
    }
  }}
  style={{ padding: '11px 18px' }}
>
  <Check size={14} /> Guardar
</button>

        </div>
      </div>
    </div>
  )
}

function EditCostModal({ user, onSave, onClose }) {
  const [cost, setCost] = useState(user.monthly_cost || '')
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 340 }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Costo mensual</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.name}</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <div>
            <label className="label">Monto en soles (S/.)</label>
            <input type="number" min="0" step="0.50" value={cost}
              onChange={e => setCost(e.target.value)}
              placeholder="Ej: 20.00" className="input-field" autoFocus />
          </div>
          <p style={{ margin: 0, fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Este monto se usará en el mensaje de renovación por WhatsApp.
          </p>
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={() => onSave(user.id, cost ? Number(cost) : null)} style={{ padding: '11px 18px' }}>
            <Check size={14} /> Guardar
          </button>
        </div>
      </div>
    </div>
  )
}

function RoleModal({ user, onSave, onClose }) {
  const [role, setRole] = useState(user.role || 'user')
  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 360 }}>
        <div className="modal-header">
          <div>
            <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Cambiar rol</h3>
            <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.name}</p>
          </div>
          <button onClick={onClose} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}><X size={18} /></button>
        </div>
        <div className="divider" />
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {Object.entries(ROLE_STYLES).map(([key, cfg]) => (
            <button key={key} onClick={() => setRole(key)}
              style={{ padding: '14px 16px', borderRadius: 14, border: `1px solid ${role === key ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: role === key ? 'rgba(124,58,237,0.1)' : 'var(--input-bg)', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', fontFamily: 'Inter, sans-serif' }}>
              <div style={{ width: 36, height: 36, borderRadius: 10, background: cfg.bg, border: `1px solid ${cfg.border}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                <Shield size={16} color={cfg.color} />
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: '0.88rem', fontWeight: 700, color: role === key ? '#c4b5fd' : 'var(--text-primary)' }}>{cfg.label}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {key === 'user'         && 'Acceso básico, gestiona sus propias cuentas'}
                  {key === 'proveedor'    && 'Registra correos y los asigna a distribuidores'}
                  {key === 'distribuidor' && 'Solo accede a códigos de correos asignados'}
                </div>
              </div>
              {role === key && <Check size={16} color="#a78bfa" />}
            </button>
          ))}
        </div>
        <div className="divider" />
        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>Cancelar</button>
          <button className="btn-primary" onClick={() => onSave(user.id, role)} style={{ padding: '11px 18px' }}>
            <Check size={14} /> Guardar rol
          </button>
        </div>
      </div>
    </div>
  )
}

function ExpiryModal({ user, onSave, onClose }) {
const [days,      setDays]      = useState('')
const [unlimited, setUnlimited] = useState(!user.expires_at)
const [mode,      setMode]      = useState('add')

  const dl = daysLeft(user.expires_at)

  return (
    <div className="overlay">
      <div className="modal" style={{ maxWidth: 380 }}>
        <div className="modal-header">
          <div>
            <h3
              style={{
                margin: 0,
                fontSize: '1rem',
                fontWeight: 700,
                color: 'var(--text-primary)',
              }}
            >
              Expiración de acceso
            </h3>

            <p
              style={{
                margin: '3px 0 0',
                fontSize: '0.75rem',
                color: 'var(--text-muted)',
              }}
            >
              {user.name}
            </p>
          </div>

          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              padding: 4,
              display: 'flex',
            }}
          >
            <X size={18} />
          </button>
        </div>

        <div className="divider" />

        <div
          className="modal-body"
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 16,
          }}
        >
          {user.expires_at && (
            <div
              style={{
                padding: '10px 14px',
                borderRadius: 12,
                background:
                  dl !== null && dl <= 0
                    ? 'rgba(239,68,68,0.08)'
                    : 'rgba(251,191,36,0.08)',
                border: `1px solid ${
                  dl !== null && dl <= 0
                    ? 'rgba(239,68,68,0.2)'
                    : 'rgba(251,191,36,0.2)'
                }`,
                fontSize: '0.78rem',
                color:
                  dl !== null && dl <= 0
                    ? '#fca5a5'
                    : '#fbbf24',
              }}
            >
              {dl !== null && dl <= 0
                ? `⚠ Expirado el ${fDate(user.expires_at)}`
                : `Expira: ${fDate(user.expires_at)} (${dl} días restantes)`}
            </div>
          )}

          <div>
            <label className="label">Acción</label>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: 8,
                marginBottom: 12,
              }}
            >
              {[
                { id: 'add', label: '+ Sumar desde hoy' },
                { id: 'set', label: '📅 Fecha exacta' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => {
                    setMode(opt.id)
                    setDays('')
                  }}
                  style={{
                    padding: '9px 12px',
                    borderRadius: 12,
                    border: `1px solid ${
                      mode === opt.id
                        ? 'rgba(124,58,237,0.4)'
                        : 'var(--border)'
                    }`,
                    background:
                      mode === opt.id
                        ? 'rgba(124,58,237,0.12)'
                        : 'var(--input-bg)',
                    color:
                      mode === opt.id
                        ? '#c4b5fd'
                        : 'var(--text-secondary)',
                    fontSize: '0.78rem',
                    fontWeight: 600,
                    cursor: 'pointer',
                    fontFamily: 'Inter, sans-serif',
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {mode === 'add' && (
              <>
                <label className="label">
                  Días desde hoy
                </label>

                <div
                  style={{
                    display: 'grid',
                    gridTemplateColumns: 'repeat(4,1fr)',
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  {[7, 15, 30, 60].map((d) => (
                    <button
                      key={d}
                      type="button"
                      onClick={() => {
                        setDays(d)
                        setUnlimited(false)
                      }}
                      style={{
                        padding: '10px 0',
                        borderRadius: 12,
                        border: `1px solid ${
                          days === d && !unlimited
                            ? 'rgba(124,58,237,0.5)'
                            : 'var(--border)'
                        }`,
                        background:
                          days === d && !unlimited
                            ? 'rgba(124,58,237,0.12)'
                            : 'var(--input-bg)',
                        color:
                          days === d && !unlimited
                            ? '#c4b5fd'
                            : 'var(--text-secondary)',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        fontFamily: 'Inter, sans-serif',
                      }}
                    >
                      {d}
                    </button>
                  ))}
                </div>

                <input
                  type="number"
                  min="1"
                  max="3650"
                  value={days}
                  onChange={(e) => {
                    setDays(
                      e.target.value === ''
                        ? ''
                        : Number(e.target.value)
                    )
                    setUnlimited(false)
                  }}
                  placeholder="O días personalizados"
                  className="input-field"
                  disabled={unlimited}
                />
              </>
            )}

            {mode === 'set' && (
              <>
                <label className="label">
                  Nueva fecha de expiración
                </label>

                <input
                  type="date"
                  value={days}
                  onChange={(e) => {
                    setDays(e.target.value)
                    setUnlimited(false)
                  }}
                  className="input-field"
                  min={new Date().toISOString().split('T')[0]}
                />

                <p
                  className="mono"
                  style={{
                    margin: '5px 0 0',
                    fontSize: '0.62rem',
                    color: 'var(--text-muted)',
                  }}
                >
                  Pon la fecha exacta que quieres que sea la
                  nueva expiración.
                </p>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() => {
              setUnlimited((u) => !u)
              setDays('')
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 10,
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              padding: 0,
              color: unlimited ? '#a78bfa' : 'var(--text-muted)',
              fontSize: '0.84rem',
              fontFamily: 'Inter, sans-serif',
              fontWeight: 500,
            }}
          >
            <div
              style={{
                width: 18,
                height: 18,
                borderRadius: 5,
                border: `2px solid ${
                  unlimited ? '#7c3aed' : 'var(--text-muted)'
                }`,
                background: unlimited ? '#7c3aed' : 'transparent',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                flexShrink: 0,
              }}
            >
              {unlimited && <Check size={11} color="white" />}
            </div>

            Sin expiración (ilimitado)
          </button>
        </div>

        <div className="divider" />

        <div className="modal-footer">
          <button className="btn-ghost" onClick={onClose}>
            Cancelar
          </button>


<button
  className="btn-primary"
  onClick={() => {
    if (unlimited) {
      onSave(user.id, 0)
      return
    }

    if (mode === 'set') {
      if (!days || typeof days !== 'string') {
        alert('Selecciona una fecha')
        return
      }

      const selectedDate = new Date(`${days}T00:00:00`)
      const today = new Date()
      today.setHours(0, 0, 0, 0)

      const diff = Math.round(
        (selectedDate.getTime() - today.getTime()) / 86400000
      )

      if (Number.isNaN(selectedDate.getTime()) || diff < 1) {
        alert('Selecciona una fecha futura válida')
        return
      }

      onSave(user.id, diff)
      return
    }

    const numericDays = Number(days)

    if (
      !Number.isInteger(numericDays) ||
      numericDays < 1 ||
      numericDays > 3650
    ) {
      alert('Ingresa entre 1 y 3650 días')
      return
    }

    onSave(user.id, numericDays)
  }}
  style={{ padding: '11px 18px' }}
>
  <Check size={14} /> Guardar
</button>

        </div>
      </div>
    </div>
  )
}

/* ── Main ────────────────────────────────────────────── */
export default function Users() {
  const { users, fetchUsers, toggleUserActive, approveUser, deleteUser, updateUserLimit } = useAuth()
  const [search,        setSearch]        = useState('')
  const [filter,        setFilter]        = useState('all')
  const [provFilter,    setProvFilter]    = useState('all')
  const [confirm,       setConfirm]       = useState(null)
  const [editLimit,     setEditLimit]     = useState(null)
  const [editRole,      setEditRole]      = useState(null)
  const [editExpiry,    setEditExpiry]    = useState(null)
  const [editCost,      setEditCost]      = useState(null)
  const [copied,        setCopied]        = useState(null)
  const [loadingAction, setLoadingAction] = useState(false)

  useEffect(() => { fetchUsers() }, [])

  const nonAdmins   = (users || []).filter(u => u.role !== 'admin')
  const proveedores = nonAdmins.filter(u => u.role === 'proveedor')
  const proveedorById = Object.fromEntries(proveedores.map(p => [p.id, p]))

  const handleChangeRole = async (id, role) => {
    setLoadingAction(true)
    await fetch(`${API}/users/${id}/role`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ role }) })
    await fetchUsers()
    setEditRole(null)
    setLoadingAction(false)
  }

  const handleSaveExpiry = async (id, days) => {
    setLoadingAction(true)
    await fetch(`${API}/users/${id}/expiry`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify({ days }) })
    await fetchUsers()
    setEditExpiry(null)
    setLoadingAction(false)
  }

  const handleSaveCost = async (id, cost) => {
    setLoadingAction(true)
    await fetch(`${API}/users/${id}/cost`, {
      method: 'PATCH', headers: authHeaders(),
      body: JSON.stringify({ cost })
    })
    await fetchUsers()
    setEditCost(null)
    setLoadingAction(false)
  }

  const handleCopy = (text) => {
    navigator.clipboard.writeText(text)
    setCopied(text)
    setTimeout(() => setCopied(null), 2000)
  }

  const handleConfirm = async () => {
    setLoadingAction(true)
    if      (confirm.action === 'delete')  await deleteUser(confirm.user.id)
    else if (confirm.action === 'toggle')  await toggleUserActive(confirm.user.id)
    else if (confirm.action === 'approve') await approveUser(confirm.user.id)
    setConfirm(null)
    setLoadingAction(false)
  }

  const getStatus = (u) => {
    if (u.pending) return 'pending'
    if (!u.active) return 'inactive'
    if (u.expires_at && new Date(u.expires_at) < new Date()) return 'expired'
    return 'active'
  }

  const filtered = nonAdmins.filter(u => {
    const prov       = u.provider_id ? proveedorById[u.provider_id] : null
    const provName   = prov?.name || ''
    const q          = search.toLowerCase()
    const searchTarget = [u.name, u.email, u.invite_code || '', u.phone || '', provName].join(' ').toLowerCase()
    const matchSearch = searchTarget.includes(q)
    const st = getStatus(u)
    const matchFilter =
      filter === 'pending'      ? u.pending :
      filter === 'active'       ? st === 'active' :
      filter === 'inactive'     ? (st === 'inactive' || st === 'expired') :
      filter === 'proveedor'    ? u.role === 'proveedor' :
      filter === 'distribuidor' ? u.role === 'distribuidor' : true
    const matchProv =
      provFilter === 'all' ? true :
      u.id === provFilter  ? true :
      u.provider_id === provFilter
    return matchSearch && matchFilter && matchProv
  })

  const summary = {
    total:   nonAdmins.length,
    active:  nonAdmins.filter(u => getStatus(u) === 'active').length,
    pending: nonAdmins.filter(u => u.pending).length,
  }

  const ICONS  = { total: UsersIcon, active: ShieldCheck, pending: Clock }
  const COLORS = {
    total:   ['rgba(124,58,237,0.12)', 'rgba(124,58,237,0.2)', '#a78bfa'],
    active:  ['rgba(34,197,94,0.1)',   'rgba(34,197,94,0.2)',  '#86efac'],
    pending: ['rgba(251,191,36,0.1)',  'rgba(251,191,36,0.2)', '#fbbf24'],
  }

  const activeProvFilter = provFilter !== 'all' ? proveedores.find(p => p.id === provFilter) : null

  return (
    <div style={{ maxWidth: 1200 }}>
      {/* Header */}
      <div className="anim-fade-up" style={{ marginBottom: 28 }}>
        <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>ADMINISTRACIÓN · USUARIOS</p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>Gestión de usuarios</h1>
      </div>

      {/* Stats */}
      <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
        {['total', 'active', 'pending'].map(k => {
          const Icon = ICONS[k]
          const [bg, border, fg] = COLORS[k]
          return (
            <div key={k} style={{ background: bg, border: `1px solid ${border}`, borderRadius: 16, padding: '16px 20px', display: 'flex', alignItems: 'center', gap: 14 }}>
              <div style={{ width: 38, height: 38, borderRadius: 10, background: 'rgba(255,255,255,0.05)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={17} color={fg} />
              </div>
              <div>
                <div style={{ fontSize: '1.6rem', fontWeight: 800, color: fg, lineHeight: 1 }}>{summary[k]}</div>
                <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
                  {{ total: 'Total', active: 'Activos', pending: 'Pendientes' }[k]}
                </div>
              </div>
            </div>
          )
        })}
      </div>

      {/* Filters */}
      <div className="anim-fade-up-2" style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220, position: 'relative' }}>
          <Search size={15} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', pointerEvents: 'none' }} />
          <input value={search} onChange={e => setSearch(e.target.value)}
            placeholder="Buscar por nombre, correo, código, teléfono o proveedor..."
            className="input-field" style={{ paddingLeft: 40 }} />
        </div>

        {proveedores.length > 0 && (
          <div style={{ minWidth: 180 }}>
            <select value={provFilter} onChange={e => setProvFilter(e.target.value)}
              className="input-field"
              style={{
                cursor: 'pointer',
                background: provFilter !== 'all' ? 'rgba(124,58,237,0.12)' : undefined,
                borderColor: provFilter !== 'all' ? 'rgba(124,58,237,0.4)' : undefined,
                color: provFilter !== 'all' ? '#c4b5fd' : undefined,
                fontSize: '0.8rem', fontWeight: provFilter !== 'all' ? 600 : 400,
              }}>
              <option value="all">Todos los proveedores</option>
              {proveedores.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        )}
      </div>

      {/* Filtros rol/estado */}
      <div className="anim-fade-up-2" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
        {['all','pending','active','inactive','proveedor','distribuidor'].map(f => (
          <button key={f} onClick={() => setFilter(f)}
            style={{ padding: '9px 14px', borderRadius: 14, border: `1px solid ${filter === f ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: filter === f ? 'rgba(124,58,237,0.12)' : 'transparent', color: filter === f ? 'var(--violet-bright)' : 'var(--text-muted)', fontSize: '0.76rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
            {{ all:'Todos', pending:'Pendientes', active:'Activos', inactive:'Inactivos', proveedor:'Proveedores', distribuidor:'Distribuidores' }[f]}
          </button>
        ))}
        {activeProvFilter && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '9px 12px', borderRadius: 14, background: 'rgba(124,58,237,0.15)', border: '1px solid rgba(124,58,237,0.35)', fontSize: '0.76rem', color: '#c4b5fd', fontWeight: 600 }}>
            <span>👤 {activeProvFilter.name}</span>
            <button onClick={() => setProvFilter('all')} style={{ background: 'none', border: 'none', color: '#a78bfa', cursor: 'pointer', padding: 0, display: 'flex', marginLeft: 2 }}>
              <X size={13} />
            </button>
          </div>
        )}
      </div>

      {/* Table */}
      <div className="card anim-fade-up-3" style={{ overflowX: 'auto' }}>
        {filtered.length === 0 ? (
          <div style={{ padding: 60, textAlign: 'center' }}>
            <UsersIcon size={28} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.4 }} />
            <p style={{ color: 'var(--text-muted)', fontSize: '0.84rem', margin: 0 }}>
              {(users || []).length === 0 ? 'Cargando usuarios...' : 'No hay usuarios que coincidan'}
            </p>
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 980 }}>
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Usuario / Código', 'Proveedor', 'WhatsApp', 'Rol', 'Estado', 'Límite', 'Costo', 'Expira', 'Registro', 'Acciones'].map(h => (
                  <th key={h} style={{ padding: '14px 12px', textAlign: 'left', fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.1em', fontFamily: 'JetBrains Mono,monospace', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((u, i) => {
                const st         = getStatus(u)
                const stCfg      = STATUS_CFG[st]
                const roleCfg    = ROLE_STYLES[u.role] || ROLE_STYLES.user
                const isDistrib  = u.role === 'distribuidor' && !!u.invite_code
                const isProveedor = u.role === 'proveedor'
                const dl         = daysLeft(u.expires_at)
                const cleanPhone = (u.phone || '').replace(/\D/g, '')
                const prov       = u.provider_id ? proveedorById[u.provider_id] : null
                const displayEmail = isDistrib ? `Código: ${u.invite_code}` : u.email

                // Mensaje WhatsApp de renovación para proveedores
                const renewMsg = encodeURIComponent(
                  `Hola ${u.name}, tu acceso al panel está por vencer en ${dl} día${dl !== 1 ? 's' : ''}.\n\n` +
                  `¿Deseas renovar?\n` +
                  (u.monthly_cost ? `\nCosto de renovación: S/. ${Number(u.monthly_cost).toFixed(2)}/mes` : '')
                )

                return (
                  <tr key={u.id}
                    style={{ borderBottom: i < filtered.length - 1 ? '1px solid var(--border)' : 'none' }}
                    onMouseEnter={e => e.currentTarget.style.background = 'rgba(255,255,255,0.02)'}
                    onMouseLeave={e => e.currentTarget.style.background = 'transparent'}>

                    {/* Usuario */}
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                        <div style={{ width: 32, height: 32, borderRadius: 9, background: isDistrib ? 'linear-gradient(135deg,#059669,#10b981)' : 'linear-gradient(135deg,#7c3aed,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.78rem', fontWeight: 800, color: 'white', flexShrink: 0 }}>
                          {(u.name?.[0] || 'D').toUpperCase()}
                        </div>
                        <div style={{ minWidth: 0 }}>
                          <p style={{ margin: 0, fontSize: '0.83rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 150 }}>{u.name}</p>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                            <p className="mono" style={{ margin: 0, fontSize: '0.6rem', color: isDistrib ? '#6ee7b7' : 'var(--text-muted)', fontWeight: isDistrib ? 700 : 400 }}>
                              {displayEmail}
                            </p>
                            {isDistrib && (
                              <button onClick={() => handleCopy(u.invite_code)} title="Copiar código"
                                style={{ background: 'none', border: 'none', color: copied === u.invite_code ? '#86efac' : 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 2, flexShrink: 0 }}>
                                {copied === u.invite_code ? <Check size={11} /> : <Copy size={11} />}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Proveedor */}
                    <td style={{ padding: '12px 12px' }}>
                      {prov ? (
                        <button onClick={() => setProvFilter(prov.id)} title={`Filtrar por ${prov.name}`}
                          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.18)', borderRadius: 20, padding: '3px 9px', cursor: 'pointer', fontFamily: 'Inter, sans-serif' }}>
                          <div style={{ width: 18, height: 18, borderRadius: 5, background: 'linear-gradient(135deg,#7c3aed,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.58rem', fontWeight: 800, color: 'white', flexShrink: 0 }}>
                            {prov.name?.[0]?.toUpperCase()}
                          </div>
                          <span style={{ fontSize: '0.7rem', fontWeight: 600, color: '#c4b5fd', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: 90 }}>
                            {prov.name}
                          </span>
                        </button>
                      ) : (
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', opacity: 0.4 }}>—</span>
                      )}
                    </td>

                    {/* WhatsApp */}
                    <td style={{ padding: '12px 12px' }}>
                      {u.phone ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <a href={`https://wa.me/${cleanPhone}`} target="_blank" rel="noopener noreferrer"
                            style={{ width: 26, height: 26, borderRadius: 7, background: 'rgba(37,211,102,0.1)', border: '1px solid rgba(37,211,102,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#25d366', textDecoration: 'none', flexShrink: 0 }}
                            title={u.phone}>
                            <WhatsAppIcon size={12} />
                          </a>
                          <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: 85 }}>
                            {u.phone}
                          </span>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', opacity: 0.4 }}>—</span>
                      )}
                    </td>

                    {/* Rol */}
                    <td style={{ padding: '12px 12px' }}>
                      <button onClick={() => !isDistrib && setEditRole(u)} disabled={isDistrib}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '4px 10px', borderRadius: 20, background: roleCfg.bg, border: `1px solid ${roleCfg.border}`, color: roleCfg.color, fontSize: '0.7rem', fontWeight: 600, cursor: isDistrib ? 'default' : 'pointer', fontFamily: 'Inter, sans-serif' }}>
                        {roleCfg.label}
                        {!isDistrib && <Edit2 size={10} />}
                      </button>
                    </td>

                    {/* Estado */}
                    <td style={{ padding: '12px 12px' }}>
                      <span style={{ padding: '3px 10px', borderRadius: 20, fontSize: '0.7rem', fontWeight: 600, ...stCfg.style }}>
                        {stCfg.label}
                      </span>
                    </td>

                    {/* Límite */}
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span className="mono" style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
                          {u.email_limit === -1 ? '∞' : u.email_limit}
                        </span>
                        {!isDistrib && (
                          <button onClick={() => setEditLimit(u)}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 3, borderRadius: 6, display: 'flex' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#a78bfa'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                            <Edit2 size={11} />
                          </button>
                        )}
                      </div>
                    </td>

                    {/* Costo — solo proveedores */}
                    <td style={{ padding: '12px 12px' }}>
                      {isProveedor ? (
                        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: u.monthly_cost ? 'var(--text-primary)' : 'var(--text-muted)' }}>
                            {u.monthly_cost ? `S/. ${Number(u.monthly_cost).toFixed(2)}` : '—'}
                          </span>
                          <button onClick={() => setEditCost(u)}
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 3, borderRadius: 6, display: 'flex' }}
                            onMouseEnter={e => e.currentTarget.style.color = '#a78bfa'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                            <Edit2 size={11} />
                          </button>
                        </div>
                      ) : (
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', opacity: 0.4 }}>—</span>
                      )}
                    </td>

                    {/* Expira */}
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 600, color: dl !== null && dl <= 0 ? '#fca5a5' : dl !== null && dl <= 7 ? '#fbbf24' : 'var(--text-muted)' }}>
                          {u.expires_at ? (dl !== null && dl <= 0 ? 'Expirado' : `${dl}d`) : '∞'}
                        </span>
                        {!isDistrib && (
                          <button onClick={() => setEditExpiry(u)} title="Editar expiración"
                            style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 2, display: 'flex', borderRadius: 5 }}
                            onMouseEnter={e => e.currentTarget.style.color = '#fbbf24'}
                            onMouseLeave={e => e.currentTarget.style.color = 'var(--text-muted)'}>
                            <CalendarClock size={12} />
                          </button>
                        )}
                        {/* Alerta renovación WhatsApp — proveedor con ≤7 días */}
                        {isProveedor && u.expires_at && dl !== null && dl <= 7 && dl > 0 && cleanPhone.length >= 7 && (
                          <a href={`https://wa.me/${cleanPhone}?text=${renewMsg}`}
                            target="_blank" rel="noopener noreferrer"
                            title={`Avisar renovación a ${u.name}`}
                            style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 20, height: 20, borderRadius: 5, background: 'rgba(37,211,102,0.15)', border: '1px solid rgba(37,211,102,0.35)', color: '#25d366', textDecoration: 'none', flexShrink: 0 }}>
                            <WhatsAppIcon size={11} />
                          </a>
                        )}
                        {isDistrib && u.expires_at && (
                          <span title={`Expiración del código · ${fDate(u.expires_at)}`}
                            style={{ fontSize: '0.58rem', color: 'var(--text-muted)', cursor: 'help' }}>
                            🔑
                          </span>
                        )}
                      </div>
                    </td>

                    {/* Registro */}
                    <td style={{ padding: '12px 12px' }}>
                      <span className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>
                        {fDate(u.created_at)}
                      </span>
                    </td>

                    {/* Acciones */}
                    <td style={{ padding: '12px 12px' }}>
                      <div style={{ display: 'flex', gap: 5 }}>
                        {u.pending && (
                          <button onClick={() => setConfirm({ user: u, action: 'approve' })} title="Aprobar"
                            style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid rgba(34,197,94,0.25)', background: 'rgba(34,197,94,0.08)', color: '#86efac', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            <UserCheck size={13} />
                          </button>
                        )}
                        {!u.pending && (
                          <button onClick={() => setConfirm({ user: u, action: 'toggle' })} title={u.active ? 'Desactivar' : 'Activar'}
                            style={{ width: 30, height: 30, borderRadius: 8, border: `1px solid ${u.active ? 'rgba(251,191,36,0.25)' : 'rgba(34,197,94,0.25)'}`, background: u.active ? 'rgba(251,191,36,0.08)' : 'rgba(34,197,94,0.08)', color: u.active ? '#fbbf24' : '#86efac', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                            {u.active ? <UserX size={13} /> : <UserCheck size={13} />}
                          </button>
                        )}
                        <button onClick={() => setConfirm({ user: u, action: 'delete' })} title="Eliminar"
                          style={{ width: 30, height: 30, borderRadius: 8, border: '1px solid rgba(239,68,68,0.2)', background: 'rgba(239,68,68,0.08)', color: '#f87171', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Modals */}
      {confirm    && <ConfirmModal danger={confirm.action === 'delete'} title={confirm.action === 'delete' ? 'Eliminar usuario' : confirm.action === 'approve' ? 'Aprobar usuario' : confirm.user.active ? 'Desactivar usuario' : 'Activar usuario'} message={confirm.action === 'delete' ? `¿Eliminar permanentemente a "${confirm.user.name}"?` : confirm.action === 'approve' ? `¿Aprobar la cuenta de "${confirm.user.name}"?` : confirm.user.active ? `¿Desactivar la cuenta de "${confirm.user.name}"?` : `¿Reactivar la cuenta de "${confirm.user.name}"?`} onConfirm={handleConfirm} onCancel={() => setConfirm(null)} />}
      {editLimit  && <EditLimitModal  user={editLimit}  onSave={async (id, limit) => { await updateUserLimit(id, limit); setEditLimit(null) }} onClose={() => setEditLimit(null)} />}
      {editRole   && <RoleModal       user={editRole}   onSave={handleChangeRole}   onClose={() => setEditRole(null)} />}
      {editExpiry && <ExpiryModal     user={editExpiry} onSave={handleSaveExpiry}   onClose={() => setEditExpiry(null)} />}
      {editCost   && <EditCostModal   user={editCost}   onSave={handleSaveCost}     onClose={() => setEditCost(null)} />}

      {loadingAction && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 300 }}>
          <span className="spinner" style={{ width: 36, height: 36, borderWidth: 3 }} />
        </div>
      )}
    </div>
  )
}