import { useState, useEffect, Suspense } from 'react'
import { Outlet } from 'react-router-dom'
import { Menu, Clock, AlertTriangle, X } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import Sidebar from './Sidebar'
import { BrandName, PanelLogo } from './BrandMark'
import Toaster from './Toaster'
import { TourHost, RouteTours } from './Tour'
import { InstallHost } from './InstallApp'
import { WhatsNew, ExpiryBanner } from './Announce'
import TopProgress from './TopProgress'
import { useRealtime } from '../lib/realtime'
import { PageSkeleton } from './ui'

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
  const cls     = expired || urgent ? 'expiry-danger' : warn ? 'expiry-warn' : 'expiry-ok'
  const label   = expired ? 'Acceso vencido' : dl === 0 ? 'Vence hoy' : `${dl}d restantes`
  return (
    <div className={cls} style={{ padding: '5px 11px', gap: 5, fontSize: '0.7rem', flexShrink: 0 }}>
      {expired || urgent
        ? <AlertTriangle size={12} style={{ flexShrink: 0 }} />
        : <Clock size={12} style={{ flexShrink: 0 }} />}
      <span style={{ fontWeight: 700, whiteSpace: 'nowrap' }}>{label}</span>
    </div>
  )
}

export default function Layout() {
  const { user } = useAuth()
  useRealtime(user?.id)   // la página abierta se refresca sola cuando alguien guarda un cambio
  const [mobileOpen, setMobileOpen] = useState(false)
  const [expiresAt,  setExpiresAt]  = useState(null)

  // Tema manejado desde AuthContext — no necesita useEffect aquí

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
    <div className="app-shell">
      <Sidebar mobileOpen={mobileOpen} onMobileClose={() => setMobileOpen(false)} />

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', minWidth: 0 }}>

        {/* Mobile topbar */}
        <div className="show-mobile" style={{
          padding: '0 16px',
          height: '56px',
          borderBottom: '1px solid var(--border)',
          background: 'var(--bg-surface)',
          display: 'flex', alignItems: 'center', gap: 12,
          flexShrink: 0,
        }}>
          <button onClick={() => setMobileOpen(true)} data-tour="menu-btn" aria-label="Abrir menú"
            style={{
              background: 'none', border: 'none',
              color: 'var(--text-primary)', cursor: 'pointer',
              display: 'flex', padding: 6, borderRadius: 8,
              flexShrink: 0,
            }}>
            <Menu size={20} strokeWidth={1.9} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 8, flex: 1, minWidth: 0 }}>
            <PanelLogo size={26} />
            <span style={{
              fontSize: '0.95rem', fontWeight: 800,
              color: 'var(--text-primary)', letterSpacing: '-0.02em',
              whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0,
            }}>
              <BrandName />
            </span>
          </div>

          {showExpiry && expiresAt && <ExpiryIndicator expiresAt={expiresAt} />}
        </div>

        {/* Desktop topbar — solo expiry */}
        {showExpiry && expiresAt && (
          <div className="hide-mobile" style={{
            padding: '8px clamp(16px, 4vw, 40px)',
            borderBottom: '1px solid var(--border)',
            background: 'var(--bg-surface)',
            display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
            flexShrink: 0,
          }}>
            <ExpiryIndicator expiresAt={expiresAt} />
          </div>
        )}

        {/* Contenido principal */}
        <main className="app-main">
          {showExpiry && expiresAt && <ExpiryBanner user={user} expiresAt={expiresAt} />}
          <Suspense fallback={<PageSkeleton />}>
            <Outlet />
          </Suspense>
        </main>
        <Toaster />
        <TourHost />
        <TopProgress />
        <InstallHost />
        <WhatsNew user={user} />
        <RouteTours />
      </div>
    </div>
  )
}