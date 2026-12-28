// StreamPanel v3 · Un solo botón «?» por pantalla (antes «?» + brújula)
// Abre un menú pequeño con: ayuda de la sección · recorrido guiado · qué significa cada ícono.
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import {
  HelpCircle, Lightbulb, Compass, Shapes, Share2, Pencil, Trash2, Clock, PauseCircle, X,
  CalendarClock, Phone, Power, Copy, Settings, Layers, Link2,
} from 'lucide-react'
import { routeTourId, startTour } from './Tour'
import { WhatsAppIcon } from './ui'

/* ══ Leyenda de íconos por sección (solo proveedor/admin) ══ */
const DOT = (color) => () => <span style={{ width: 9, height: 9, borderRadius: 99, background: color, boxShadow: `0 0 6px ${color}` }} />
const LEGENDS = {
  emails: [
    { icon: Layers,      text: '+ Plataforma: agrega plataformas al correo' },
    { icon: Share2,      text: 'Asignar el correo a un distribuidor' },
    { icon: Pencil,      text: 'Editar el correo o su clave' },
    { icon: Trash2,      text: 'Eliminar el correo', tone: 'danger' },
    { icon: Clock,       text: 'Cambiar la vigencia de una plataforma' },
    { icon: PauseCircle, text: 'Suspender o reactivar una plataforma' },
    { icon: X,           text: 'Quitar una plataforma del correo', tone: 'danger' },
    { icon: DOT('var(--color-success, #22c55e)'), text: 'Correo conectado' },
    { icon: DOT('var(--color-warn, #f59e0b)'),    text: 'Sin revisar (tócalo para probar)' },
    { icon: DOT('var(--color-danger, #ef4444)'),  text: 'Sin conexión: revisa la clave' },
  ],
  'invite-codes': [
    { icon: Copy,          text: 'Copiar el código' },
    { icon: Link2,         text: 'Copiar el enlace de acceso' },
    { icon: WhatsAppIcon,  text: 'Enviar el acceso por WhatsApp', tone: 'wa' },
    { icon: Phone,         text: 'Editar el WhatsApp del distribuidor', tone: 'wa' },
    { icon: Share2,        text: 'Asignarle correos' },
    { icon: CalendarClock, text: 'Renovar o cambiar el vencimiento' },
    { icon: Power,         text: 'Activar o desactivar el acceso', tone: 'warn' },
    { icon: Trash2,        text: 'Eliminar el código', tone: 'danger' },
  ],
  assignments: [
    { icon: Clock,    text: 'Cambiar la vigencia de la asignación' },
    { icon: Settings, text: 'Elegir qué tipos de código puede pedir' },
    { icon: Trash2,   text: 'Quitar la asignación', tone: 'danger' },
  ],
}

