// StreamPanel v2 · Piezas de interfaz compartidas por todas las páginas.
// Antes cada página repetía estos estilos inline (y con colores fijos que
// no se adaptaban al modo claro ni al color de marca del proveedor).
import { HelpMenu } from './HelpMenu'
import { useEffect } from 'react'
import { X, Check, Clock, Search, AlertTriangle, Trash2, CheckCircle2, Info } from 'lucide-react'
import { daysLeft } from '../lib/dates'
import { useAuth } from '../context/useAuth'
import { useSectionHelp, HelpCard } from './SectionHelp'

/* ── Encabezado de página ─────────────────────────────── */
// help = clave de la sección (ej. 'emails') → botón «?» junto al título + ayuda que sale la 1.ª vez
export function PageHeader({ eyebrow = [], title, subtitle, actions, help }) {
  const parts = Array.isArray(eyebrow) ? eyebrow : [eyebrow]
  const { user } = useAuth()
  const h = useSectionHelp(help, user)
  return (
    <>
      <div className="anim-fade-up page-head">
        <div style={{ minWidth: 0 }}>
          {parts.length > 0 && (
            <p className="dash-eyebrow">
              {parts.map((p, i) => (
                <span key={i} style={{ display: 'contents' }}>
                  {i > 0 && <span className="dash-eyebrow-sep" />}
                  <span>{p}</span>
                </span>
              ))}
            </p>
          )}
          <div className="title-row">
            <h1 className="dash-title" style={{ minWidth: 0 }}>{title}</h1>
            <HelpMenu help={h} section={help} user={user} />
          </div>
          {subtitle && <p className="page-sub">{subtitle}</p>}
        </div>
        {actions && <div className="page-actions"><span style={{ display: 'contents' }} data-tour="page-action">{actions}</span></div>}
      </div>
      {h.content && h.open && <HelpCard content={h.content} onClose={h.close} />}
    </>
  )
}

/* ── Fichas de métricas compactas ─────────────────────── */
// items: [{ label, value, icon: LucideIcon, tone: 'brand'|'success'|'warn'|'danger'|'cyan' }]
export function Tiles({ items, className = 'anim-fade-up-1' }) {
  return (
    <div className={`tiles ${className}`}>
      {items.map(({ label, value, icon: Icon, tone = 'brand', onClick, active }) => {
        const inner = (
          <>
            <div className="tile-icon"><Icon size={17} /></div>
            <div style={{ minWidth: 0 }}>
              <div className="tile-value">{value}</div>
              <div className="tile-label">{label}</div>
            </div>
          </>
        )
        // Con onClick la ficha funciona como filtro
        return onClick
          ? <button key={label} type="button" className={`tile tile-${tone} tile-btn${active ? ' on' : ''}`} onClick={onClick} aria-pressed={!!active}>{inner}</button>
          : <div key={label} className={`tile tile-${tone}`}>{inner}</div>
      })}
    </div>
  )
}

/* ── Aviso (error / éxito / advertencia / info) ──────── */
const NOTICE_ICONS = { danger: AlertTriangle, success: CheckCircle2, warn: AlertTriangle, info: Info }
export function Notice({ tone = 'danger', title, children, onClose, icon, style }) {
  const Icon = icon || NOTICE_ICONS[tone]
  return (
    <div className={`notice tone-${tone} anim-slide-down`} style={style}>
      <Icon size={16} className="tone-text" style={{ flexShrink: 0, marginTop: 1 }} />
      <div style={{ flex: 1, minWidth: 0 }}>
        {title && <p className="notice-title tone-text">{title}</p>}
        {children && <div className="notice-body">{children}</div>}
      </div>
      {onClose && (
        <button onClick={onClose} className="notice-x" aria-label="Cerrar"><X size={14} /></button>
      )}
    </div>
  )
}

