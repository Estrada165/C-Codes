// StreamPanel v2 · Ayuda por sección
// - Aparece sola la PRIMERA vez que el usuario entra a una sección (por usuario, en este navegador).
// - Se cierra con ✕ o «Entendido» y se vuelve a abrir con el botón «?» del título.
// - Cada rol ve solo su propio texto. Trae sus propios estilos (no depende de index.css).
import { useEffect, useState } from 'react'
import { HelpCircle, X, Lightbulb } from 'lucide-react'

/* ══ Textos por sección y rol ═════════════════════════════
   staff = admin + proveedor · distribuidor · all = todos     */
const HELP = {
  emails: {
    staff: {
      title: 'Tus correos',
      points: [
        'Aquí agregas los correos donde llegan los códigos de las plataformas (Netflix, Disney+, Max…).',
        'Usa la <b>clave de aplicación</b> del correo, no tu contraseña normal. Al agregar uno, el panel te guía paso a paso.',
        'El punto de color indica si el correo conecta: <b class="ok">verde</b> bien, <b class="warn">amarillo</b> sin revisar, <b class="bad">rojo</b> falla. Tócalo para probar.',
        'Con <b>+ Plataforma</b> eliges qué plataformas salen de cada correo.',
      ],
    },
  },
  'invite-codes': {
    staff: {
      title: 'Códigos de acceso',
      points: [
        'Cada distribuidor entra con <b>su propio código</b>, sin correo ni contraseña.',
        'Crea un código, ponle nombre y WhatsApp, y envíale el <b>enlace listo</b> con el botón de copiar.',
        'Desde aquí puedes renovar, pausar o eliminar su acceso cuando quieras.',
      ],
    },
  },
  assignments: {
    staff: {
      title: 'Asignaciones',
      points: [
        'Aquí decides <b>qué correo y qué plataformas</b> ve cada distribuidor, y por cuántos días.',
        'Puedes limitar los tipos de código que puede pedir (inicio de sesión, hogar, viaje…).',
        'Al vencer, esa plataforma desaparece sola de su panel. Para extenderla, usa renovar.',
      ],
    },
  },
  codes: {
    staff: {
      title: 'Obtener código',
      points: [
        'Elige el correo, la plataforma y el tipo de código.',
        'El panel busca el correo más reciente de las últimas 48 horas. Si aún no llega, <b>espera solo hasta 1 minuto</b>.',
        'Si no hay un correo nuevo, te muestra el último guardado para que no lo pierdas.',
      ],
    },
    distribuidor: {
      title: 'Cómo obtener tu código',
      points: [
        'Primero pide el código en la app (Netflix, Disney+…). <b>Después</b> tócalo aquí.',
        'Elige tu correo, la plataforma y el tipo de código.',
        'Si aún no llega, el panel <b>espera solo hasta 1 minuto</b>. No hace falta volver a pulsar.',
        'Los códigos de inicio de sesión <b>se copian solos</b>; solo pégalos en la app.',
      ],
    },
  },
  'my-emails': {
    distribuidor: {
      title: 'Tus correos asignados',
      points: [
        'Aquí ves los correos y plataformas que te asignó tu proveedor, y <b>cuántos días te quedan</b>.',
        'Cuando una plataforma está por vencer, avísale a tu proveedor para renovarla.',
        'Para sacar un código, toca <b>Obtener código</b>.',
      ],
    },
  },
  settings: {
    proveedor: {
      title: 'Configuración',
      points: [
        'Pon el <b>nombre, logo y color</b> de tu panel: es lo que verán tus distribuidores.',
        'Cambia entre modo claro y oscuro, y actualiza tu contraseña.',
        'Si quieres repasar las ayudas, usa <b>Ver guías otra vez</b> al final de esta página.',
      ],
    },
    all: {
      title: 'Configuración',
      points: [
        'Elige modo claro u oscuro y tu color personal.',
        'Si quieres repasar las ayudas, usa <b>Ver guías otra vez</b> al final de esta página.',
      ],
    },
  },
}

function contentFor(section, role) {
  const s = HELP[section]
  if (!s) return null
  const staff = role === 'admin' || role === 'proveedor'
  return s[role] || (staff && s.staff) || s.all || null
}

/* ══ Estado (localStorage por usuario) ═══════════════════ */
const PREFIX = 'sp_help:'
const keyFor = (userId, section) => `${PREFIX}${userId || 'anon'}:${section}`
const seen    = (k) => { try { return localStorage.getItem(k) === '1' } catch { return true } }
const markSeen = (k) => { try { localStorage.setItem(k, '1') } catch { /* ignore */ } }

// Borra todas las ayudas y guías del usuario (las vuelve a mostrar)
export function resetAllGuides(userId) {
  try {
    const id = userId || 'anon'
    Object.keys(localStorage).forEach(k => {
      if (k.startsWith(`${PREFIX}${id}:`) || k.startsWith(`sp_tour:${id}:`) || k === `sp_guide_prov:${id}` || k === `sp_guide_dist:${id}`) localStorage.removeItem(k)
    })
  } catch { /* ignore */ }
}

export function useSectionHelp(section, user) {
  const content = section ? contentFor(section, user?.role) : null
  const k = keyFor(user?.id, section)
  const [open, setOpen] = useState(false)
  useEffect(() => { if (content) setOpen(!seen(k)) }, [k, !!content])   // primera visita → abierta
  const close  = () => { markSeen(k); setOpen(false) }
  const toggle = () => (open ? close() : setOpen(true))
  return { content, open, close, toggle }
}