const CSS = `
.hm { position: relative; flex-shrink: 0; }
.hm-btn {
  width: 32px; height: 32px; border-radius: 10px; cursor: pointer; display: inline-grid; place-items: center;
  color: var(--text-muted); background: var(--bg-key, transparent); border: 1px solid var(--border);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 2px 0 rgba(0,0,0,.35); transition: color .15s, border-color .15s;
}
[data-theme="light"] .hm-btn { background: #fff; box-shadow: inset 0 1px 0 #fff, 0 2px 0 rgba(15,15,40,.10); }
.hm-btn:hover, .hm-btn.on { color: var(--violet-light, #a78bfa); border-color: var(--brand-line, rgba(139,92,246,.4)); }
.hm-btn:active { transform: translateY(2px); box-shadow: none; }
.hm-pop {
  position: absolute; top: calc(100% + 8px); right: 0; z-index: 60; width: min(290px, calc(100vw - 32px)); padding: 6px;
  border-radius: 14px; background: var(--bg-surface, #0c0c11); border: 1px solid var(--border);
  box-shadow: 0 18px 40px -12px rgba(0,0,0,.55); animation: hmIn .16s ease both; transform-origin: top right;
}
[data-theme="light"] .hm-pop { background: #fff; box-shadow: 0 18px 40px -14px rgba(15,15,40,.25); }
@keyframes hmIn { from { opacity: 0; transform: scale(.96) translateY(-4px) } to { opacity: 1; transform: none } }
.hm-item {
  width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 10px; cursor: pointer;
  background: none; border: none; text-align: left; font: inherit; color: var(--text-primary);
}
.hm-item:hover { background: var(--brand-soft, rgba(139,92,246,.1)); }
.hm-ic { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; flex-shrink: 0; color: var(--violet-light, #a78bfa); background: var(--brand-soft, rgba(139,92,246,.12)); }
.hm-t { margin: 0; font-size: .8rem; font-weight: 700; }
.hm-d { margin: 1px 0 0; font-size: .68rem; color: var(--text-muted); }
@media (min-width: 641px) { .hm-pop { right: auto; left: 0; transform-origin: top left; } }
.lg-back { position: fixed; inset: 0; z-index: 400; background: rgba(4,4,8,.55); backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px); animation: lgFade .18s ease both; }
@keyframes lgFade { from { opacity: 0 } to { opacity: 1 } }
.lg-panel {
  position: fixed; z-index: 401; display: flex; flex-direction: column; max-height: min(78vh, 640px);
  border-radius: 20px; background: var(--bg-elevated, #111118); border: 1px solid var(--border);
  box-shadow: 0 30px 80px -20px rgba(0,0,0,.6);
}
[data-theme="light"] .lg-panel { background: #fff; box-shadow: 0 30px 80px -24px rgba(15,15,40,.35); }
.lg-panel { left: 16px; right: 16px; top: 50%; transform: translateY(-50%); animation: lgPop .22s cubic-bezier(.2,.9,.3,1.15) both; }
@keyframes lgPop { from { opacity: 0; transform: translateY(-46%) scale(.97) } to { opacity: 1; transform: translateY(-50%) } }
@media (min-width: 901px) {
  .lg-back { background: transparent; backdrop-filter: none; -webkit-backdrop-filter: none; }
  .lg-panel { left: auto; right: 24px; top: 88px; bottom: auto; width: 330px; transform: none; animation: lgSlide .24s ease both; }
  .lg-back.dim { background: rgba(4,4,8,.35); }
  @keyframes lgSlide { from { opacity: 0; transform: translateX(16px) } to { opacity: 1; transform: none } }
}
.lg-head { display: flex; align-items: center; gap: 10px; padding: 16px 16px 12px; border-bottom: 1px solid var(--border-subtle, var(--border)); }
.lg-head-ic { width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; color: var(--brand-ink, #fff); background: var(--brand-grad, linear-gradient(135deg,#8b5cf6,#22d3ee)); }
.lg-title { margin: 0; font-size: .9rem; font-weight: 800; color: var(--text-primary); }
.lg-sub { margin: 1px 0 0; font-size: .68rem; color: var(--text-muted); }
.lg-x { margin-left: auto; width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; cursor: pointer; border: 1px solid var(--border); background: transparent; color: var(--text-muted); }
.lg-x:hover { color: var(--text-primary); border-color: var(--brand-line); }
.lg-body { overflow: auto; padding: 8px 10px 12px; }
.hm-head { display: flex; align-items: center; gap: 6px; padding: 6px 6px 8px; font-size: .74rem; font-weight: 800; color: var(--text-primary); }
.hm-back { display: grid; place-items: center; width: 26px; height: 26px; border-radius: 8px; border: none; background: none; color: var(--text-muted); cursor: pointer; }
.hm-back:hover { color: var(--text-primary); background: var(--brand-soft, rgba(139,92,246,.1)); }
.hm-leg { display: flex; flex-direction: column; gap: 2px; max-height: 60vh; overflow: auto; padding: 0 4px 4px; }
.hm-leg-row { display: flex; align-items: center; gap: 10px; padding: 7px 6px; font-size: .76rem; color: var(--text-secondary, var(--text-muted)); }
.hm-leg-ic { width: 28px; height: 28px; border-radius: 8px; display: grid; place-items: center; flex-shrink: 0; color: var(--violet-light, #a78bfa); background: var(--brand-soft, rgba(139,92,246,.12)); }
.hm-leg-ic.danger { color: var(--color-danger, #ef4444); background: color-mix(in srgb, var(--color-danger, #ef4444) 12%, transparent); }
.hm-leg-ic.warn { color: var(--color-warn, #f59e0b); background: color-mix(in srgb, var(--color-warn, #f59e0b) 12%, transparent); }
.hm-leg-ic.wa { color: #25d366; background: rgba(37,211,102,.12); }
`
let injected = false
function useStyles() {
  useEffect(() => {
    if (injected) return
    const el = document.createElement('style'); el.textContent = CSS; document.head.appendChild(el); injected = true
  }, [])
}