/* ── Modal base ───────────────────────────────────────── */
export function Modal({ title, subtitle, icon: Icon, iconTone = 'brand', onClose, children, footer, width = 480, bodyGap = 16 }) {
  // Esc cierra · bloquea el scroll del fondo mientras está abierto
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose?.() }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = prev }
  }, [onClose])

  return (
    // Sin cierre al tocar el fondo: en móvil es fácil tocarlo sin querer y perder lo escrito
    <div className="overlay">
      <div className="modal" style={{ maxWidth: width }} role="dialog" aria-modal="true">
        {title || Icon ? (
          <>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
                {Icon && <div className={`modal-icon tone-${iconTone}`}><Icon size={19} /></div>}
                <div style={{ minWidth: 0 }}>
                  <h3 className="modal-title">{title}</h3>
                  {subtitle && <div className="modal-sub">{subtitle}</div>}
                </div>
              </div>
              {onClose && <button onClick={onClose} className="modal-x" aria-label="Cerrar"><X size={18} /></button>}
            </div>
            <div className="divider" />
          </>
        ) : onClose && (
          <button onClick={onClose} className="modal-x" aria-label="Cerrar" style={{ position: 'absolute', top: 14, right: 14, zIndex: 3 }}><X size={18} /></button>
        )}
        <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: bodyGap }}>
          {children}
        </div>
        {footer && (<>{(title || Icon) && <div className="divider" />}<div className="modal-footer">{footer}</div></>)}
      </div>
    </div>
  )
}

/* ── Diálogo de confirmación ──────────────────────────── */
export function ConfirmDialog({ tone = 'danger', title, message, confirmLabel = 'Confirmar', icon, onConfirm, onCancel, loading }) {
  const Icon = icon || (tone === 'danger' ? Trash2 : CheckCircle2)
  return (
    <Modal onClose={loading ? undefined : onCancel} width={380} bodyGap={8}
      footer={<>
        <button className="btn-ghost" onClick={onCancel} disabled={loading}>Cancelar</button>
        <button className={tone === 'danger' ? 'btn-danger' : 'btn-primary'} onClick={onConfirm} disabled={loading}>
          {loading ? <><span className="spinner" /> Procesando...</> : <><Icon size={14} /> {confirmLabel}</>}
        </button>
      </>}>
      <div style={{ textAlign: 'center', paddingTop: 14 }}>
        <div className={`confirm-icon ${tone === 'danger' ? 'danger' : tone === 'success' ? 'success' : 'brand'}`}><Icon size={24} /></div>
        <h3 className="modal-title" style={{ marginBottom: 6 }}>{title}</h3>
        <p style={{ margin: 0, fontSize: '0.84rem', color: 'var(--text-secondary)', lineHeight: 1.55 }}>{message}</p>
      </div>
    </Modal>
  )
}

/* ── Chip seleccionable (tecla pequeña) ───────────────── */
export function Chip({ active, onClick, children, tone, className = '', style, title, disabled }) {
  return (
    <button type="button" onClick={onClick} title={title} disabled={disabled}
      className={`chip${active ? ' active' : ''}${tone ? ` chip-${tone}` : ''} ${className}`} style={style}>
      {children}
    </button>
  )
}

/* ── Casilla visual ───────────────────────────────────── */
export function Check2({ on, tone }) {
  return (
    <span className={`chk${on ? ' on' : ''}${tone ? ` chk-${tone}` : ''}`} aria-hidden="true">
      {on && <Check size={11} strokeWidth={3} />}
    </span>
  )
}

/* ── Fila "toggle" con casilla (Sin expiración, Ilimitado…) */
export function CheckRow({ on, onClick, children }) {
  return (
    <button type="button" onClick={onClick} className={`check-row${on ? ' on' : ''}`}>
      <Check2 on={on} /> {children}
    </button>
  )
}

