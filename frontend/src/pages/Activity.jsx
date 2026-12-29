// StreamPanel · Registro de actividad (solo admin)
// Quién hizo qué y cuándo: cambios en usuarios, correos, asignaciones, códigos, plataformas,
// inicios de sesión (también los fallidos) y acciones del sistema. Se conserva 90 días.
import { useCallback, useEffect, useState } from 'react'
import {
  ScrollText, LogIn, UserCog, Mail, Share2, Ticket, Layers, Settings2, Store, ShieldAlert,
  ChevronDown, Plus, Pencil, Trash2, Globe,
} from 'lucide-react'
import { PageHeader, Chip, SearchInput, EmptyState, PageLoader } from '../components/ui'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const auth = () => ({ Authorization: `Bearer ${localStorage.getItem('sp_token')}` })

const SECTIONS = {
  all:            { label: 'Todo' },
  login:          { label: 'Inicios de sesión', icon: LogIn },
  users:          { label: 'Usuarios',          icon: UserCog },
  emails:         { label: 'Correos',           icon: Mail },
  assignments:    { label: 'Asignaciones',      icon: Share2 },
  'invite-codes': { label: 'Códigos de acceso', icon: Ticket },
  platforms:      { label: 'Plataformas',       icon: Layers },
  system:         { label: 'Sistema',           icon: Settings2 },
  integration:    { label: 'StreamVault',       icon: Store },
}
const RANGES = [[1, 'Hoy'], [7, '7 días'], [30, '30 días'], [90, '90 días']]
const ROLE = { admin: 'Admin', proveedor: 'Proveedor', distribuidor: 'Distribuidor', user: 'Usuario' }

// Frases entendibles para cada tipo de cambio
const ACTIONS = [
  [/^POST \/auth\/login/, 'Inició sesión'],
  [/^POST \/auth\/distribuidor/, 'Inició sesión con código'],
  [/^POST \/auth\/register/, 'Se registró'],
  [/\/me\/password/, 'Cambió su contraseña'],
  [/\/me\/name/, 'Cambió su nombre'],
  [/\/me\/branding/, 'Cambió la marca de su panel'],
  [/^PATCH \/users\/:id\/approve/, 'Aprobó un usuario'],
  [/^PATCH \/users\/:id\/toggle/, 'Activó o desactivó un usuario'],
  [/^PATCH \/users\/:id\/role/, 'Cambió el rol de un usuario'],
  [/^PATCH \/users\/:id\/limit/, 'Cambió el límite de correos'],
  [/^PATCH \/users\/:id\/password/, 'Restableció una contraseña'],
  [/^PATCH \/users\/:id\/expiry/, 'Cambió el vencimiento de un usuario'],
  [/^PATCH \/users\/:id\/cost/, 'Cambió el costo mensual'],
  [/^PATCH \/users\/:id\/phone/, 'Cambió un teléfono'],
  [/^DELETE \/users/, 'Eliminó un usuario'],
  [/^POST \/emails\/:id\/vinculations/, 'Vinculó una plataforma a un correo'],
  [/^DELETE \/emails\/:id\/vinculations/, 'Quitó una plataforma de un correo'],
  [/\/vinculations\/:id\/toggle/, 'Activó o pausó una plataforma del correo'],
  [/\/vinculations\/:id\/expiry/, 'Cambió el vencimiento de una plataforma'],
  [/^POST \/emails/, 'Agregó un correo'],
  [/^DELETE \/emails/, 'Eliminó un correo'],
  [/ \/emails/, 'Editó un correo'],
  [/^POST \/assignments/, 'Asignó un correo a un distribuidor'],
  [/^DELETE \/assignments/, 'Quitó una asignación'],
  [/ \/assignments/, 'Editó una asignación'],
  [/\/invite-codes\/:id\/label/, 'Cambió el nombre de un distribuidor'],
  [/^POST \/invite-codes/, 'Creó un código de acceso'],
  [/^DELETE \/invite-codes/, 'Eliminó un código de acceso'],
  [/ \/invite-codes/, 'Editó un código de acceso'],
  [/^POST \/platforms/, 'Creó una plataforma'],
  [/^DELETE \/platforms/, 'Eliminó una plataforma'],
  [/ \/platforms/, 'Editó una plataforma'],
  [/\/system\/restart/, 'Reinició la base de datos'],
  [/\/system\/config/, 'Cambió el horario de reinicio'],
  [/\/system\/retention/, 'Cambió la limpieza del historial'],
  [/\/system\/cleanup/, 'Limpió el historial de códigos'],
  [/\/integration/, 'Cambio desde StreamVault'],
]
const describe = (route) => ACTIONS.find(([re]) => re.test(route))?.[1] || route
const isLogin = (r) => /^POST \/auth\/(login|distribuidor)/.test(r.route)
const verbIcon = (r) => (isLogin(r) ? LogIn : r.section === 'system' ? Settings2 : r.method === 'DELETE' ? Trash2 : r.method === 'POST' ? Plus : Pencil)
const verbTone = (r) => (isLogin(r) ? (r.status >= 400 ? 'danger' : 'brand') : r.section === 'system' ? 'brand' : r.method === 'DELETE' ? 'danger' : r.method === 'POST' ? 'success' : 'warn')

const fTime = (t) => new Date(t).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', hour12: false })
const dayKey = (t) => new Date(t).toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long' })