// help = { content, open, toggle } de useSectionHelp · section = clave de la sección
export function HelpMenu({ help, section, user }) {
  useStyles()
  const { pathname } = useLocation()
  const tourId = routeTourId(pathname, user?.role)
  const staff = user?.role === 'admin' || user?.role === 'proveedor'
  const legend = staff ? LEGENDS[section] : null
  const [open, setOpen] = useState(false)
  const [showLegend, setShowLegend] = useState(false)
  const ref = useRef(null)

  useEffect(() => {
    if (!open) return
    const onDown = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const onKey  = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', onDown); document.addEventListener('keydown', onKey)
    return () => { document.removeEventListener('pointerdown', onDown); document.removeEventListener('keydown', onKey) }
  }, [open])

  const hasHelp = !!help?.content
  if (!hasHelp && !tourId && !legend) return null

  const items = [
    hasHelp && { icon: Lightbulb, t: help.open ? 'Ocultar ayuda' : 'Ayuda de esta sección', d: 'Qué puedes hacer aquí', run: () => { help.toggle(); setOpen(false) } },
    tourId  && { icon: Compass,   t: 'Recorrido guiado',      d: 'Te mostramos paso a paso',       run: () => { setOpen(false); startTour(tourId, user?.id) } },
    legend  && { icon: Shapes,    t: 'Qué significa cada ícono', d: 'Leyenda de los botones',      run: () => { setOpen(false); setShowLegend(true) } },
  ].filter(Boolean)

  return (
    <div className="hm" ref={ref}>
      <button type="button" className={`hm-btn${open ? ' on' : ''}`} data-tour="tour-btn"
        onClick={() => setOpen(o => !o)} aria-label="Ayuda" aria-expanded={open} title="Ayuda">
        <HelpCircle size={17} />
      </button>
      {open && (
        <div className="hm-pop" role="menu">
          {items.map(it => {
            const Icon = it.icon
            return (
              <button key={it.t} type="button" className="hm-item" role="menuitem" onClick={it.run}>
                <span className="hm-ic"><Icon size={15} /></span>
                <span style={{ minWidth: 0 }}><p className="hm-t">{it.t}</p><p className="hm-d">{it.d}</p></span>
              </button>
            )
          })}
        </div>
      )}
      {showLegend && legend && <LegendPanel items={legend} onClose={() => setShowLegend(false)} />}
    </div>
  )
}

// Leyenda: en móvil, ventana centrada con fondo translúcido; en PC, panel en el costado derecho
function LegendPanel({ items, onClose }) {
  // En PC: si sobra espacio a la derecha del contenido, el panel va ahí, a la altura de los bloques;
  // si no sobra, se apoya en el borde derecho, a la misma altura, con el fondo levemente oscurecido.
  const [place, setPlace] = useState(null)
  useLayoutEffect(() => {
    const calc = () => {
      if (window.innerWidth <= 900) return setPlace(null)
      const head = document.querySelector('.page-head, .dash-header')
      const page = head?.parentElement?.getBoundingClientRect()
      const top  = Math.max(76, (head?.getBoundingClientRect().bottom || 88) + 8)
      const room = page ? window.innerWidth - page.right - 24 : 0
      setPlace(room >= 340
        ? { style: { left: page.right + 20, right: 'auto', top, width: Math.min(360, room - 4) }, dim: false }
        : { style: { right: 24, left: 'auto', top }, dim: true })
    }
    calc(); window.addEventListener('resize', calc)
    return () => window.removeEventListener('resize', calc)
  }, [])
  useEffect(() => {
    const onKey = (e) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])
  return createPortal(
    <>
      <div className={`lg-back${place?.dim ? ' dim' : ''}`} onClick={onClose} />
      <div className="lg-panel" role="dialog" aria-label="Qué significa cada ícono" style={place?.style}>
        <div className="lg-head">
          <span className="lg-head-ic"><Shapes size={16} /></span>
          <div style={{ minWidth: 0 }}>
            <p className="lg-title">Qué significa cada ícono</p>
            <p className="lg-sub">Botones de esta pantalla</p>
          </div>
          <button type="button" className="lg-x" onClick={onClose} aria-label="Cerrar"><X size={15} /></button>
        </div>
        <div className="lg-body hm-leg" style={{ maxHeight: 'none' }}>
          {items.map(({ icon: Icon, text, tone }) => (
            <div key={text} className="hm-leg-row">
              <span className={`hm-leg-ic ${tone || ''}`}><Icon size={14} /></span>{text}
            </div>
          ))}
        </div>
      </div>
    </>,
    document.body
  )
}
