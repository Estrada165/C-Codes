import { useState, useEffect } from 'react'
import { Mail, Clock, AlertTriangle, Check } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}
function formatDate(iso) {
  if (!iso) return ''
  return new Date(iso).toLocaleDateString('es-PE', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric' })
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

export default function MyEmails() {
  const [assignments, setAssignments] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')

  useEffect(() => {
    fetch(`${API}/assignments/my`, { headers: authHeaders() })
      .then(async r => {
        const data = await r.json()
        if (!r.ok) { setError(data.message || 'Error'); return }
        setAssignments(Array.isArray(data) ? data : [])
      })
      .catch(() => setError('Error de conexión'))
      .finally(() => setLoading(false))
  }, [])

  // Agrupar por correo
  const grouped = assignments.reduce((acc, a) => {
    const emailId = a.emails?.id
    if (!emailId) return acc
    if (!acc[emailId]) acc[emailId] = { email: a.emails.email, platforms: [] }
    acc[emailId].platforms.push(a)
    return acc
  }, {})
  const groupedList = Object.values(grouped)

  const expiringSoon = assignments.filter(a => {
    const dl = daysLeft(a.expires_at)
    return dl !== null && dl >= 0 && dl <= 7
  }).length

  return (
    <div style={{ maxWidth: 820 }}>
      {/* Header */}
      <div className="anim-fade-up" style={{ marginBottom: 28 }}>
        <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>
          DISTRIBUIDOR · MIS CORREOS
        </p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>
          Mis correos asignados
        </h1>
        <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
          Correos y plataformas que tu proveedor te ha asignado
        </p>
      </div>

      {/* Stats */}
      {!loading && !error && groupedList.length > 0 && (
        <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 12, marginBottom: 24 }}>
          {[
            { label: 'Correos asignados',    value: groupedList.length,   color: '#a78bfa', icon: <Mail  size={17} color="#a78bfa" /> },
            { label: 'Plataformas activas',   value: assignments.length,   color: '#86efac', icon: <Check size={17} color="#86efac" /> },
            { label: 'Por vencer (≤7 días)',  value: expiringSoon,         color: '#fbbf24', icon: <Clock size={17} color="#fbbf24" /> },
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

      {/* Error */}
      {error && (
        <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 14, padding: '18px 22px', display: 'flex', alignItems: 'center', gap: 14 }}>
          <AlertTriangle size={20} color="#f87171" style={{ flexShrink: 0 }} />
          <div>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.88rem', color: '#fca5a5' }}>Sin acceso</p>
            <p style={{ margin: '3px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>{error}</p>
          </div>
        </div>
      )}

      {loading && <div style={{ textAlign: 'center', padding: 60 }}><span className="spinner" style={{ width: 32, height: 32, borderWidth: 3, display: 'inline-block' }} /></div>}

      {!loading && !error && groupedList.length === 0 && (
        <div className="card" style={{ padding: '60px 40px', textAlign: 'center' }}>
          <div style={{ width: 64, height: 64, borderRadius: 18, background: 'rgba(124,58,237,0.08)', border: '1px solid rgba(124,58,237,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 20px' }}>
            <Mail size={28} color="rgba(167,139,250,0.5)" />
          </div>
          <h3 style={{ margin: '0 0 8px', fontSize: '1rem', fontWeight: 700, color: 'var(--text-secondary)' }}>Sin correos asignados</h3>
          <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--text-muted)' }}>Tu proveedor aún no te ha asignado ningún correo.</p>
        </div>
      )}

      {/* Lista agrupada por correo */}
      {!loading && !error && groupedList.length > 0 && (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {groupedList.map(group => (
            <div key={group.email} className="card" style={{ padding: '18px 20px' }}>

              {/* Cabecera correo */}
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 14 }}>
                <div style={{ width: 40, height: 40, borderRadius: 11, background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <Mail size={17} color="#a78bfa" />
                </div>
                <div>
                  <p style={{ margin: 0, fontSize: '0.9rem', fontWeight: 700, color: 'var(--text-primary)' }}>{group.email}</p>
                  <p style={{ margin: '2px 0 0', fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                    {group.platforms.length} plataforma{group.platforms.length !== 1 ? 's' : ''}
                  </p>
                </div>
              </div>

              {/* Una fila por plataforma con su vigencia */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {group.platforms.map(a => {
                  const dl      = daysLeft(a.expires_at)
                  const expired = a.expires_at && dl < 0
                  return (
                    <div key={a.id} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '11px 14px', borderRadius: 11, background: expired ? 'rgba(239,68,68,0.04)' : 'var(--input-bg)', border: `1px solid ${expired ? 'rgba(239,68,68,0.15)' : 'var(--border)'}`, flexWrap: 'wrap' }}>

                      {/* Plataforma */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: 9, flex: 1, minWidth: 100 }}>
                        <div style={{ width: 30, height: 30, borderRadius: 8, background: a.platform?.color || '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <span style={{ color: 'white', fontWeight: 800, fontSize: '0.72rem' }}>{a.platform?.name?.[0] || '?'}</span>
                        </div>
                        <span style={{ fontSize: '0.84rem', fontWeight: 700, color: expired ? 'var(--text-muted)' : 'var(--text-primary)', textDecoration: expired ? 'line-through' : 'none' }}>
                          {a.platform?.name || 'Plataforma'}
                        </span>
                        {expired && <span style={{ fontSize: '0.65rem', color: '#f87171', fontWeight: 600 }}>· Vencido</span>}
                      </div>

                      {/* Vigencia */}
                      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 3, flexShrink: 0 }}>
                        <ExpiryBadge expiresAt={a.expires_at} />
                        {a.expires_at && (
                          <span className="mono" style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>
                            {expired ? 'Venció' : 'Vence'}: {formatDate(a.expires_at)}
                          </span>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}