function Detail({ detail }) {
  if (!detail || typeof detail !== 'object') return null
  const entries = Object.entries(detail)
  if (!entries.length) return null
  const show = (v) => (v == null ? '—' : typeof v === 'object' ? JSON.stringify(v) : String(v))
  return (
    <dl className="act-detail">
      {entries.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{show(v)}</dd></div>))}
    </dl>
  )
}

function Row({ r }) {
  const [open, setOpen] = useState(false)
  const Icon = verbIcon(r)
  const failed = r.status >= 400
  const hasDetail = (r.detail && Object.keys(r.detail).length > 0) || r.ip || r.target
  return (
    <div className={`act-row${open ? ' open' : ''}`}>
      <button type="button" className="act-main" onClick={() => hasDetail && setOpen(o => !o)} aria-expanded={open} disabled={!hasDetail}>
        <span className={`act-ico tone-${verbTone(r)}`}>{failed && isLogin(r) ? <ShieldAlert size={15} /> : <Icon size={15} />}</span>
        <span className="act-text">
          <span className="act-what">{failed && isLogin(r) ? 'Intento de inicio de sesión fallido' : describe(r.route)}</span>
          <span className="act-who">
            <b>{r.user_name || 'Desconocido'}</b>
            {r.role && <span className="act-role">{ROLE[r.role] || r.role}</span>}
          </span>
        </span>
        <span className="act-time">{fTime(r.at)}</span>
        {hasDetail && <ChevronDown size={14} className="act-chev" />}
      </button>
      {open && (
        <div className="act-more">
          <Detail detail={r.detail} />
          <div className="act-meta">
            {r.ip && <span><Globe size={11} /> {r.ip}</span>}
            {r.target && <span>ID: <code>{r.target}</code></span>}
            <span><code>{r.route}</code></span>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Activity() {
  const [rows, setRows]       = useState(null)
  const [section, setSection] = useState('all')
  const [days, setDays]       = useState(7)
  const [q, setQ]             = useState('')
  const [query, setQuery]     = useState('')
  const [more, setMore]       = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const apiV = useApiVersion()

  // Búsqueda con pausa: no se consulta en cada tecla
  useEffect(() => { const t = setTimeout(() => setQuery(q.trim()), 350); return () => clearTimeout(t) }, [q])

  const fetchPage = useCallback(async (before) => {
    const p = new URLSearchParams({ days, section, limit: 50 })
    if (query) p.set('q', query)
    if (before) p.set('before', before)
    const res = await fetch(`${API}/system/audit?${p}`, { headers: auth() })
    const data = await res.json()
    if (!res.ok) throw new Error(data.message)
    return data
  }, [days, section, query])

  useEffect(() => {
    let live = true
    fetchPage().then(d => { if (live) { setRows(d); setMore(d.length === 50) } }).catch(() => live && setRows([]))
    return () => { live = false }
  }, [fetchPage, apiV])

  const loadMore = async () => {
    if (!rows?.length) return
    setLoadingMore(true)
    try { const d = await fetchPage(rows[rows.length - 1].at); setRows(r => [...r, ...d]); setMore(d.length === 50) } catch { /* */ }
    setLoadingMore(false)
  }

  // Agrupado por día
  const groups = []
  for (const r of rows || []) {
    const k = dayKey(r.at)
    if (!groups.length || groups[groups.length - 1].k !== k) groups.push({ k, items: [] })
    groups[groups.length - 1].items.push(r)
  }
  const fails = (rows || []).filter(r => isLogin(r) && r.status >= 400).length

  return (
    <div style={{ maxWidth: 980 }}>
      <PageHeader eyebrow={['Administración', 'Actividad']} title="Registro de actividad"
        subtitle="Quién hizo cada cambio y cuándo. Se guarda 90 días." />

      <SearchInput value={q} onChange={setQ} placeholder="Buscar por persona, acción o IP…" />

      <div className="act-filters anim-fade-up-1">
        <div className="act-chips">
          {Object.entries(SECTIONS).map(([k, s]) => (
            <Chip key={k} active={section === k} onClick={() => setSection(k)}>{s.label}</Chip>
          ))}
        </div>
        <div className="act-chips act-range">
          {RANGES.map(([d, l]) => <Chip key={d} active={days === d} onClick={() => setDays(d)}>{l}</Chip>)}
        </div>
      </div>

      {fails > 0 && section !== 'login' && (
        <button type="button" className="act-alert anim-fade-up-1" onClick={() => setSection('login')}>
          <ShieldAlert size={15} /> {fails} intento{fails > 1 ? 's' : ''} de inicio de sesión fallido{fails > 1 ? 's' : ''} en este rango. Ver
        </button>
      )}

      {rows === null ? <PageLoader /> : rows.length === 0 ? (
        <EmptyState icon={ScrollText} title="Sin actividad" text="No hay cambios registrados con estos filtros. El registro empezó con esta versión." />
      ) : (
        <div className="anim-fade-up-2">
          {groups.map(g => (
            <section key={g.k} className="act-day">
              <p className="section-cap">{g.k}</p>
              <div className="card act-list">{g.items.map(r => <Row key={r.id} r={r} />)}</div>
            </section>
          ))}
          {more && (
            <div style={{ textAlign: 'center', marginTop: 12 }}>
              <button className="btn-ghost" onClick={loadMore} disabled={loadingMore}>
                {loadingMore ? <span className="spinner" /> : null} Ver más
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
