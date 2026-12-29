import { HelpMenu } from '../components/HelpMenu'
import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Mail, KeyRound, Users, Activity, Clock,
  TrendingUp, AlertTriangle, Share2, Ticket,
  ChevronDown, ChevronUp, BarChart2, Wifi, WifiOff, CheckCircle2, Phone, PieChart, ArrowRight, Inbox, CalendarClock, Wallet, Store, UserCheck, Coins,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import PlatformIcon from '../components/PlatformIcon'
import { Modal } from '../components/ui'
import { ProviderGuide, DistributorGuide } from '../components/Guides'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}
function timeAgo(dateStr) {
  if (!dateStr) return 'Nunca'
  const diff = Math.floor((Date.now() - new Date(dateStr)) / 1000)
  if (diff < 60)    return 'hace un momento'
  if (diff < 3600)  return `hace ${Math.floor(diff / 60)}m`
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)}h`
  return `hace ${Math.floor(diff / 86400)}d`
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}
function fDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric'
  })
}
// "PROVEEDOR" / "juan perez" → "Proveedor" / "Juan"
function firstName(name) {
  const w = (name || '').trim().split(/\s+/)[0] || ''
  return w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : ''
}
function greeting() {
  const h = Number(new Date().toLocaleString('en-US', { timeZone: 'America/Lima', hour: 'numeric', hour12: false }))
  return h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches'
}
function todayLabel() {
  const s = new Date().toLocaleDateString('es-PE', { timeZone: 'America/Lima', weekday: 'long', day: 'numeric', month: 'long' })
  return s[0].toUpperCase() + s.slice(1)
}

const H2 = { fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }

function WhatsAppIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}
function WaBtn({ phone, message, size = 30 }) {
  const clean = (phone || '').replace(/\D/g, '')
  if (clean.length < 7) return null
  return (
    <a className="wa-btn" href={`https://wa.me/${clean}${message ? `?text=${encodeURIComponent(message)}` : ''}`}
      target="_blank" rel="noopener noreferrer" title="Escribir por WhatsApp"
      style={{ width: size, height: size }}>
      <WhatsAppIcon size={size >= 28 ? 13 : 11} />
    </a>
  )
}

function ExpiryRow({ label, sub, phone, days, waMsg }) {
  const urgent = days <= 2
  const tone   = urgent ? 'danger' : 'warn'
  return (
    <div className={`tone-row tone-${tone}`}>
      <div className="tone-dot" />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p className="ellipsis" style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{label}</p>
        {sub && <p className="ellipsis" style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-muted)' }}>{sub}</p>}
        {phone && (
          <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.62rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
            <Phone size={10} /> {phone}
          </p>
        )}
      </div>
      <WaBtn phone={phone} message={waMsg} />
      <span className="mono tone-text" style={{ fontSize: '0.72rem', fontWeight: 700, flexShrink: 0 }}>
        {days <= 0 ? 'Hoy' : `${days}d`}
      </span>
    </div>
  )
}

function EmptyState({ icon: Icon, text }) {
  return (
    <div style={{ textAlign: 'center', padding: '28px 0' }}>
      <Icon size={24} color="var(--text-muted)" style={{ margin: '0 auto 10px', display: 'block', opacity: 0.4 }} />
      <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>{text}</p>
    </div>
  )
}

function OkState({ text }) {
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '18px 0', color: 'var(--color-success)', fontSize: '0.82rem', fontWeight: 600 }}>
      <CheckCircle2 size={16} /> {text}
    </div>
  )
}

// ── Solicitudes por plataforma (%) ─────────────────────────
function PlatformShare({ rows, total, caption }) {
  return (
    <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16, gap: 10 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <PieChart size={14} style={{ opacity: 0.7 }} />
          <h2 style={H2}>Solicitudes por plataforma</h2>
        </div>
        <span className="badge badge-violet mono">{total}</span>
      </div>
      {rows.length === 0 ? (
        <EmptyState icon={PieChart} text="Aún no hay solicitudes" />
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {rows.map(r => {
            const pct = total ? Math.round((r.count / total) * 100) : 0
            return (
              <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <PlatformIcon name={r.name} color={r.color} size={30} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 }}>
                    <span className="ellipsis" style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{r.name}</span>
                    <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                      {r.count} · <strong style={{ color: 'var(--violet-light)' }}>{pct}%</strong>
                    </span>
                  </div>
                  <div className="bar" style={{ height: 6 }}><span style={{ width: `${Math.max(pct, 3)}%` }} /></div>
                </div>
              </div>
            )
          })}
          {caption && <p style={{ margin: '2px 0 0', fontSize: '0.68rem', color: 'var(--text-muted)' }}>{caption}</p>}
        </div>
      )}
    </div>
  )
}

