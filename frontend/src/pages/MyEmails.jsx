import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { Mail, Clock, CheckCircle2, KeyRound, Copy, Check } from 'lucide-react'
import PlatformIcon from '../components/PlatformIcon'
import { PageHeader, Tiles, Notice, ExpiryBadge, EmptyState, PageLoader } from '../components/ui'
import { daysLeft, fDate } from '../lib/dates'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

export default function MyEmails() {
  const [assignments, setAssignments] = useState([])
  const [loading,     setLoading]     = useState(true)
  const [error,       setError]       = useState('')
  const [copied,      setCopied]      = useState(null)

  const apiV = useApiVersion()
  useEffect(() => {
    fetch(`${API}/assignments/my`, { headers: authHeaders() })
      .then(async r => {
        const data = await r.json()
        if (!r.ok) { setError(data.message || 'Error'); return }
        setAssignments(Array.isArray(data) ? data : [])
      })
      .catch(() => setError('Error de conexión'))
      .finally(() => setLoading(false))
  }, [apiV])

  const copy = (text) => {
    navigator.clipboard.writeText(text).catch(() => {})
    setCopied(text); setTimeout(() => setCopied(null), 1800)
  }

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
      <PageHeader
        help="my-emails"
        eyebrow={['Distribuidor', 'Mis correos']}
        title="Mis correos asignados"
        subtitle="Correos y plataformas que tu proveedor te ha asignado"
        actions={!loading && !error && groupedList.length > 0 && (
          <Link to="/app/codes" className="btn-primary" style={{ textDecoration: 'none' }}><KeyRound size={16} /> Obtener código</Link>
        )}
      />

      {!loading && !error && groupedList.length > 0 && (
        <Tiles items={[
          { label: 'Correos',         value: groupedList.length, icon: Mail,         tone: 'brand' },
          { label: 'Plataformas',     value: assignments.length, icon: CheckCircle2, tone: 'success' },
          { label: 'Por vencer (7d)', value: expiringSoon,       icon: Clock,        tone: expiringSoon ? 'warn' : 'muted' },
        ]} />
      )}

      {error && <Notice tone="danger" title="Sin acceso">{error}</Notice>}

      {loading && <PageLoader />}

      {!loading && !error && groupedList.length === 0 && (
        <EmptyState icon={Mail} title="Sin correos asignados" text="Tu proveedor aún no te ha asignado ningún correo." />
      )}

      {!loading && !error && groupedList.length > 0 && (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {groupedList.map(group => (
            <div key={group.email} className="card group-card">
              <div className="group-head">
                <div className="icon-box"><Mail size={17} /></div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="ellipsis group-title">{group.email}</p>
                  <div className="group-meta">
                    <span>{group.platforms.length} plataforma{group.platforms.length !== 1 ? 's' : ''}</span>
                  </div>
                </div>
                <button className="btn-ghost btn-sm" onClick={() => copy(group.email)} title="Copiar correo">
                  {copied === group.email ? <Check size={13} /> : <Copy size={13} />} <span className="hide-xs">{copied === group.email ? 'Copiado' : 'Copiar'}</span>
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {group.platforms.map(a => {
                  const dl      = daysLeft(a.expires_at)
                  const expired = a.expires_at && dl < 0
                  return (
                    <div key={a.id} className={`item-row${expired ? ' is-expired' : ''}`}>
                      <PlatformIcon name={a.platform?.name} color={a.platform?.color} size={32} />
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <p className="ellipsis item-title" style={{ textDecoration: expired ? 'line-through' : 'none', color: expired ? 'var(--text-muted)' : undefined }}>
                          {a.platform?.name || 'Plataforma'}
                        </p>
                        {a.expires_at && (
                          <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>
                            {expired ? 'Venció' : 'Vence'} el {fDate(a.expires_at)}
                          </p>
                        )}
                      </div>
                      <ExpiryBadge expiresAt={a.expires_at} />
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
