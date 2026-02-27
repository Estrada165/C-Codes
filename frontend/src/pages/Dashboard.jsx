import { useEffect, useState } from 'react'
import {
  Mail, KeyRound, Users, Activity, Clock,
  TrendingUp, AlertTriangle, Share2, Ticket,
  ChevronDown, ChevronUp, BarChart2, Wifi, WifiOff
} from 'lucide-react'
import { useAuth } from '../context/useAuth'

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
function fDateTime(iso) {
  if (!iso) return '—'
  return new Date(iso).toLocaleString('es-PE', {
    timeZone: 'America/Lima', day: '2-digit', month: '2-digit',
    hour: '2-digit', minute: '2-digit'
  })
}

function WhatsAppIcon({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}
function WaBtn({ phone, message, size = 28 }) {
  const clean = (phone || '').replace(/\D/g, '')
  if (clean.length < 7) return null
  return (
    <a href={`https://wa.me/${clean}${message ? `?text=${encodeURIComponent(message)}` : ''}`}
      target="_blank" rel="noopener noreferrer"
      style={{ width: size, height: size, borderRadius: 8, background: 'rgba(37,211,102,0.1)', border: '1px solid rgba(37,211,102,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#25d366', textDecoration: 'none', flexShrink: 0 }}>
      <WhatsAppIcon size={size === 28 ? 13 : 11} />
    </a>
  )
}
function ExpiryRow({ label, sub, phone, days, waMsg }) {
  const urgent = days <= 2
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 14px', borderRadius: 12, background: urgent ? 'rgba(239,68,68,0.05)' : 'rgba(251,191,36,0.04)', border: `1px solid ${urgent ? 'rgba(239,68,68,0.18)' : 'rgba(251,191,36,0.14)'}` }}>
      <div style={{ width: 8, height: 8, borderRadius: '50%', background: urgent ? '#f87171' : '#fbbf24', flexShrink: 0 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ margin: 0, fontSize: '0.78rem', fontWeight: 700, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{label}</p>
        {sub  && <p style={{ margin: 0, fontSize: '0.65rem', color: 'var(--text-muted)' }}>{sub}</p>}
        {phone && <p className="mono" style={{ margin: '1px 0 0', fontSize: '0.6rem', color: '#25d366' }}>📱 {phone}</p>}
      </div>
      <WaBtn phone={phone} message={waMsg} />
      <span className="mono" style={{ fontSize: '0.7rem', fontWeight: 700, color: urgent ? '#f87171' : '#fbbf24', flexShrink: 0 }}>
        {days <= 0 ? 'Hoy' : `${days}d`}
      </span>
    </div>
  )
}

// ── Tarjeta de actividad por distribuidor (proveedor) ──────────────────────
function DistribuidorActivityCard({ dist }) {
  const [expanded, setExpanded] = useState(false)

  const dl          = daysLeft(dist.expiresAt)
  const isExpired   = dl !== null && dl < 0
  const isWarning   = dl !== null && dl >= 0 && dl <= 5
  const hasActivity = dist.totalRequests > 0

  const statusColor = !dist.hasUser ? 'var(--text-muted)' : isExpired ? '#f87171' : isWarning ? '#fbbf24' : '#86efac'
  const statusBg    = !dist.hasUser ? 'rgba(255,255,255,0.04)' : isExpired ? 'rgba(239,68,68,0.08)' : isWarning ? 'rgba(251,191,36,0.07)' : 'rgba(34,197,94,0.07)'
  const statusBorder= !dist.hasUser ? 'var(--border)' : isExpired ? 'rgba(239,68,68,0.2)' : isWarning ? 'rgba(251,191,36,0.18)' : 'rgba(34,197,94,0.18)'

  return (
    <div style={{ borderRadius: 14, background: statusBg, border: `1px solid ${statusBorder}`, overflow: 'hidden', transition: 'all 0.2s' }}>
      {/* Row principal */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', flexWrap: 'wrap' }}>

        {/* Avatar */}
        <div style={{ width: 38, height: 38, borderRadius: 10, background: dist.hasUser ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.05)', border: `1px solid ${dist.hasUser ? 'rgba(124,58,237,0.3)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '0.9rem', fontWeight: 800, color: dist.hasUser ? '#c4b5fd' : 'var(--text-muted)' }}>
          {dist.userName ? dist.userName[0].toUpperCase() : dist.code[0].toUpperCase()}
        </div>

        {/* Info */}
        <div style={{ flex: 1, minWidth: 120 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' }}>
            <p style={{ margin: 0, fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-primary)' }}>
              {dist.userName || '—'}
            </p>
            <span className="mono" style={{ fontSize: '0.62rem', fontWeight: 700, padding: '2px 7px', borderRadius: 6, background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)', color: '#a78bfa' }}>
              {dist.code}
            </span>
            {dist.label && (
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{dist.label}</span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 3, flexWrap: 'wrap' }}>
            {/* Estado conexión */}
            {dist.hasUser
              ? <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: '#86efac' }}><Wifi size={10} /> Registrado</span>
              : <span style={{ display: 'flex', alignItems: 'center', gap: 4, fontSize: '0.65rem', color: 'var(--text-muted)' }}><WifiOff size={10} /> Sin acceso aún</span>
            }
            {/* Último acceso */}
            {dist.lastRequest && (
              <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                Último código: <strong style={{ color: 'var(--text-secondary)' }}>{timeAgo(dist.lastRequest)}</strong>
              </span>
            )}
            {/* Expiración */}
            {dist.expiresAt && (
              <span style={{ fontSize: '0.65rem', color: statusColor }}>
                {isExpired ? `Venció ${fDate(dist.expiresAt)}` : `Vence en ${dl}d`}
              </span>
            )}
          </div>
        </div>

        {/* Stats rápidos */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
          {/* Hoy */}
          <div style={{ textAlign: 'center', padding: '6px 12px', borderRadius: 10, background: dist.today > 0 ? 'rgba(124,58,237,0.12)' : 'rgba(255,255,255,0.04)', border: `1px solid ${dist.today > 0 ? 'rgba(124,58,237,0.25)' : 'var(--border)'}` }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: dist.today > 0 ? '#c4b5fd' : 'var(--text-muted)', lineHeight: 1 }}>{dist.today}</div>
            <div style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: 2 }}>HOY</div>
          </div>
          {/* Total */}
          <div style={{ textAlign: 'center', padding: '6px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.03)', border: '1px solid var(--border)' }}>
            <div style={{ fontSize: '1rem', fontWeight: 800, color: hasActivity ? 'var(--text-primary)' : 'var(--text-muted)', lineHeight: 1 }}>{dist.totalRequests}</div>
            <div style={{ fontSize: '0.55rem', color: 'var(--text-muted)', marginTop: 2 }}>TOTAL</div>
          </div>
          {/* WA */}
          <WaBtn phone={dist.phone}
            message={dist.userName ? `Hola ${dist.userName}, un mensaje sobre tu código *${dist.code}* de StreamPanel.` : undefined} />
          {/* Expandir */}
          {hasActivity && (
            <button onClick={() => setExpanded(e => !e)}
              style={{ width: 30, height: 30, borderRadius: 8, background: expanded ? 'rgba(124,58,237,0.12)' : 'transparent', border: `1px solid ${expanded ? 'rgba(124,58,237,0.25)' : 'var(--border)'}`, display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', color: expanded ? '#c4b5fd' : 'var(--text-muted)', flexShrink: 0 }}>
              {expanded ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>
          )}
        </div>
      </div>

      {/* Detalle expandido */}
      {expanded && hasActivity && (
        <div style={{ borderTop: '1px solid rgba(255,255,255,0.06)', padding: '14px 16px', display: 'flex', gap: 20, flexWrap: 'wrap' }}>

          {/* Por plataforma */}
          {Object.keys(dist.byPlatform).length > 0 && (
            <div style={{ flex: 1, minWidth: 140 }}>
              <p style={{ margin: '0 0 8px', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Por plataforma</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {Object.entries(dist.byPlatform).map(([name, count]) => (
                  <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ flex: 1, fontSize: '0.72rem', color: 'var(--text-secondary)', fontWeight: 600 }}>{name}</div>
                    <div style={{ width: Math.max(20, (count / dist.totalRequests) * 80), height: 4, borderRadius: 4, background: 'rgba(124,58,237,0.5)', transition: 'width 0.3s' }} />
                    <span className="mono" style={{ fontSize: '0.65rem', color: '#a78bfa', fontWeight: 700, width: 20, textAlign: 'right' }}>{count}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Últimas solicitudes */}
          {dist.recentLogs?.length > 0 && (
            <div style={{ flex: 1, minWidth: 180 }}>
              <p style={{ margin: '0 0 8px', fontSize: '0.65rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Últimas solicitudes</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                {dist.recentLogs.map((log, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <div style={{ width: 6, height: 6, borderRadius: 2, background: log.platforms?.color || '#7c3aed', flexShrink: 0 }} />
                    <span style={{ fontSize: '0.7rem', color: 'var(--text-secondary)', flex: 1 }}>{log.platforms?.name || '—'}</span>
                    <span style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{timeAgo(log.created_at)}</span>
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

// ══════════════════════════════════════════════════════════
export default function Dashboard() {
  const { user, users, fetchUsers } = useAuth()
  const isAdmin     = user?.role === 'admin'
  const isProveedor = user?.role === 'proveedor'

  const [data,       setData]       = useState(null)
  const [provData,   setProvData]   = useState(null)
  const [activity,   setActivity]   = useState([])   // logs distribuidor
  const [loading,    setLoading]    = useState(true)
  const [actLoading, setActLoading] = useState(false)
  const [actTab,     setActTab]     = useState('all') // 'all' | 'active' | 'inactive'

  useEffect(() => {
    if (isAdmin) fetchUsers()

    fetch(`${API}/dashboard`, { headers: authHeaders() })
      .then(r => r.json())
      .then(d => { setData(d); setLoading(false) })
      .catch(() => setLoading(false))

    if (isProveedor) {
      Promise.all([
        fetch(`${API}/invite-codes`,  { headers: authHeaders() }).then(r => r.json()),
        fetch(`${API}/assignments`,   { headers: authHeaders() }).then(r => r.json()),
      ]).then(([codes, assignments]) => {
        setProvData({
          codes:       Array.isArray(codes)       ? codes       : [],
          assignments: Array.isArray(assignments) ? assignments : [],
        })
      }).catch(() => {})

      // Cargar actividad de distribuidores
      setActLoading(true)
      fetch(`${API}/assignments/activity`, { headers: authHeaders() })
        .then(r => r.json())
        .then(d => { setActivity(Array.isArray(d) ? d : []); setActLoading(false) })
        .catch(() => setActLoading(false))
    }
  }, [isAdmin, isProveedor])

  // ── Admin ───────────────────────────────────────────────
  const nonAdmins    = (users || []).filter(u => u.role !== 'admin')
  const pendingUsers = nonAdmins.filter(u => u.pending)
  const expiringUsers = data?.expiringUsers || []
  const expiringCodes = data?.expiringCodes || []

  // ── Proveedor ───────────────────────────────────────────
  const myCodesExpiring = (provData?.codes || []).filter(c => {
    if (!c.active || !c.expires_at) return false
    const dl = daysLeft(c.expires_at)
    return dl !== null && dl >= 0 && dl <= 7
  }).sort((a, b) => new Date(a.expires_at) - new Date(b.expires_at))

  const totalAssignments = (provData?.assignments || []).length
  const activeCodes      = (provData?.codes || []).filter(c => c.active).length

  // Filtro de actividad por tab
  const filteredActivity = activity.filter(d => {
    if (actTab === 'active')   return d.hasUser && d.userActive !== false
    if (actTab === 'inactive') return !d.hasUser || d.userActive === false
    return true
  })
  const totalCodesHoy = activity.reduce((s, d) => s + (d.today || 0), 0)

  // ── Stats ───────────────────────────────────────────────
  const adminStats = isAdmin && data?.stats ? [
    { label: 'Correos registrados',     value: data.stats.totalEmails,                           icon: <Mail size={17} /> },
    { label: 'Usuarios totales',        value: data.stats.totalUsers,                            icon: <Users size={17} /> },
    { label: 'Códigos hoy',             value: data.stats.codesToday,                            icon: <KeyRound size={17} />, highlight: true },
    { label: 'Pendientes',              value: data.stats.pendingUsers,                          icon: <Clock size={17} />,   alert: data.stats.pendingUsers > 0 },
    { label: 'Accesos por vencer (7d)', value: expiringUsers.length + expiringCodes.length,      icon: <AlertTriangle size={17} />, warn: expiringUsers.length + expiringCodes.length > 0 },
  ] : []

  const provStats = isProveedor ? [
    { label: 'Mis correos',          value: data?.stats?.myEmails ?? 0, icon: <Mail size={17} /> },
    { label: 'Asignaciones',         value: totalAssignments,           icon: <Share2 size={17} />, highlight: true },
    { label: 'Códigos activos',      value: activeCodes,                icon: <Ticket size={17} /> },
    { label: 'Solicitudes hoy',      value: totalCodesHoy,              icon: <BarChart2 size={17} />, highlight: totalCodesHoy > 0 },
    { label: 'Códigos por vencer',   value: myCodesExpiring.length,     icon: <AlertTriangle size={17} />, warn: myCodesExpiring.length > 0 },
  ] : []

  const userStats = !isAdmin && !isProveedor && data?.stats ? [
    { label: 'Mis correos',           value: data.stats.myEmails,    icon: <Mail size={17} /> },
    { label: 'Códigos obtenidos hoy', value: data.stats.myCodeToday, icon: <KeyRound size={17} />, highlight: true },
    { label: 'Plataformas activas',   value: data.stats.myPlatforms, icon: <Activity size={17} /> },
  ] : []

  const stats    = isAdmin ? adminStats : isProveedor ? provStats : userStats
  const rolLabel = isAdmin ? 'ADMINISTRADOR' : isProveedor ? 'PROVEEDOR' : 'USUARIO'

  return (
    <div style={{ maxWidth: 1100 }}>

      {/* Header */}
      <div className="anim-fade-up" style={{ marginBottom: 32, display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', flexWrap: 'wrap', gap: 16 }}>
        <div>
          <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>
            DASHBOARD · {rolLabel}
          </p>
          <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>
            Bienvenido, {user?.name?.split(' ')[0]}
          </h1>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 20, background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.15)' }}>
          <div className="glow-dot" />
          <span className="mono" style={{ fontSize: '0.72rem', color: '#86efac', fontWeight: 600 }}>Sistema activo</span>
        </div>
      </div>

      {/* Stats */}
      {loading ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 28 }}>
          {[1,2,3,4].map(i => <div key={i} className="stat-card" style={{ minHeight: 110, opacity: 0.4 }} />)}
        </div>
      ) : (
        <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 14, marginBottom: 28 }}>
          {stats.map(s => (
            <div key={s.label} className="stat-card" style={{
              borderColor: s.warn ? 'rgba(239,68,68,0.25)' : s.alert ? 'rgba(251,191,36,0.25)' : s.highlight ? 'rgba(124,58,237,0.25)' : undefined
            }}>
              <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                <div className="icon-box" style={
                  s.warn      ? { background: 'rgba(239,68,68,0.1)',   borderColor: 'rgba(239,68,68,0.25)',   color: '#f87171' } :
                  s.alert     ? { background: 'rgba(251,191,36,0.12)', borderColor: 'rgba(251,191,36,0.25)', color: '#fbbf24' } :
                  s.highlight ? { background: 'rgba(124,58,237,0.12)', borderColor: 'rgba(124,58,237,0.25)', color: '#a78bfa' } : {}
                }>{s.icon}</div>
                {(s.warn || s.alert) && s.value > 0 && (
                  <span className="badge" style={{ background: s.warn ? 'rgba(239,68,68,0.1)' : 'rgba(251,191,36,0.1)', color: s.warn ? '#f87171' : '#fbbf24', border: `1px solid ${s.warn ? 'rgba(239,68,68,0.2)' : 'rgba(251,191,36,0.2)'}`, fontSize: '0.58rem' }}>
                    ⚠ Revisar
                  </span>
                )}
              </div>
              <div style={{ fontSize: '2rem', fontWeight: 800, color: s.warn && s.value > 0 ? '#f87171' : s.alert && s.value > 0 ? '#fbbf24' : s.highlight ? '#c4b5fd' : 'var(--text-primary)', lineHeight: 1, marginBottom: 4 }}>
                {s.value}
              </div>
              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* ══ Grid inferior ══════════════════════════════════ */}
      <div style={{ display: 'grid', gridTemplateColumns: isAdmin || isProveedor ? '1fr 1fr' : '1fr', gap: 20 }}
        className="dash-grid">

        {/* Actividad reciente (todos los roles) */}
        <div className="card card-glow anim-fade-up-2" style={{ padding: 24 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 18 }}>
            <TrendingUp size={14} style={{ opacity: 0.6 }} />
            <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Actividad reciente</h2>
          </div>
          {!data?.recentCodes?.length ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <KeyRound size={26} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.3 }} />
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>Sin actividad aún</p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {data.recentCodes.map((c, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: c.platforms?.color || '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ color: 'white', fontWeight: 800, fontSize: '0.72rem' }}>{c.platforms?.name?.[0] || '?'}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 600, color: 'var(--text-primary)' }}>{c.platforms?.name || 'Plataforma'}</p>
                    <p className="mono" style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.emails?.email || ''}</p>
                  </div>
                  {c.code && <span className="mono" style={{ fontSize: '0.8rem', fontWeight: 800, color: '#c4b5fd' }}>{c.code}</span>}
                  <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', flexShrink: 0 }}>{timeAgo(c.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* ══ ADMIN: columna derecha ══════════════════════ */}
        {isAdmin && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {expiringUsers.length > 0 && (
              <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <AlertTriangle size={14} style={{ opacity: 0.7 }} />
                    <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Accesos por vencer</h2>
                  </div>
                  <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 700, background: 'rgba(239,68,68,0.1)', color: '#f87171', border: '1px solid rgba(239,68,68,0.2)' }}>
                    {expiringUsers.length} en 7d
                  </span>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {expiringUsers.map(u => {
                    const dl = daysLeft(u.expires_at)
                    return <ExpiryRow key={u.id} label={u.name} sub={`${u.role} · vence ${fDate(u.expires_at)}`} phone={u.phone} days={dl} waMsg={`Hola ${u.name}, tu acceso a StreamPanel vence en ${dl} día${dl !== 1 ? 's' : ''}. Renueva para continuar. 🙌`} />
                  })}
                </div>
              </div>
            )}
            {expiringCodes.length > 0 && (
              <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                    <Ticket size={14} style={{ opacity: 0.7 }} />
                    <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Códigos dist. por vencer</h2>
                  </div>
                  <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 700, background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.25)' }}>
                    {expiringCodes.length} en 7d
                  </span>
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
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
                  <AlertTriangle size={14} style={{ opacity: 0.7 }} />
                  <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Vencimientos próximos</h2>
                </div>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center', padding: '16px 0' }}>✅ Sin vencimientos en los próximos 7 días</p>
              </div>
            )}
            <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Usuarios pendientes</h2>
                {pendingUsers.length > 0 && (
                  <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 700, background: 'rgba(251,191,36,0.12)', color: '#fbbf24', border: '1px solid rgba(251,191,36,0.25)' }}>
                    {pendingUsers.length} pendiente{pendingUsers.length > 1 ? 's' : ''}
                  </span>
                )}
              </div>
              {pendingUsers.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center', padding: '12px 0' }}>✅ Sin solicitudes pendientes</p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {pendingUsers.slice(0, 4).map(u => (
                    <div key={u.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px', borderRadius: 12, background: 'rgba(251,191,36,0.04)', border: '1px solid rgba(251,191,36,0.15)' }}>
                      <div style={{ width: 30, height: 30, borderRadius: 8, background: 'rgba(251,191,36,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontSize: '0.78rem', fontWeight: 800, color: '#fbbf24' }}>
                        {u.name?.[0]?.toUpperCase()}
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p style={{ margin: 0, fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>{u.name}</p>
                        <p className="mono" style={{ margin: 0, fontSize: '0.6rem', color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{u.email}</p>
                        {u.phone && <p className="mono" style={{ margin: '1px 0 0', fontSize: '0.6rem', color: '#25d366' }}>📱 {u.phone}</p>}
                      </div>
                      <WaBtn phone={u.phone} message={`Hola ${u.name}, tu solicitud de acceso a StreamPanel está siendo revisada. ¡Te avisamos pronto!`} />
                    </div>
                  ))}
                  <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', margin: '6px 0 0', textAlign: 'center' }}>
                    Ve a <strong style={{ color: '#a78bfa' }}>Usuarios</strong> para aprobarlos
                  </p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ PROVEEDOR: columna derecha ══════════════════ */}
        {isProveedor && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 20 }}>
            {/* Códigos por vencer */}
            <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <Ticket size={14} style={{ opacity: 0.7 }} />
                  <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Códigos por vencer</h2>
                </div>
                <span style={{ padding: '2px 10px', borderRadius: 20, fontSize: '0.65rem', fontWeight: 700, background: myCodesExpiring.length > 0 ? 'rgba(239,68,68,0.1)' : 'rgba(34,197,94,0.1)', color: myCodesExpiring.length > 0 ? '#f87171' : '#86efac', border: `1px solid ${myCodesExpiring.length > 0 ? 'rgba(239,68,68,0.2)' : 'rgba(34,197,94,0.2)'}` }}>
                  {myCodesExpiring.length > 0 ? `${myCodesExpiring.length} en 7d` : '✅ Todo OK'}
                </span>
              </div>
              {myCodesExpiring.length === 0 ? (
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center', padding: '16px 0' }}>
                  {(provData?.codes || []).length === 0 ? 'Aún no tienes códigos creados' : 'Sin vencimientos próximos'}
                </p>
              ) : (
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {myCodesExpiring.map(c => {
                    const dl = daysLeft(c.expires_at)
                    return <ExpiryRow key={c.id} label={c.code} sub={`${c.label || 'Sin nombre'} · vence ${fDate(c.expires_at)}`} phone={c.phone} days={dl} waMsg={`Hola${c.label ? ` ${c.label}` : ''}, tu código *${c.code}* vence en ${dl} día${dl !== 1 ? 's' : ''}. Renueva para seguir con acceso. 🙌`} />
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══ USER normal ════════════════════════════════ */}
        {!isAdmin && !isProveedor && (
          <div className="card card-glow anim-fade-up-3" style={{ padding: 24 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
              <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Plataformas disponibles</h2>
              <span className="badge badge-violet">Activas</span>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {[
                { name: 'Netflix',      color: '#E50914' },
                { name: 'Disney+',      color: '#113CCF' },
                { name: 'HBO Max',      color: '#5822B4' },
                { name: 'Crunchyroll',  color: '#F47521' },
                { name: 'Amazon Prime', color: '#00A8E0' },
              ].map(({ name, color }) => (
                <div key={name} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 12px', borderRadius: 10, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
                  <div style={{ width: 28, height: 28, borderRadius: 7, background: color, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ color: 'white', fontWeight: 800, fontSize: '0.72rem' }}>{name[0]}</span>
                  </div>
                  <span style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-primary)', flex: 1 }}>{name}</span>
                  <div style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(34,197,94,0.7)', boxShadow: '0 0 6px rgba(34,197,94,0.5)' }} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ══ PROVEEDOR: Logs de actividad de distribuidores ══ */}
      {isProveedor && (
        <div className="card card-glow anim-fade-up-3" style={{ padding: 24, marginTop: 20 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18, flexWrap: 'wrap', gap: 12 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <BarChart2 size={15} style={{ opacity: 0.7 }} />
              <h2 style={{ fontSize: '0.95rem', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>Actividad de distribuidores</h2>
              <span style={{ padding: '2px 9px', borderRadius: 20, fontSize: '0.62rem', fontWeight: 700, background: 'rgba(124,58,237,0.12)', color: '#c4b5fd', border: '1px solid rgba(124,58,237,0.2)' }}>
                {activity.length} código{activity.length !== 1 ? 's' : ''}
              </span>
            </div>
            {/* Tabs filtro */}
            <div style={{ display: 'flex', gap: 6 }}>
              {[
                { id: 'all',      label: `Todos (${activity.length})` },
                { id: 'active',   label: `Activos (${activity.filter(d => d.hasUser && d.userActive !== false).length})` },
                { id: 'inactive', label: `Sin acceso (${activity.filter(d => !d.hasUser || d.userActive === false).length})` },
              ].map(tab => (
                <button key={tab.id} onClick={() => setActTab(tab.id)}
                  style={{ padding: '6px 12px', borderRadius: 10, border: `1px solid ${actTab === tab.id ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: actTab === tab.id ? 'rgba(124,58,237,0.12)' : 'transparent', color: actTab === tab.id ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {actLoading ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10, padding: '40px 0' }}>
              <span className="spinner" style={{ width: 20, height: 20, borderWidth: 2 }} />
              <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Cargando actividad...</span>
            </div>
          ) : filteredActivity.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '40px 0' }}>
              <BarChart2 size={28} color="var(--text-muted)" style={{ margin: '0 auto 12px', display: 'block', opacity: 0.3 }} />
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                {activity.length === 0 ? 'Aún no tienes distribuidores activos' : 'Sin distribuidores en este filtro'}
              </p>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              {filteredActivity.map(dist => (
                <DistribuidorActivityCard key={dist.codeId} dist={dist} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* Responsivo */}
      <style>{`
        @media (max-width: 700px) {
          .dash-grid {
            grid-template-columns: 1fr !important;
          }
        }
      `}</style>
    </div>
  )
}