// ── Tarjeta de actividad por distribuidor (proveedor) ──────
function DistribuidorActivityCard({ dist }) {
  const [expanded, setExpanded] = useState(false)

  const dl          = daysLeft(dist.expiresAt)
  const isExpired   = dl !== null && dl < 0
  const isWarning   = dl !== null && dl >= 0 && dl <= 5
  const hasActivity = dist.totalRequests > 0
  const tone        = !dist.hasUser ? 'muted' : isExpired ? 'danger' : isWarning ? 'warn' : 'success'

  return (
    <div className={`dist-card tone-${tone}`}>
      <div className="dist-row">
        {/* Avatar */}
        <div className="dist-avatar" data-on={dist.hasUser ? '1' : '0'}>
          {(dist.userName || dist.code || '?')[0].toUpperCase()}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <p style={{ margin: 0, fontSize: '0.86rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {dist.userName || '—'}
            </p>
            <span className="badge badge-violet mono" style={{ fontSize: '0.62rem' }}>{dist.code}</span>
            {dist.label && dist.label !== dist.userName && <span style={{ fontSize: '0.66rem', color: 'var(--text-muted)' }}>{dist.label}</span>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 4, flexWrap: 'wrap' }}>
            {dist.hasUser
              ? <span className="meta" style={{ color: 'var(--color-success)' }}><Wifi size={11} /> Registrado</span>
              : <span className="meta"><WifiOff size={11} /> Sin acceso aún</span>}
            {dist.lastRequest && (
              <span className="meta">Último código: <strong style={{ color: 'var(--text-secondary)' }}>{timeAgo(dist.lastRequest)}</strong></span>
            )}
            {dist.expiresAt && (
              <span className="meta tone-text">
                {isExpired ? `Venció ${fDate(dist.expiresAt)}` : `Vence en ${dl}d`}
              </span>
            )}
          </div>
        </div>

        {/* Stats rápidos */}
        <div className="dist-stats">
          <div className="mini-stat" data-on={dist.today > 0 ? '1' : '0'}>
            <div className="mini-stat-v">{dist.today}</div>
            <div className="mini-stat-l">HOY</div>
          </div>
          <div className="mini-stat">
            <div className="mini-stat-v" style={{ color: hasActivity ? 'var(--text-primary)' : 'var(--text-muted)' }}>{dist.totalRequests}</div>
            <div className="mini-stat-l">TOTAL</div>
          </div>
          <WaBtn phone={dist.phone}
            message={dist.userName ? `Hola ${dist.userName}, un mensaje sobre tu código *${dist.code}*.` : undefined} />
          {hasActivity && (
            <button className="btn-icon" onClick={() => setExpanded(e => !e)} aria-label="Ver detalle"
              style={{ width: 30, height: 30 }}>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {expanded && hasActivity && (
        <div className="dist-detail anim-slide-down">
          {Object.keys(dist.byPlatform || {}).length > 0 && (
            <div style={{ flex: 1, minWidth: 160 }}>
              <p className="section-cap">Por plataforma</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {Object.entries(dist.byPlatform).sort((a, b) => b[1] - a[1]).map(([name, count]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <PlatformIcon name={name} size={20} />
                    <div className="ellipsis" style={{ width: 90, fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{name}</div>
                    <div className="bar" style={{ flex: 1, height: 5 }}><span style={{ width: `${(count / dist.totalRequests) * 100}%` }} /></div>
                    <span className="mono" style={{ fontSize: '0.66rem', color: 'var(--violet-light)', fontWeight: 700, width: 22, textAlign: 'right' }}>{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
          {dist.recentLogs?.length > 0 && (
            <div style={{ flex: 1, minWidth: 180 }}>
              <p className="section-cap">Últimas solicitudes</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                {dist.recentLogs.map((log, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <PlatformIcon name={log.platforms?.name} color={log.platforms?.color} size={18} />
                    <span className="ellipsis" style={{ fontSize: '0.72rem', color: 'var(--text-secondary)', flex: 1 }}>{log.platforms?.name || '—'}</span>
                    <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)' }}>{timeAgo(log.created_at)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ══ Inicio del distribuidor ══════════════════════════════
// Solo usa /assignments/my y /auth/me (lo que el distribuidor ya puede leer)
function DistributorHome() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [pickFor, setPickFor] = useState(null)   // plataforma con varios correos → elegir correo
  const [items,   setItems]   = useState([])
  const [access,  setAccess]  = useState(null)   // expires_at del acceso
  const [error,   setError]   = useState('')
  const [loading, setLoading] = useState(true)
  const apiV = useApiVersion()

  useEffect(() => {
    Promise.all([
      fetch(`${API}/assignments/my`, { headers: authHeaders() }).then(async r => ({ ok: r.ok, data: await r.json() })),
      fetch(`${API}/auth/me`,        { headers: authHeaders() }).then(r => r.json()).catch(() => ({})),
    ]).then(([a, me]) => {
      if (!a.ok) setError(a.data?.message || 'No se pudo cargar tu información')
      else setItems(Array.isArray(a.data) ? a.data : [])
      setAccess(me?.expires_at || null)
    }).catch(() => setError('Error de conexión')).finally(() => setLoading(false))
  }, [apiV])

  const emails    = new Set(items.map(a => a.emails?.id).filter(Boolean)).size
  const live      = items.filter(a => !a.expires_at || daysLeft(a.expires_at) >= 0)
  const expiring  = items.filter(a => { const d = daysLeft(a.expires_at); return d !== null && d >= 0 && d <= 7 })
  const accessDl  = daysLeft(access)

  // Plataformas únicas con su vencimiento más lejano
  const platforms = Object.values(items.reduce((acc, a) => {
    const p = a.platform; if (!p?.id) return acc
    const prev = acc[p.id]
    if (!prev) acc[p.id] = { ...p, expires_at: a.expires_at, emails: 1 }
    else {
      prev.emails++
      if (!a.expires_at || (prev.expires_at && new Date(a.expires_at) > new Date(prev.expires_at))) prev.expires_at = a.expires_at
    }
    return acc
  }, {}))

  // Toque en una plataforma: 1 correo → directo a elegir el tipo · varios → lista de correos
  const emailsFor = (platformId) => items
    .filter(a => a.platform?.id === platformId && a.emails?.id)
    .map(a => ({ id: a.emails.id, email: a.emails.email, expires_at: a.expires_at }))
  const goCodes = (emailId, platformId) => navigate('/app/codes', { state: { emailId, platformId } })
  const openPlatform = (p) => {
    const list = emailsFor(p.id)
    if (list.length === 1) goCodes(list[0].id, p.id)
    else if (list.length > 1) setPickFor(p)
  }

  return (
    <div style={{ maxWidth: 980 }}>
      <div className="anim-fade-up dash-header">
        <div style={{ minWidth: 0 }}>
          <p className="dash-eyebrow"><span>{todayLabel()}</span><span className="dash-eyebrow-sep" /><span>Distribuidor</span></p>
          <div className="title-row">
            <h1 className="dash-title">{greeting()}, <span className="brand-name-accent">{firstName(user?.name)}</span></h1>
            <HelpMenu user={user} section="dashboard" />
          </div>
        </div>
        {access && (
          <div className={`status-pill${accessDl !== null && accessDl <= 5 ? ' warn' : ''}`}>
            <CalendarClock size={13} />
            <span>{accessDl < 0 ? 'Acceso vencido' : accessDl === 0 ? 'Tu acceso vence hoy' : `Acceso: ${accessDl} día${accessDl !== 1 ? 's' : ''}`}</span>
          </div>
        )}
      </div>

      {error && <div className="tone-row tone-danger" style={{ marginBottom: 20 }}><AlertTriangle size={16} className="tone-text" /> <span style={{ fontSize: '0.84rem' }}>{error}</span></div>}

      <DistributorGuide userId={user?.id} />

      {/* Acción principal */}
      <Link to="/app/codes" className="hero-cta anim-fade-up-1" data-tour="hero-codes">
        <div className="hero-cta-icon"><KeyRound size={22} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="hero-cta-title">Obtener un código</p>
          <p className="hero-cta-sub">Elige el correo y la plataforma, y recibe el código al instante.</p>
        </div>
        <ArrowRight size={20} className="hero-cta-arrow" />
      </Link>

      <div className="dash-stats anim-fade-up-2" style={{ marginTop: 20 }} data-tour="dist-stats">
        {[
          { label: 'Correos asignados',   value: emails,          icon: Mail,          tone: 'brand' },
          { label: 'Plataformas activas', value: live.length,     icon: CheckCircle2,  tone: '' },
          { label: 'Por vencer (7 días)', value: expiring.length, icon: AlertTriangle, tone: expiring.length ? 'warn' : '' },
        ].map(s => {
          const Icon = s.icon
          return (
            <div key={s.label} className={`stat-card stat-${s.tone || 'plain'}`}>
              <div className={`icon-box ${s.tone && s.tone !== 'brand' ? `icon-${s.tone}` : ''}`} style={{ marginBottom: 14 }}><Icon size={17} /></div>
              <div className="stat-value stat-num">{loading ? '–' : s.value}</div>
              <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>{s.label}</div>
            </div>
          )
        })}
      </div>

      <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
        <div className="card-head">
          <h2 style={H2}>Tus plataformas</h2>
          <Link to="/app/my-emails" className="link" style={{ fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>Ver mis correos <ArrowRight size={13} /></Link>
        </div>
        {loading ? (
          <div style={{ textAlign: 'center', padding: 30 }}><span className="spinner" style={{ width: 22, height: 22, borderWidth: 2, display: 'inline-block' }} /></div>
        ) : platforms.length === 0 ? (
          <EmptyState icon={Inbox} text="Tu proveedor aún no te ha asignado plataformas" />
        ) : (
          <div className="plat-tiles">
            {platforms.map(p => {
              const d = daysLeft(p.expires_at)
              const cls = !p.expires_at ? '' : d < 0 ? 'tone-danger' : d <= 7 ? 'tone-warn' : 'tone-success'
              return (
                <button key={p.id} type="button" onClick={() => openPlatform(p)} className="plat-tile">
                  <PlatformIcon name={p.name} color={p.color} size={40} />
                  <div style={{ minWidth: 0 }}>
                    <p className="ellipsis" style={{ margin: 0, fontWeight: 700, fontSize: '0.86rem', color: 'var(--text-primary)' }}>{p.name}</p>
                    <p className={`ellipsis ${cls}`} style={{ margin: '2px 0 0', fontSize: '0.68rem', color: cls ? 'var(--tone)' : 'var(--text-muted)', fontWeight: 600 }}>
                      {!p.expires_at ? 'Sin vencimiento' : d < 0 ? 'Vencida' : d === 0 ? 'Vence hoy' : `Vence en ${d} día${d !== 1 ? 's' : ''}`}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        )}
      </div>

      {pickFor && (
        <Modal title={pickFor.name} subtitle="Elige el correo" icon={() => <PlatformIcon name={pickFor.name} color={pickFor.color} size={26} />} width={420} onClose={() => setPickFor(null)} bodyGap={8}>
          {emailsFor(pickFor.id).map(e => {
            const d = daysLeft(e.expires_at), off = e.expires_at && d < 0
            return (
              <button key={e.id} type="button" disabled={off} className="select-row" style={{ opacity: off ? 0.5 : 1 }} onClick={() => goCodes(e.id, pickFor.id)}>
                <Mail size={15} style={{ color: 'var(--violet-light)', flexShrink: 0 }} />
                <span className="ellipsis" style={{ flex: 1 }}>{e.email}</span>
                <span style={{ fontSize: '0.66rem', fontWeight: 700, color: off ? 'var(--color-danger)' : 'var(--text-muted)', flexShrink: 0 }}>
                  {off ? 'Vencido' : e.expires_at ? `${d}d` : ''}
                </span>
                {!off && <ArrowRight size={14} style={{ flexShrink: 0, opacity: 0.6 }} />}
              </button>
            )
          })}
        </Modal>
      )}
    </div>
  )
}

// ══════════════════════════════════════════════════════════
export default function Dashboard() {
  const { user } = useAuth()
  if (user?.role === 'distribuidor') return <DistributorHome />
  if (user?.role === 'admin') return <AdminDashboard />
  return <StaffDashboard />
}

// ══ Dashboard del administrador ══════════════════════════
// Ingresos y renovaciones salen de la lista de usuarios (monthly_cost + expires_at)
const money = n => `S/ ${Number(n || 0).toFixed(2)}`

function AdminDashboard() {
  const { user, users, fetchUsers } = useAuth()
  const navigate = useNavigate()
  const [data,    setData]    = useState(null)
  const [renewTab, setRenewTab] = useState('soon')   // soon | expired
  const apiV = useApiVersion()

  useEffect(() => {
    fetchUsers()
    fetch(`${API}/dashboard`, { headers: authHeaders() }).then(r => r.json()).then(setData).catch(() => {})
  }, [apiV])

  const all       = (users || []).filter(u => u.role !== 'admin')
  const isLive    = u => !u.pending && u.active !== false && (!u.expires_at || daysLeft(u.expires_at) >= 0)
  const providers = all.filter(u => u.role === 'proveedor')
  const dists     = all.filter(u => u.role === 'distribuidor')
  const payers    = all.filter(u => u.role !== 'distribuidor' && isLive(u) && Number(u.monthly_cost) > 0)
  const mrr       = payers.reduce((s, u) => s + Number(u.monthly_cost), 0)
  const pending   = all.filter(u => u.pending)

  // Renovaciones: quienes te pagan (proveedores / usuarios), no los distribuidores
  const billable  = all.filter(u => u.role !== 'distribuidor' && !u.pending && u.expires_at)
  const soon      = billable.filter(u => { const d = daysLeft(u.expires_at); return d >= 0 && d <= 7 }).sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))
  const expired   = billable.filter(u => { const d = daysLeft(u.expires_at); return d < 0 && d >= -30 }).sort((a, b) => new Date(b.expires_at) - new Date(a.expires_at))
  const dueWeek   = soon.reduce((s, u) => s + Number(u.monthly_cost || 0), 0)
  const renewList = renewTab === 'soon' ? soon : expired

  // Ingresos y tamaño por proveedor
  const distCount = dists.reduce((acc, d) => { if (d.provider_id) acc[d.provider_id] = (acc[d.provider_id] || 0) + 1; return acc }, {})
  const byProvider = providers
    .map(p => ({ ...p, dists: distCount[p.id] || 0, live: isLive(p), cost: Number(p.monthly_cost || 0) }))
    .sort((a, b) => (b.live - a.live) || (b.cost - a.cost) || (b.dists - a.dists))
  const maxCost = Math.max(1, ...byProvider.map(p => p.cost))

  const renewMsg = (u) => {
    const d = daysLeft(u.expires_at)
    const when = d < 0 ? `venció hace ${-d} día${d !== -1 ? 's' : ''}` : d === 0 ? 'vence hoy' : `vence en ${d} día${d !== 1 ? 's' : ''}`
    return `Hola ${u.name}, tu acceso al panel ${when}.` + (u.monthly_cost ? `\n\nRenovación: ${money(u.monthly_cost)}/mes.` : '') + `\n\n¿Te lo renuevo? 🙌`
  }

  return (
    <div style={{ maxWidth: 1100 }}>
      <div className="anim-fade-up dash-header">
        <div style={{ minWidth: 0 }}>
          <p className="dash-eyebrow"><span>{todayLabel()}</span><span className="dash-eyebrow-sep" /><span>Administrador</span></p>
          <h1 className="dash-title">{greeting()}, <span className="brand-name-accent">{firstName(user?.name)}</span></h1>
        </div>
        <div className="status-pill"><div className="glow-dot" /><span>Sistema activo</span></div>
      </div>

      {/* KPIs */}
      <div className="dash-stats anim-fade-up-1">
        <div className="stat-card stat-brand kpi-money">
          <div className="icon-box" style={{ marginBottom: 14 }}><Wallet size={17} /></div>
          <div className="stat-value stat-num">{money(mrr)}</div>
          <div className="kpi-label">Ingreso mensual</div>
          <div className="kpi-sub">{payers.length} cliente{payers.length !== 1 ? 's' : ''} activo{payers.length !== 1 ? 's' : ''} con costo</div>
        </div>
        <div className={`stat-card ${soon.length ? 'stat-warn' : 'stat-plain'}`}>
          <div className={`icon-box ${soon.length ? 'icon-warn' : ''}`} style={{ marginBottom: 14 }}><Coins size={17} /></div>
          <div className="stat-value stat-num">{money(dueWeek)}</div>
          <div className="kpi-label">Por cobrar en 7 días</div>
          <div className="kpi-sub">{soon.length} renovación{soon.length !== 1 ? 'es' : ''} próxima{soon.length !== 1 ? 's' : ''}</div>
        </div>
        <div className="stat-card stat-plain">
          <div className="icon-box" style={{ marginBottom: 14 }}><Store size={17} /></div>
          <div className="stat-value stat-num">{providers.filter(isLive).length}<span className="kpi-of">/{providers.length}</span></div>
          <div className="kpi-label">Proveedores activos</div>
          <div className="kpi-sub">{dists.filter(isLive).length} distribuidores activos</div>
        </div>
        <div className="stat-card stat-plain">
          <div className="icon-box" style={{ marginBottom: 14 }}><KeyRound size={17} /></div>
          <div className="stat-value stat-num">{data?.stats?.codesToday ?? '–'}</div>
          <div className="kpi-label">Códigos hoy</div>
          <div className="kpi-sub">{data?.stats?.totalEmails ?? '–'} correos registrados</div>
        </div>
      </div>

      <div className="dash-grid two">
        {/* Renovaciones */}
        <div className="card card-glow anim-fade-up-2" style={{ padding: 24, minWidth: 0 }}>
          <div className="card-head" style={{ flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <CalendarClock size={14} style={{ opacity: 0.7 }} />
              <h2 style={H2}>Renovaciones</h2>
            </div>
            <div className="seg seg-sm">
              <button className={renewTab === 'soon' ? 'active' : ''} onClick={() => setRenewTab('soon')}>7 días <span className="count">{soon.length}</span></button>
              <button className={renewTab === 'expired' ? 'active' : ''} onClick={() => setRenewTab('expired')}>Vencidos <span className="count">{expired.length}</span></button>
            </div>
          </div>
          {renewList.length === 0 ? (
            <OkState text={renewTab === 'soon' ? 'Nadie vence en los próximos 7 días' : 'Sin vencidos en los últimos 30 días'} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {renewList.map(u => {
                const d = daysLeft(u.expires_at)
                return (
                  <div key={u.id} className={`tone-row ${d < 0 || d <= 2 ? 'tone-danger' : 'tone-warn'}`}>
                    <div className="u-avatar" style={{ width: 32, height: 32 }}>{(u.name?.[0] || '?').toUpperCase()}</div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <p className="ellipsis" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>{u.name}</p>
                      <p className="ellipsis" style={{ margin: 0, fontSize: '0.66rem', color: 'var(--text-muted)' }}>
                        {u.panel_name ? `${u.panel_name} · ` : ''}{fDate(u.expires_at)}{u.monthly_cost ? ` · ${money(u.monthly_cost)}` : ''}
                      </p>
                    </div>
                    <span className="mono tone-text" style={{ fontSize: '0.72rem', fontWeight: 800, flexShrink: 0 }}>{d < 0 ? `-${-d}d` : d === 0 ? 'Hoy' : `${d}d`}</span>
                    <WaBtn phone={u.phone} message={renewMsg(u)} />
                  </div>
                )
              })}
            </div>
          )}
          <button className="btn-ghost btn-sm" style={{ marginTop: 14 }} onClick={() => navigate('/app/users')}>Gestionar en Usuarios <ArrowRight size={13} /></button>
        </div>

        {/* Ingresos por proveedor */}
        <div className="card card-glow anim-fade-up-2" style={{ padding: 24, minWidth: 0 }}>
          <div className="card-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <Wallet size={14} style={{ opacity: 0.7 }} />
              <h2 style={H2}>Proveedores</h2>
            </div>
            <span className="badge badge-violet mono">{money(mrr)}/mes</span>
          </div>
          {byProvider.length === 0 ? <EmptyState icon={Store} text="Aún no tienes proveedores" /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
              {byProvider.slice(0, 8).map(p => (
                <div key={p.id} style={{ display: 'flex', alignItems: 'center', gap: 11, opacity: p.live ? 1 : 0.5 }}>
                  <div className="u-avatar" style={{ width: 30, height: 30, fontSize: '0.72rem' }}>{(p.name?.[0] || '?').toUpperCase()}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8, marginBottom: 5 }}>
                      <span className="ellipsis" style={{ fontSize: '0.8rem', fontWeight: 650, color: 'var(--text-primary)' }}>
                        {p.name}{!p.live && <span style={{ color: 'var(--color-danger)', fontWeight: 600 }}> · inactivo</span>}
                      </span>
                      <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', flexShrink: 0 }}>
                        {p.dists} dist. · <strong style={{ color: 'var(--violet-light)' }}>{p.cost ? money(p.cost) : '—'}</strong>
                      </span>
                    </div>
                    <div className="bar" style={{ height: 5 }}><span style={{ width: `${p.cost ? Math.max(4, (p.cost / maxCost) * 100) : 0}%` }} /></div>
                  </div>
                </div>
              ))}
              {byProvider.length > 8 && <p className="hint" style={{ margin: 0 }}>y {byProvider.length - 8} más…</p>}
            </div>
          )}
        </div>

        {/* Pendientes de aprobación */}
        <div className="card card-glow anim-fade-up-3" style={{ padding: 24, minWidth: 0 }}>
          <div className="card-head">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <UserCheck size={14} style={{ opacity: 0.7 }} />
              <h2 style={H2}>Por aprobar</h2>
            </div>
            {pending.length > 0 && <span className="badge badge-yellow">{pending.length}</span>}
          </div>
          {pending.length === 0 ? <OkState text="Sin solicitudes pendientes" /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {pending.slice(0, 5).map(u => (
                <div key={u.id} className="tone-row tone-warn">
                  <div className="dist-avatar" data-on="0" style={{ width: 30, height: 30, fontSize: '0.78rem', color: 'var(--color-warn)' }}>{u.name?.[0]?.toUpperCase()}</div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="ellipsis" style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{u.name}</p>
                    <p className="mono ellipsis" style={{ margin: 0, fontSize: '0.6rem', color: 'var(--text-muted)' }}>{u.email}</p>
                  </div>
                  <WaBtn phone={u.phone} message={`Hola ${u.name}, recibimos tu solicitud de acceso. ¡Te avisamos pronto!`} />
                </div>
              ))}
              <button className="btn-ghost btn-sm" style={{ alignSelf: 'flex-start', marginTop: 4 }} onClick={() => navigate('/app/users')}>Aprobar en Usuarios <ArrowRight size={13} /></button>
            </div>
          )}
        </div>

        {/* Actividad reciente */}
        <div className="card card-glow anim-fade-up-3" style={{ padding: 24, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 16 }}>
            <TrendingUp size={14} style={{ opacity: 0.6 }} />
            <h2 style={H2}>Actividad reciente</h2>
          </div>
          {!data?.recentCodes?.length ? <EmptyState icon={KeyRound} text="Sin actividad aún" /> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentCodes.slice(0, 6).map((c, i) => (
                <div key={i} className="list-row">
                  <PlatformIcon name={c.platforms?.name} color={c.platforms?.color} size={30} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="ellipsis" style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{c.platforms?.name || 'Plataforma'}</p>
                    <p className="mono ellipsis" style={{ margin: 0, fontSize: '0.6rem', color: 'var(--text-muted)' }}>{c.emails?.email || ''}</p>
                  </div>
                  {c.code && <span className="mono code-chip">{c.code}</span>}
                  <span className="hide-xs" style={{ fontSize: '0.64rem', color: 'var(--text-muted)', flexShrink: 0 }}>{timeAgo(c.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

function StaffDashboard() {
  const { user, users, fetchUsers, brand } = useAuth()
  const isAdmin     = user?.role === 'admin'
  const isProveedor = user?.role === 'proveedor'

  const [data,       setData]       = useState(null)
  const [provData,   setProvData]   = useState(null)
  const [activity,   setActivity]   = useState([])
  const [loading,    setLoading]    = useState(true)
  const [actLoading, setActLoading] = useState(false)
  const [actTab,     setActTab]     = useState('all') // 'all' | 'active' | 'inactive'
  const apiV = useApiVersion()

  useEffect(() => {
    if (isAdmin) fetchUsers()

    const dash = fetch(`${API}/dashboard`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => {
        setData(d); setLoading(false)
        // Proveedor: el backend nuevo manda todo en un solo pedido
        if (d?.prov) {
          setProvData({ codes: d.prov.codes || [], assignmentsCount: d.prov.assignmentsCount || 0 })
          if (Array.isArray(d.prov.activity)) { setActivity(d.prov.activity); setActLoading(false) }
        }
        return d
      })
      .catch(() => { setLoading(false); return null })

    if (isProveedor) dash.then(d => {
      if (d?.prov && Array.isArray(d.prov.activity)) return
      // Respaldo (backend anterior): pedidos separados
      Promise.all([
        fetch(`${API}/invite-codes`, { headers: authHeaders() }).then(r => r.json()),
        fetch(`${API}/assignments`,  { headers: authHeaders() }).then(r => r.json()),
      ]).then(([codes, assignments]) => {
        setProvData({
          codes:            Array.isArray(codes)       ? codes              : [],
          assignmentsCount: Array.isArray(assignments) ? assignments.length : 0,
        })
      }).catch(() => {})

      setActLoading(true)
      fetch(`${API}/assignments/activity`, { headers: authHeaders() })
        .then(r => r.json())
        .then(d => { setActivity(Array.isArray(d) ? d : []); setActLoading(false) })
        .catch(() => setActLoading(false))
    })
  }, [isAdmin, isProveedor, apiV])

  // ── Admin ───────────────────────────────────────────────
  const nonAdmins     = (users || []).filter(u => u.role !== 'admin')
  const pendingUsers  = nonAdmins.filter(u => u.pending)
  const expiringUsers = data?.expiringUsers || []
  const expiringCodes = data?.expiringCodes || []

  // ── Proveedor ───────────────────────────────────────────
  const myCodesExpiring = (provData?.codes || []).filter(c => {
    if (!c.active || !c.expires_at) return false
    const dl = daysLeft(c.expires_at)
    return dl !== null && dl >= 0 && dl <= 7
  }).sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))

  const totalAssignments = provData?.assignmentsCount || 0
  const activeCodes      = (provData?.codes || []).filter(c => c.active).length

  const countActive   = activity.filter(d => d.hasUser && d.userActive !== false).length
  const countInactive = activity.filter(d => !d.hasUser || d.userActive === false).length
  const filteredActivity = activity.filter(d => {
    if (actTab === 'active')   return d.hasUser && d.userActive !== false
    if (actTab === 'inactive') return !d.hasUser || d.userActive === false
    return true
  })
  const totalCodesHoy = activity.reduce((s, d) => s + (d.today || 0), 0)

  // ── % por plataforma ────────────────────────────────────
  // Proveedor: suma real de byPlatform de todos sus distribuidores.
  // Resto: según la actividad reciente que devuelve /dashboard.
  const platformShare = useMemo(() => {
    const map = {}
    if (isProveedor) {
      activity.forEach(d => Object.entries(d.byPlatform || {}).forEach(([name, n]) => {
        map[name] = map[name] || { name, count: 0 }
        map[name].count += n
      }))
    } else {
      (data?.recentCodes || []).forEach(c => {
        const name = c.platforms?.name
        if (!name) return
        map[name] = map[name] || { name, count: 0, color: c.platforms?.color }
        map[name].count++
      })
    }
    const rows  = Object.values(map).sort((a, b) => b.count - a.count)
    const total = rows.reduce((s, r) => s + r.count, 0)
    return { rows, total }
  }, [isProveedor, activity, data])

  // ── Stats ───────────────────────────────────────────────
  const adminStats = isAdmin && data?.stats ? [
    { label: 'Correos registrados',     value: data.stats.totalEmails,                      icon: Mail },
    { label: 'Usuarios totales',        value: data.stats.totalUsers,                       icon: Users },
    { label: 'Códigos hoy',             value: data.stats.codesToday,                       icon: KeyRound, highlight: true },
    { label: 'Pendientes',              value: data.stats.pendingUsers,                     icon: Clock,    alert: data.stats.pendingUsers > 0 },
    { label: 'Accesos por vencer (7d)', value: expiringUsers.length + expiringCodes.length, icon: AlertTriangle, warn: expiringUsers.length + expiringCodes.length > 0 },
  ] : []

  const provStats = isProveedor ? [
    { label: 'Mis correos',        value: data?.stats?.myEmails ?? 0, icon: Mail },
    { label: 'Asignaciones',       value: totalAssignments,           icon: Share2, highlight: true },
    { label: 'Códigos activos',    value: activeCodes,                icon: Ticket },
    { label: 'Solicitudes hoy',    value: totalCodesHoy,              icon: BarChart2, highlight: totalCodesHoy > 0 },
    { label: 'Códigos por vencer', value: myCodesExpiring.length,     icon: AlertTriangle, warn: myCodesExpiring.length > 0 },
  ] : []

  const userStats = !isAdmin && !isProveedor && data?.stats ? [
    { label: 'Mis correos',           value: data.stats.myEmails,    icon: Mail },
    { label: 'Códigos obtenidos hoy', value: data.stats.myCodeToday, icon: KeyRound, highlight: true },
    { label: 'Plataformas activas',   value: data.stats.myPlatforms, icon: Activity },
  ] : []

  const stats    = isAdmin ? adminStats : isProveedor ? provStats : userStats
  const rolLabel = isAdmin ? 'Administrador' : isProveedor ? 'Proveedor' : 'Usuario'

  return (
    <div style={{ maxWidth: 1100 }}>

      {/* Header */}
      <div className="anim-fade-up dash-header">
        <div style={{ minWidth: 0 }}>
          <p className="dash-eyebrow">
            <span>{todayLabel()}</span>
            <span className="dash-eyebrow-sep" />
            <span>{rolLabel}</span>
          </p>
          <div className="title-row">
            <h1 className="dash-title">
              {greeting()}, <span className="brand-name-accent">{firstName(user?.name)}</span>
            </h1>
            <HelpMenu user={user} section="dashboard" />
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <div className="status-pill">
            <div className="glow-dot" />
            <span>Sistema activo</span>
          </div>
        </div>
      </div>

      {isProveedor && data && provData && (
        <ProviderGuide userId={user?.id} done={{
          brand:  !!(brand?.panel_name || brand?.panel_logo_url || brand?.panel_accent),
          email:  (data?.stats?.myEmails ?? 0) > 0,
          code:   provData.codes.length > 0,
          assign: (provData.assignmentsCount || 0) > 0,
        }} />
      )}

      {/* Stats */}
      {loading ? (
        <div className="dash-stats">
          {[1, 2, 3, 4].map(i => <div key={i} className="stat-card" style={{ minHeight: 112, opacity: 0.4 }} />)}
        </div>
      ) : (
        <div className="dash-stats anim-fade-up-1">
          {stats.map(s => {
            const Icon = s.icon
            const tone = s.warn && s.value > 0 ? 'danger' : s.alert && s.value > 0 ? 'warn' : s.highlight ? 'brand' : ''
            return (
              <div key={s.label} className={`stat-card stat-${tone || 'plain'}`}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14, gap: 8 }}>
                  <div className={`icon-box ${tone ? `icon-${tone}` : ''}`}><Icon size={17} /></div>
                  {(tone === 'danger' || tone === 'warn') && (
                    <span className={`badge ${tone === 'danger' ? 'badge-red' : 'badge-yellow'}`} style={{ fontSize: '0.6rem' }}>Revisar</span>
                  )}
                </div>
                <div className="stat-value stat-num">{s.value ?? 0}</div>
                <div style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: 4 }}>{s.label}</div>
              </div>
            )
          })}
        </div>
      )}

      {/* ══ Grid inferior ══════════════════════════════════ */}
      <div className={`dash-grid ${isAdmin || isProveedor ? 'two' : ''}`}>

        {/* Actividad reciente */}
        <div className="card card-glow anim-fade-up-2" style={{ padding: 24, minWidth: 0 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
            <TrendingUp size={14} style={{ opacity: 0.6 }} />
            <h2 style={H2}>Actividad reciente</h2>
          </div>
          {!data?.recentCodes?.length ? (
            <EmptyState icon={KeyRound} text="Sin actividad aún" />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentCodes.map((c, i) => (
                <div key={i} className="list-row">
                  <PlatformIcon name={c.platforms?.name} color={c.platforms?.color} size={32} />
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="ellipsis" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 600, color: 'var(--text-primary)' }}>{c.platforms?.name || 'Plataforma'}</p>
                    <p className="mono ellipsis" style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)' }}>{c.emails?.email || ''}</p>
                  </div>
                  <div className="act-side">
                    {c.code ? <span className="mono code-chip">{c.code}</span> : <span className="act-link">Enlace</span>}
                    <span className="act-time">{timeAgo(c.created_at)}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ══ ADMIN: columna derecha ══════════════════════ */}
        {isAdmin && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            {expiringUsers.length > 0 && (
              <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
                <div className="card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={14} style={{ opacity: 0.7 }} />
                    <h2 style={H2}>Accesos por vencer</h2>
                  </div>
                  <span className="badge badge-red">{expiringUsers.length} en 7d</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {expiringUsers.map(u => {
                    const dl = daysLeft(u.expires_at)
                    return <ExpiryRow key={u.id} label={u.name} sub={`${u.role} · vence ${fDate(u.expires_at)}`} phone={u.phone} days={dl} waMsg={`Hola ${u.name}, tu acceso vence en ${dl} día${dl !== 1 ? 's' : ''}. Renueva para continuar. 🙌`} />
                  })}
                </div>
              </div>
            )}
            {expiringCodes.length > 0 && (
              <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
                <div className="card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Ticket size={14} style={{ opacity: 0.7 }} />
                    <h2 style={H2}>Códigos dist. por vencer</h2>
                  </div>
                  <span className="badge badge-yellow">{expiringCodes.length} en 7d</span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {expiringCodes.map(c => {
                    const dl = daysLeft(c.expires_at)
                    return <ExpiryRow key={c.id} label={c.code} sub={`${c.label || 'Sin nombre'} · Prov: ${c.provider?.name || '—'} · vence ${fDate(c.expires_at)}`} phone={c.phone} days={dl} waMsg={`Hola${c.label ? ` ${c.label}` : ''}, tu código *${c.code}* vence en ${dl} día${dl !== 1 ? 's' : ''}. Renueva para seguir con acceso. 🙌`} />
                  })}
                </div>
              </div>
            )}
            {expiringUsers.length === 0 && expiringCodes.length === 0 && (
              <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
                <div className="card-head">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={14} style={{ opacity: 0.7 }} />
                    <h2 style={H2}>Vencimientos próximos</h2>
                  </div>
                </div>
                <OkState text="Sin vencimientos en los próximos 7 días" />
              </div>
            )}
            <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
              <div className="card-head">
                <h2 style={H2}>Usuarios pendientes</h2>
                {pendingUsers.length > 0 && (
                  <span className="badge badge-yellow">{pendingUsers.length} pendiente{pendingUsers.length > 1 ? 's' : ''}</span>
                )}
              </div>
              {pendingUsers.length === 0 ? (
                <OkState text="Sin solicitudes pendientes" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {pendingUsers.slice(0, 4).map(u => (
                    <div key={u.id} className="tone-row tone-warn">
                      <div className="dist-avatar" data-on="0" style={{ width: 30, height: 30, fontSize: '0.78rem', color: 'var(--color-warn)' }}>
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="ellipsis" style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{u.name}</p>
                        <p className="mono ellipsis" style={{ margin: 0, fontSize: '0.6rem', color: 'var(--text-muted)' }}>{u.email}</p>
                        {u.phone && (
                          <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.6rem', color: 'var(--text-secondary)', display: 'flex', alignItems: 'center', gap: 4 }}>
                            <Phone size={10} /> {u.phone}
                          </p>
                        )}
                      </div>
                      <WaBtn phone={u.phone} message={`Hola ${u.name}, tu solicitud de acceso está siendo revisada. ¡Te avisamos pronto!`} />
                    </div>
                  ))}
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '6px 0 0', textAlign: 'center' }}>
                    Ve a <strong style={{ color: 'var(--violet-light)' }}>Usuarios</strong> para aprobarlos
                  </p>
                </div>
              )}
            </div>
            <PlatformShare rows={platformShare.rows} total={platformShare.total} caption="Según las solicitudes más recientes." />
          </div>
        )}

        {/* ══ PROVEEDOR: columna derecha ══════════════════ */}
        {isProveedor && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20, minWidth: 0 }}>
            <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
              <div className="card-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Ticket size={14} style={{ opacity: 0.7 }} />
                  <h2 style={H2}>Códigos por vencer</h2>
                </div>
                <span className={`badge ${myCodesExpiring.length > 0 ? 'badge-red' : 'badge-green'}`}>
                  {myCodesExpiring.length > 0 ? `${myCodesExpiring.length} en 7d` : 'Todo en orden'}
                </span>
              </div>
              {myCodesExpiring.length === 0 ? (
                (provData?.codes || []).length === 0
                  ? <EmptyState icon={Ticket} text="Aún no tienes códigos creados" />
                  : <OkState text="Sin vencimientos próximos" />
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {myCodesExpiring.map(c => {
                    const dl = daysLeft(c.expires_at)
                    return <ExpiryRow key={c.id} label={c.code} sub={`${c.label || 'Sin nombre'} · vence ${fDate(c.expires_at)}`} phone={c.phone} days={dl} waMsg={`Hola${c.label ? ` ${c.label}` : ''}, tu código *${c.code}* vence en ${dl} día${dl !== 1 ? 's' : ''}. Renueva para seguir con acceso. 🙌`} />
                  })}
                </div>
              )}
            </div>
            <PlatformShare rows={platformShare.rows} total={platformShare.total} caption="Total histórico de tus distribuidores." />
          </div>
        )}

        {/* ══ USER normal ════════════════════════════════ */}
        {!isAdmin && !isProveedor && (
          <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
            <div className="card-head">
              <h2 style={H2}>Plataformas disponibles</h2>
              <span className="badge badge-violet">Activas</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {['Netflix', 'Disney+', 'HBO Max', 'Crunchyroll', 'Prime Video'].map(name => (
                <div key={name} className="list-row">
                  <PlatformIcon name={name} size={30} />
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>{name}</span>
                  <div className="glow-dot" />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ══ PROVEEDOR: actividad de distribuidores ══════════ */}
      {isProveedor && (
        <div className="card card-glow anim-fade-up-3" style={{ padding: 24, marginTop: 20 }}>
          <div className="card-head" style={{ marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart2 size={15} style={{ opacity: 0.7 }} />
              <h2 style={{ ...H2, fontSize: '0.95rem' }}>Actividad de distribuidores</h2>
            </div>
            <div className="seg">
              <button className={actTab === 'all' ? 'active' : ''} onClick={() => setActTab('all')}>
                Todos <span className="count">{activity.length}</span>
              </button>
              <button className={actTab === 'active' ? 'active' : ''} onClick={() => setActTab('active')}>
                Activos <span className="count">{countActive}</span>
              </button>
              <button className={actTab === 'inactive' ? 'active' : ''} onClick={() => setActTab('inactive')}>
                Sin acceso <span className="count">{countInactive}</span>
              </button>
            </div>
          </div>

          {actLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '40px 0' }}>
              <span className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Cargando actividad...</span>
            </div>
          ) : filteredActivity.length === 0 ? (
            <EmptyState icon={BarChart2} text={activity.length === 0 ? 'Aún no tienes distribuidores activos' : 'Sin distribuidores en este filtro'} />
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredActivity.map(dist => (
                <DistribuidorActivityCard key={dist.codeId} dist={dist} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
