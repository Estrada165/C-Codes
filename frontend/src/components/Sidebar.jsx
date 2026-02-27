import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Mail, KeyRound, LogOut, Users,
  Settings, ChevronLeft, ChevronRight, Sun, Moon, Share2, Ticket, Inbox
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import StreamLogo from './StreamLogo'

export default function Sidebar({ mobileOpen, onMobileClose }) {
  const { user, logout, theme, toggleTheme } = useAuth()
  const navigate       = useNavigate()
  const isAdmin        = user?.role === 'admin'
  const isProveedor    = user?.role === 'proveedor'
  const isDistribuidor = user?.role === 'distribuidor'
  const [collapsed, setCollapsed] = useState(false)

  const handleLogout = () => { logout(); navigate('/') }

  const roleLabel = isAdmin ? 'admin' : isProveedor ? 'proveedor' : 'distribuidor'
  const w = collapsed ? '68px' : '240px'

  const mainLinks = [
    ...(!isDistribuidor ? [{ to: '/app',             icon: LayoutDashboard, label: 'Dashboard',         end: true  }] : []),
    ...(isAdmin || isProveedor ? [{ to: '/app/emails',       icon: Mail,            label: 'Correos',           end: false }] : []),
    // Distribuidor: Mis correos asignados
    ...(isDistribuidor ? [{ to: '/app/my-emails',    icon: Inbox,           label: 'Mis correos',       end: false }] : []),
    { to: '/app/codes',         icon: KeyRound,        label: isDistribuidor ? 'Obtener código' : 'Obtener código', end: false },
    ...(isAdmin || isProveedor ? [{ to: '/app/assignments',  icon: Share2,          label: 'Asignaciones',      end: false }] : []),
    ...(isAdmin || isProveedor ? [{ to: '/app/invite-codes', icon: Ticket,          label: 'Códigos acceso',    end: false }] : []),
  ]

  const adminLinks = isAdmin ? [
    { to: '/app/users', icon: Users, label: 'Usuarios' },
  ] : []

  const accountLinks = !isDistribuidor ? [
    { to: '/app/settings', icon: Settings, label: 'Configuración' },
  ] : []

  const renderLink = (link, isMobile) => {
    const Icon = link.icon
    return (
      <NavLink key={link.to} to={link.to} end={link.end}
        onClick={isMobile ? onMobileClose : undefined}
        className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        style={{ justifyContent: collapsed && !isMobile ? 'center' : undefined, padding: collapsed && !isMobile ? '11px' : undefined }}
        title={collapsed && !isMobile ? link.label : undefined}>
        <Icon size={17} strokeWidth={1.8} style={{ flexShrink: 0 }} />
        {(!collapsed || isMobile) && link.label}
      </NavLink>
    )
  }

  const SectionLabel = ({ label, isMobile }) => (!collapsed || isMobile) ? (
    <div className="mono" style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '0 12px', marginBottom: 8, marginTop: 20 }}>
      {label}
    </div>
  ) : <div style={{ height: 16 }} />

  const inner = (isMobile = false) => (
    <>
      {/* Logo */}
      <div style={{ padding: collapsed && !isMobile ? '20px 0' : '28px 20px 24px', borderBottom: '1px solid var(--sidebar-border)', display: 'flex', alignItems: 'center', justifyContent: collapsed && !isMobile ? 'center' : 'flex-start', gap: 12 }}>
        <StreamLogo size={collapsed && !isMobile ? 30 : 36} />
        {(!collapsed || isMobile) && (
          <div>
            <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.02em' }}>
              Stream<span style={{ color: 'var(--violet-light)' }}>Panel</span>
            </div>
            <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginTop: 1 }}>
              v1.0 · {roleLabel}
            </div>
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{ flex: 1, padding: collapsed && !isMobile ? '12px 8px' : '16px 12px', display: 'flex', flexDirection: 'column', gap: 4, overflowY: 'auto', overflowX: 'hidden' }}>
        {(!collapsed || isMobile) && (
          <div className="mono" style={{ fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)', letterSpacing: '0.12em', textTransform: 'uppercase', padding: '0 12px', marginBottom: 8 }}>
            {isDistribuidor ? 'Acceso' : 'Principal'}
          </div>
        )}

        {mainLinks.map(l => renderLink(l, isMobile))}

        {adminLinks.length > 0 && (
          <>
            <SectionLabel label="Administración" isMobile={isMobile} />
            {adminLinks.map(l => renderLink(l, isMobile))}
          </>
        )}

        {accountLinks.length > 0 && (
          <>
            <SectionLabel label="Cuenta" isMobile={isMobile} />
            {accountLinks.map(l => renderLink(l, isMobile))}
          </>
        )}
      </nav>

      {/* Footer */}
      <div style={{ padding: collapsed && !isMobile ? '12px 8px' : '16px 12px', borderTop: '1px solid var(--sidebar-border)', display: 'flex', flexDirection: 'column', gap: 4 }}>
        <button onClick={toggleTheme}
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', fontSize: '0.8rem', fontWeight: 500, fontFamily: 'Outfit, sans-serif', justifyContent: collapsed && !isMobile ? 'center' : undefined }}
          title={collapsed && !isMobile ? (theme === 'dark' ? 'Modo claro' : 'Modo oscuro') : undefined}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(124,58,237,0.35)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}>
          {theme === 'dark' ? <Sun size={15} strokeWidth={1.8} /> : <Moon size={15} strokeWidth={1.8} />}
          {(!collapsed || isMobile) && (theme === 'dark' ? 'Modo claro' : 'Modo oscuro')}
        </button>

        {!isMobile && !isDistribuidor && (
          <button onClick={() => setCollapsed(c => !c)}
            style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', background: 'transparent', border: 'none', color: 'var(--text-muted)', fontSize: '0.8rem', fontWeight: 500, fontFamily: 'Outfit, sans-serif', justifyContent: collapsed ? 'center' : undefined }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'rgba(124,58,237,0.06)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent' }}>
            {collapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
            {!collapsed && 'Colapsar menú'}
          </button>
        )}

        {(!collapsed || isMobile) ? (
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '10px 12px' }}>
            <div style={{ width: 34, height: 34, borderRadius: 10, background: isDistribuidor ? 'linear-gradient(135deg,#059669,#10b981)' : 'linear-gradient(135deg,#7c3aed,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.85rem', fontWeight: 800, color: 'white', flexShrink: 0 }}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{ fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{user?.name}</div>
              <div className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)' }}>{roleLabel}</div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
            <div style={{ width: 30, height: 30, borderRadius: 9, background: isDistribuidor ? 'linear-gradient(135deg,#059669,#10b981)' : 'linear-gradient(135deg,#7c3aed,#a855f7)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: '0.8rem', fontWeight: 800, color: 'white' }}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
          </div>
        )}

        <button onClick={handleLogout}
          style={{ width: '100%', display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', background: 'transparent', border: 'none', color: 'rgba(248,113,113,0.7)', fontSize: '0.8rem', fontWeight: 500, fontFamily: 'Outfit, sans-serif', justifyContent: collapsed && !isMobile ? 'center' : undefined }}
          title={collapsed && !isMobile ? 'Cerrar sesión' : undefined}
          onMouseEnter={e => { e.currentTarget.style.color = '#f87171'; e.currentTarget.style.background = 'rgba(239,68,68,0.08)' }}
          onMouseLeave={e => { e.currentTarget.style.color = 'rgba(248,113,113,0.7)'; e.currentTarget.style.background = 'transparent' }}>
          <LogOut size={15} strokeWidth={1.8} />
          {(!collapsed || isMobile) && 'Cerrar sesión'}
        </button>
      </div>
    </>
  )

  return (
    <>
      <aside className="sidebar-desktop" style={{
        width: w, minWidth: w,
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        display: 'flex', flexDirection: 'column',
        transition: 'width 0.25s ease, min-width 0.25s ease',
        overflow: 'hidden', height: '100%', flexShrink: 0,
      }}>
        {inner(false)}
      </aside>

      {mobileOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex' }}>
          <div onClick={onMobileClose} style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(4px)' }} />
          <aside style={{ position: 'relative', zIndex: 1, width: '240px', height: '100%', background: 'var(--sidebar-bg)', borderRight: '1px solid var(--sidebar-border)', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
            {inner(true)}
          </aside>
        </div>
      )}
    </>
  )
}