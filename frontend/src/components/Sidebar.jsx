import { useState } from 'react'
import { NavLink, useNavigate } from 'react-router-dom'
import {
  LayoutDashboard, Mail, KeyRound, LogOut, Users,
  Settings, ChevronLeft, ChevronRight, Sun, Moon, Share2, Ticket, Inbox, Store
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { BrandName, PanelLogo } from './BrandMark'
import InstallApp from './InstallApp'

const MONO = 'JetBrains Mono, monospace'

export default function Sidebar({ mobileOpen, onMobileClose }) {
  const { user, logout, theme, toggleTheme } = useAuth()
  const navigate       = useNavigate()
  const isAdmin        = user?.role === 'admin'
  const isProveedor    = user?.role === 'proveedor'
  const isDistribuidor = user?.role === 'distribuidor'
  const [collapsed, setCollapsed] = useState(false)

  const handleLogout = () => { logout(); navigate('/') }
  const roleLabel    = isAdmin ? 'Admin' : isProveedor ? 'Proveedor' : 'Distribuidor'
  const w            = collapsed ? '64px' : '232px'

  const mainLinks = [
    { to: '/app', icon: LayoutDashboard, label: isDistribuidor ? 'Inicio' : 'Dashboard', end: true },
    ...(isAdmin || isProveedor ? [{ to: '/app/emails',       icon: Mail,            label: 'Correos',        end: false }] : []),
    ...(isDistribuidor ? [{ to: '/app/my-emails',    icon: Inbox,           label: 'Mis correos',    end: false }] : []),
    { to: '/app/codes',         icon: KeyRound,        label: 'Obtener código', end: false },
    ...(isAdmin || isProveedor ? [{ to: '/app/assignments',  icon: Share2,          label: 'Asignaciones',   end: false }] : []),
    ...(isAdmin || isProveedor ? [{ to: '/app/invite-codes', icon: Ticket,          label: 'Códigos acceso', end: false }] : []),
    ...(isAdmin || isProveedor ? [{ to: '/app/streamvault',  icon: Store,           label: isAdmin ? 'StreamVault' : 'Ventas StreamVault', end: false, tour: 'nav-streamvault' }] : []),
  ]
  const adminLinks   = isAdmin ? [{ to: '/app/users', icon: Users, label: 'Usuarios' }] : []
  const accountLinks = [{ to: '/app/settings', icon: Settings, label: 'Configuración' }]

  // Avatar: proveedor/admin con el degradado de marca, distribuidor con el compañero
  const avatarBg = isDistribuidor
    ? 'linear-gradient(135deg, var(--brand-2), color-mix(in srgb, var(--brand-2) 55%, var(--brand)))'
    : 'var(--brand-grad)'

  const renderLink = (link, isMobile) => {
    const Icon = link.icon
    return (
      <NavLink key={link.to} to={link.to} end={link.end}
        onClick={isMobile ? onMobileClose : undefined}
        className={({ isActive }) => `nav-link${isActive ? ' active' : ''}`}
        data-tour={link.tour || `nav${link.to.replace(/\//g, '-')}`}
        style={{
          justifyContent: collapsed && !isMobile ? 'center' : undefined,
          padding: collapsed && !isMobile ? '9px 0' : undefined,
          margin: '0 4px',
        }}
        title={collapsed && !isMobile ? link.label : undefined}>
        <Icon size={16} strokeWidth={1.9} style={{ flexShrink: 0 }} />
        {(!collapsed || isMobile) && <span style={{ fontSize: '0.875rem' }}>{link.label}</span>}
      </NavLink>
    )
  }

  const SectionLabel = ({ label, isMobile }) => (!collapsed || isMobile) ? (
    <div style={{
      fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)',
      letterSpacing: '0.1em', textTransform: 'uppercase',
      padding: '0 14px', marginBottom: 4, marginTop: 18,
      fontFamily: MONO,
    }}>
      {label}
    </div>
  ) : <div style={{ height: 14 }} />

  const footBtn = (isMobile) => ({
    width: '100%', display: 'flex', alignItems: 'center', gap: 8,
    padding: collapsed && !isMobile ? '9px 0' : '9px 12px',
    justifyContent: collapsed && !isMobile ? 'center' : undefined,
    borderRadius: 10, cursor: 'pointer',
    fontSize: '0.82rem', fontWeight: 500, fontFamily: 'inherit',
  })

  const inner = (isMobile = false) => (
    <>
      {/* Logo + nombre del panel */}
      <div style={{
        padding: collapsed && !isMobile ? '20px 0' : '22px 16px 20px',
        borderBottom: '1px solid var(--sidebar-border)',
        display: 'flex', alignItems: 'center',
        justifyContent: collapsed && !isMobile ? 'center' : 'flex-start',
        gap: 10, minWidth: 0,
      }}>
        <PanelLogo size={collapsed && !isMobile ? 28 : 32} />
        {(!collapsed || isMobile) && (
          <div style={{
            minWidth: 0, fontSize: '1.05rem', fontWeight: 800,
            color: 'var(--text-primary)', letterSpacing: '-0.03em',
            whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
          }}>
            <BrandName />
          </div>
        )}
      </div>

      {/* Nav */}
      <nav style={{
        flex: 1,
        padding: collapsed && !isMobile ? '10px 4px' : '12px 4px',
        display: 'flex', flexDirection: 'column', gap: 2,
        overflowY: 'auto', overflowX: 'hidden',
      }}>
        {(!collapsed || isMobile) && (
          <div style={{
            fontSize: '0.6rem', fontWeight: 700, color: 'var(--text-muted)',
            letterSpacing: '0.1em', textTransform: 'uppercase',
            padding: '0 14px', marginBottom: 4, fontFamily: MONO,
          }}>
            {isDistribuidor ? 'Acceso' : 'Principal'}
          </div>
        )}

        {mainLinks.map(l => renderLink(l, isMobile))}

        {adminLinks.length > 0 && (
          <>
            <SectionLabel label="Admin" isMobile={isMobile} />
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
      <div style={{
        padding: collapsed && !isMobile ? '10px 4px' : '12px 8px',
        borderTop: '1px solid var(--sidebar-border)',
        display: 'flex', flexDirection: 'column', gap: 3,
      }}>
        <InstallApp compact={collapsed && !isMobile} />

        {/* Tema */}
        <button onClick={toggleTheme}
          title={collapsed && !isMobile ? (theme === 'dark' ? 'Modo claro' : 'Modo oscuro') : undefined}
          style={{ ...footBtn(isMobile), background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'var(--brand-line)'; e.currentTarget.style.color = 'var(--text-primary)' }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.color = 'var(--text-secondary)' }}>
          {theme === 'dark'
            ? <Sun size={14} strokeWidth={1.9} />
            : <Moon size={14} strokeWidth={1.9} />}
          {(!collapsed || isMobile) && (theme === 'dark' ? 'Modo claro' : 'Modo oscuro')}
        </button>

        {/* Colapsar — solo desktop y no distribuidor */}
        {!isMobile && !isDistribuidor && (
          <button onClick={() => setCollapsed(c => !c)}
            style={{ ...footBtn(false), background: 'transparent', border: 'none', color: 'var(--text-muted)' }}
            onMouseEnter={e => { e.currentTarget.style.color = 'var(--text-primary)'; e.currentTarget.style.background = 'var(--brand-softer)' }}
            onMouseLeave={e => { e.currentTarget.style.color = 'var(--text-muted)'; e.currentTarget.style.background = 'transparent' }}>
            {collapsed ? <ChevronRight size={14} /> : <><ChevronLeft size={14} /><span>Colapsar</span></>}
          </button>
        )}

        {/* Usuario */}
        {(!collapsed || isMobile) ? (
          <div style={{
            display: 'flex', alignItems: 'center', gap: 10,
            padding: '10px 12px', borderRadius: 10,
            background: 'var(--brand-softer)',
            border: '1px solid var(--border)',
          }}>
            <div style={{
              width: 32, height: 32, borderRadius: 9, background: avatarBg,
              boxShadow: 'inset 0 1px 0 rgba(255,255,255,0.25), 0 2px 0 var(--brand-deep)',
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.8rem', fontWeight: 800, color: 'var(--brand-ink)', flexShrink: 0,
            }}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
            <div style={{ overflow: 'hidden', flex: 1 }}>
              <div style={{
                fontSize: '0.82rem', fontWeight: 700,
                color: 'var(--text-primary)',
                whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis',
              }}>{user?.name}</div>
              <div style={{ fontSize: '0.62rem', color: 'var(--text-muted)', fontFamily: MONO }}>
                {roleLabel.toLowerCase()}
              </div>
            </div>
          </div>
        ) : (
          <div style={{ display: 'flex', justifyContent: 'center', padding: '6px 0' }}>
            <div style={{
              width: 28, height: 28, borderRadius: 8, background: avatarBg,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              fontSize: '0.75rem', fontWeight: 800, color: 'var(--brand-ink)',
            }}>
              {user?.name?.[0]?.toUpperCase() || 'U'}
            </div>
          </div>
        )}

        {/* Logout */}
        <button onClick={handleLogout}
          title={collapsed && !isMobile ? 'Cerrar sesión' : undefined}
          style={{ ...footBtn(isMobile), background: 'transparent', border: 'none', color: 'color-mix(in srgb, var(--color-danger) 65%, transparent)' }}
          onMouseEnter={e => { e.currentTarget.style.color = 'var(--color-danger)'; e.currentTarget.style.background = 'var(--color-danger-bg)' }}
          onMouseLeave={e => { e.currentTarget.style.color = 'color-mix(in srgb, var(--color-danger) 65%, transparent)'; e.currentTarget.style.background = 'transparent' }}>
          <LogOut size={14} strokeWidth={1.9} />
          {(!collapsed || isMobile) && 'Cerrar sesión'}
        </button>
      </div>
    </>
  )

  return (
    <>
      {/* Desktop */}
      <aside className="sidebar-desktop" style={{
        width: w, minWidth: w,
        background: 'var(--sidebar-bg)',
        borderRight: '1px solid var(--sidebar-border)',
        display: 'flex', flexDirection: 'column',
        height: '100%', flexShrink: 0, overflow: 'hidden',
      }}>
        {inner(false)}
      </aside>

      {/* Mobile overlay */}
      {mobileOpen && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 200, display: 'flex' }}>
          <div onClick={onMobileClose} style={{
            position: 'absolute', inset: 0,
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(6px)',
          }} />
          <aside style={{
            position: 'relative', zIndex: 1,
            width: '260px', height: '100%',
            background: 'var(--sidebar-bg)',
            borderRight: '1px solid var(--sidebar-border)',
            display: 'flex', flexDirection: 'column', overflow: 'hidden',
            animation: 'slideDown 0.22s ease',
          }}>
            {inner(true)}
          </aside>
        </div>
      )}
    </>
  )
}