/* ══ UI ═══════════════════════════════════════════════════ */
const CSS = `
.sph-btn {
  width: 30px; height: 30px; border-radius: 10px; flex-shrink: 0; cursor: pointer; display: inline-grid; place-items: center;
  color: var(--text-muted); background: var(--bg-key, transparent); border: 1px solid var(--border);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 2px 0 rgba(0,0,0,.35); transition: color .15s, border-color .15s;
}
[data-theme="light"] .sph-btn { background: #fff; box-shadow: inset 0 1px 0 #fff, 0 2px 0 rgba(15,15,40,.10); }
.sph-btn:hover, .sph-btn.on { color: var(--violet-light, #a78bfa); border-color: var(--brand-line, rgba(139,92,246,.4)); }
.sph-btn:active { transform: translateY(2px); box-shadow: none; }

.sph-card {
  position: relative; overflow: hidden; margin: 0 0 18px; padding: 14px 16px 14px 14px; border-radius: 16px;
  display: grid; grid-template-columns: auto 1fr; column-gap: 12px;
  background: radial-gradient(120% 160% at 0% 0%, var(--brand-soft, rgba(139,92,246,.13)), transparent 60%), var(--bg-surface, #0c0c11);
  border: 1px solid var(--brand-line, rgba(139,92,246,.3));
  animation: sphIn .28s ease both;
}
[data-theme="light"] .sph-card { background: radial-gradient(120% 160% at 0% 0%, var(--brand-soft, rgba(124,58,237,.08)), transparent 60%), #fff; box-shadow: 0 4px 14px rgba(15,15,40,.05); }
@keyframes sphIn { from { opacity: 0; transform: translateY(-4px) } to { opacity: 1; transform: none } }
.sph-icon {
  width: 32px; height: 32px; border-radius: 10px; display: grid; place-items: center; grid-row: span 2;
  color: var(--brand-ink, #fff); background: var(--brand-grad, linear-gradient(135deg,#8b5cf6,#22d3ee)); box-shadow: 0 2px 0 var(--brand-deep, #3e2a6f);
}
.sph-title { margin: 1px 34px 6px 0; font-size: .86rem; font-weight: 800; letter-spacing: -.01em; color: var(--text-primary); }
.sph-list { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }
.sph-list li { position: relative; padding-left: 14px; font-size: .78rem; line-height: 1.5; color: var(--text-secondary, var(--text-muted)); }
.sph-list li::before { content: ''; position: absolute; left: 2px; top: .62em; width: 5px; height: 5px; border-radius: 99px; background: var(--brand, #8b5cf6); }
.sph-list b { color: var(--text-primary); font-weight: 700; }
.sph-list b.ok   { color: var(--color-success, #22c55e); }
.sph-list b.warn { color: var(--color-warn, #f59e0b); }
.sph-list b.bad  { color: var(--color-danger, #ef4444); }
.sph-x { position: absolute; top: 9px; right: 9px; padding: 5px; display: flex; border-radius: 8px; cursor: pointer; background: none; border: 1px solid transparent; color: var(--text-muted); }
.sph-x:hover { color: var(--text-primary); border-color: var(--border); }
.sph-foot { grid-column: 2; display: flex; justify-content: flex-end; margin-top: 10px; }
.sph-ok {
  padding: 6px 12px; border-radius: 9px; cursor: pointer; font: inherit; font-size: .74rem; font-weight: 700;
  color: var(--brand-ink, #fff); background: var(--brand-grad, linear-gradient(135deg,#8b5cf6,#22d3ee));
  border: 1px solid color-mix(in srgb, var(--brand, #8b5cf6) 60%, #000); box-shadow: inset 0 1px 0 rgba(255,255,255,.3), 0 2px 0 var(--brand-deep, #3e2a6f);
}
.sph-ok:active { transform: translateY(2px); box-shadow: none; }
@media (max-width: 520px) {
  .sph-card { grid-template-columns: 1fr; padding: 14px; }
  .sph-icon { display: none; }
  .sph-foot { grid-column: 1; }
}
`
let injected = false
function useStyles() {
  useEffect(() => {
    if (injected || typeof document === 'undefined') return
    const el = document.createElement('style'); el.dataset.sph = '1'; el.textContent = CSS
    document.head.appendChild(el); injected = true
  }, [])
}

export function HelpButton({ open, onClick }) {
  useStyles()
  return (
    <button type="button" className={`sph-btn${open ? ' on' : ''}`} onClick={onClick}
      aria-label={open ? 'Ocultar ayuda' : 'Ver ayuda de esta sección'} title={open ? 'Ocultar ayuda' : 'Ayuda'}>
      <HelpCircle size={16} />
    </button>
  )
}

export function HelpCard({ content, onClose }) {
  useStyles()
  if (!content) return null
  return (
    <div className="sph-card" role="note">
      <div className="sph-icon"><Lightbulb size={16} /></div>
      <p className="sph-title">{content.title}</p>
      <ul className="sph-list">
        {content.points.map((p, i) => <li key={i} dangerouslySetInnerHTML={{ __html: p }} />)}
      </ul>
      <div className="sph-foot"><button type="button" className="sph-ok" onClick={onClose}>Entendido</button></div>
      <button type="button" className="sph-x" onClick={onClose} aria-label="Cerrar ayuda"><X size={14} /></button>
    </div>
  )
}