/* ── Insignia de vigencia ─────────────────────────────── */
export function ExpiryBadge({ expiresAt, small = false }) {
  if (!expiresAt) return <span style={{ fontSize: small ? '0.62rem' : '0.66rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Sin límite</span>
  const dl      = daysLeft(expiresAt)
  const expired = dl < 0
  const cls     = expired || dl <= 3 ? 'expiry-danger' : dl <= 7 ? 'expiry-warn' : 'expiry-ok'
  const label   = expired ? 'Vencido' : dl === 0 ? 'Hoy' : `${dl}d`
  return (
    <span className={cls} style={{ fontSize: small ? '0.6rem' : '0.64rem' }}>
      <Clock size={small ? 9 : 11} /> {label}
    </span>
  )
}

/* ── WhatsApp ─────────────────────────────────────────── */
export function WhatsAppIcon({ size = 14 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}

export function waUrl(phone, message) {
  const clean = (phone || '').replace(/\D/g, '')
  return `https://wa.me/${clean}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}

// Campo de teléfono con icono de WhatsApp
export function PhoneInput({ value, onChange, autoFocus }) {
  return (
    <div style={{ position: 'relative' }}>
      <span className="input-icon wa"><WhatsAppIcon size={15} /></span>
      <input type="tel" value={value} onChange={onChange} autoFocus={autoFocus}
        placeholder="+51 999 999 999" className="input-field" style={{ paddingLeft: 40 }} />
    </div>
  )
}

/* ── Botón icono de fila (acciones) ───────────────────── */
// tone: 'brand' | 'danger' | 'warn' | 'success' | 'wa'
export function IconBtn({ title, onClick, tone = 'brand', children, disabled, size = 30, href, solid }) {
  const cls = `icon-btn ib-${tone}${solid ? ' solid' : ''}`
  const style = { width: size, height: size }
  if (href) {
    return <a href={href} target="_blank" rel="noopener noreferrer" title={title} aria-label={title} className={cls} style={style}>{children}</a>
  }
  return (
    <button type="button" onClick={onClick} title={title} aria-label={title} disabled={disabled} className={cls} style={style}>
      {children}
    </button>
  )
}

/* ── Buscador ─────────────────────────────────────────── */
export function SearchInput({ value, onChange, placeholder, className = 'anim-fade-up-1', style }) {
  return (
    <div className={`search ${className}`} style={style}>
      <Search size={15} className="search-icon" />
      <input value={value} onChange={e => onChange(e.target.value)} placeholder={placeholder}
        className="input-field" style={{ paddingLeft: 40, paddingRight: value ? 38 : 16 }} />
      {value && <button className="search-x" onClick={() => onChange('')} aria-label="Limpiar"><X size={14} /></button>}
    </div>
  )
}

/* ── Estado vacío ─────────────────────────────────────── */
export function EmptyState({ icon: Icon, title, text, action, className = 'anim-fade-up-2' }) {
  return (
    <div className={`card empty ${className}`}>
      <div className="empty-icon"><Icon size={26} /></div>
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {action}
    </div>
  )
}

/* ── Cargando página ──────────────────────────────────── */
// Silueta de la lista mientras carga: se siente más rápido que un círculo girando
export function PageLoader({ rows = 4 }) {
  return (
    <div className="sk-list" aria-busy="true" aria-label="Cargando">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="card sk-row" style={{ animationDelay: `${i * 60}ms` }}>
          <div className="skeleton sk-ico" />
          <div style={{ flex: 1, minWidth: 0 }}>
            <div className="skeleton sk-line" style={{ width: `${62 - i * 7}%` }} />
            <div className="skeleton sk-line sk-sm" style={{ width: `${38 + i * 5}%` }} />
          </div>
          <div className="skeleton sk-pill" />
        </div>
      ))}
    </div>
  )
}

// Silueta de una página completa (mientras se descarga la sección)
export function PageSkeleton() {
  return (
    <div className="sk-page" aria-busy="true" aria-label="Cargando">
      <div className="skeleton sk-eyebrow" />
      <div className="skeleton sk-title" />
      <div className="sk-tiles">{[0, 1, 2].map(i => <div key={i} className="skeleton sk-tile" />)}</div>
      <PageLoader rows={3} />
    </div>
  )
}
