import { useState, useEffect } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, Clock, AlertTriangle } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import Sidebar from './Sidebar'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}

function ExpiryIndicator({ expiresAt }) {
  const dl = daysLeft(expiresAt)
  if (dl === null) return null

  const expired = dl < 0
  const urgent  = !expired && dl <= 3
  const warn    = !expired && dl <= 7

  const cls   = expired || urgent ? 'expiry-danger' : warn ? 'expiry-warn' : 'expiry-ok'
  const label = expired ? 'Acceso vencido' : dl === 0 ? 'Vence hoy' : `${dl}d restantes`

  return (
    <div className={cls} style={{ padding: '6px 12px', gap: 6, fontSize: '0.72rem', flexShrink: 0 }}>
      {expired || urgent
        ? <AlertTriangle size={13} style={{ flexShrink: 0 }} />
        : <Clock size={13} style={{ flexShrink: 0 }} />
      }
      <span style={{ fontWeight: 800, whiteSpace: 'nowrap' }}>{label}</span>
      {!expired && (
        <span style={{ fontSize: '0.63rem', color: 'var(--text-muted)', marginLeft: 2, whiteSpace: 'nowrap' }}>
          · activo
        </span>
      )}
    </div>
  )
}

export default function Layout() {
  const { user, theme } = useAuth()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expiresAt,  setExpiresAt]  = useState(null)

  const isDistribuidor = user?.role === 'distribuidor'
  const isProveedor    = user?.role === 'proveedor'
  const showExpiry     = isDistribuidor || isProveedor

  useEffect(() => {
    if (!showExpiry) return
    fetch(`${API}/auth/me`, { headers: authHeaders() })
      .then(r => r.json())
      .then(data => { if (data.expires_at) setExpiresAt(data.expires_at) })
      .catch(() => {})
  }, [showExpiry])

  return (
    <div data-theme={theme} style={{
      display: 'flex', height: '100vh',
      background: 'var(--bg-base)', overflow: 'hidden',
      transition: 'background 0.3s ease, color 0.3s ease',
    }}>
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

        {/* Mobile topbar */}
        <div className="show-mobile" style={{
          padding: '14px 20px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
          display: 'flex', alignItems: 'center', gap: 14,
          transition: 'background 0.3s ease',
        }}>
          <button onClick={() => setMobileOpen(true)}
            style={{ background: 'none', border: 'none', color: 'var(--text-primary)', cursor: 'pointer', display: 'flex', padding: 4, borderRadius: 8 }}>
            <Menu size={22} />
          </button>
          <div style={{ fontSize: '1rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em', flex: 1 }}>
            Stream<span style={{ color: '#a855f7' }}>Panel</span>
          </div>
          {showExpiry && expiresAt && <ExpiryIndicator expiresAt={expiresAt} />}
        </div>

        {/* Desktop topbar — solo para distribuidor y proveedor */}
        {showExpiry && expiresAt && (
          <div style={{
            padding: '10px clamp(16px, 4vw, 40px)',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
            transition: 'background 0.3s ease',
          }}
            className="hide-mobile">
            <ExpiryIndicator expiresAt={expiresAt} />
          </div>
        )}

        <main style={{
          flex: 1, overflowY: 'auto',
          padding: 'clamp(20px, 4vw, 40px) clamp(16px, 4vw, 40px)',
          background: 'var(--bg-base)',
          transition: 'background 0.3s ease',
        }}>
          <Outlet />
        </main>
      </div>
    </div>
  )
}