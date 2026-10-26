// StreamPanel v2 · Guías de inicio (minimalistas, se pueden cerrar)
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X, Palette, Mail, Ticket, Share2, Sparkles, MousePointerClick, ListChecks, Copy, ArrowRight } from 'lucide-react'

function useDismiss(key) {
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem(key) === '1' } catch { return false } })
  const hide = () => { try { localStorage.setItem(key, '1') } catch { /* ignore */ } setHidden(true) }
  return [hidden, hide]
}

/* ── Proveedor: checklist que se marca sola ─────────────── */
export function ProviderGuide({ userId, done }) {
  const [hidden, hide] = useDismiss(`sp_guide_prov:${userId}`)
  const steps = [
    { id: 'brand',  icon: Palette, title: 'Personaliza tu panel',   text: 'Nombre, logo y color que verán tus distribuidores.', to: '/app/settings',     cta: 'Personalizar' },
    { id: 'email',  icon: Mail,    title: 'Agrega tu primer correo', text: 'Con la clave de aplicación y sus plataformas.',       to: '/app/emails',       cta: 'Agregar correo' },
    { id: 'code',   icon: Ticket,  title: 'Crea un distribuidor',    text: 'Genera su código y envíale el enlace por WhatsApp.', to: '/app/invite-codes', cta: 'Crear código' },
    { id: 'assign', icon: Share2,  title: 'Asígnale un correo',      text: 'Elige qué plataformas y por cuántos días.',           to: '/app/assignments',  cta: 'Asignar' },
  ]
  const count = steps.filter(s => done[s.id]).length
  if (hidden || count === steps.length) return null
  const next = steps.find(s => !done[s.id])

  return (
    <div className="guide-card anim-fade-up-1">
      <div className="guide-card-head">
        <div className="guide-card-icon"><Sparkles size={16} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="guide-card-title">Pon tu panel en marcha</p>
          <p className="guide-card-sub">{count} de {steps.length} listos</p>
        </div>
        <button className="modal-x" onClick={hide} aria-label="Ocultar guía" title="Ocultar"><X size={16} /></button>
      </div>
      <div className="guide-progress"><span style={{ width: `${(count / steps.length) * 100}%` }} /></div>
      <div className="guide-list">
        {steps.map((s, i) => {
          const Icon = s.icon, ok = !!done[s.id], isNext = s === next
          return (
            <div key={s.id} className={`guide-item${ok ? ' ok' : ''}${isNext ? ' next' : ''}`}>
              <span className="guide-dot">{ok ? <Check size={12} strokeWidth={3} /> : i + 1}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <p className="guide-item-t"><Icon size={13} /> {s.title}</p>
                {isNext && <p className="guide-item-d">{s.text}</p>}
              </div>
              {isNext && <Link to={s.to} className="btn-primary btn-sm" style={{ textDecoration: 'none' }}>{s.cta} <ArrowRight size={13} /></Link>}
            </div>
          )
        })}
      </div>
    </div>
  )
}

/* ── Distribuidor: 3 pasos, una sola vez ────────────────── */
export function DistributorGuide({ userId }) {
  const [hidden, hide] = useDismiss(`sp_guide_dist:${userId}`)
  if (hidden) return null
  const steps = [
    { icon: MousePointerClick, t: 'Toca tu plataforma', d: 'Aquí abajo, en «Tus plataformas».' },
    { icon: ListChecks,        t: 'Elige correo y tipo', d: 'Inicio de sesión, modo viaje, hogar…' },
    { icon: Copy,              t: 'Usa tu código',       d: 'Si es de inicio de sesión, se copia solo.' },
  ]
  return (
    <div className="guide-card anim-fade-up-1">
      <div className="guide-card-head">
        <div className="guide-card-icon"><Sparkles size={16} /></div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <p className="guide-card-title">Así obtienes un código</p>
          <p className="guide-card-sub">Solo 3 pasos</p>
        </div>
        <button className="btn-ghost btn-sm" onClick={hide}>Entendido</button>
      </div>
      <div className="guide-steps-row">
        {steps.map((s, i) => {
          const Icon = s.icon
          return (
            <div key={i} className="guide-step">
              <div className="guide-step-icon"><Icon size={18} /><span>{i + 1}</span></div>
              <p className="guide-item-t" style={{ justifyContent: 'center' }}>{s.t}</p>
              <p className="guide-item-d">{s.d}</p>
            </div>
          )
        })}
      </div>
    </div>
  )
}
