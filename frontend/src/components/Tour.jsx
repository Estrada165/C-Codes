// StreamPanel · Guías paso a paso (se sombrea la pantalla y se ilumina una parte)
// - Cada paso apunta a un elemento con data-tour="…" (si no está visible, sale al centro).
// - Sale sola la primera vez que el usuario entra a la sección (por usuario, en este navegador).
// - Se cierra con ✕, Esc o «Saltar», y se vuelve a abrir con el botón de guía.
// Trae sus propios estilos (no depende de index.css).
import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { useLocation } from 'react-router-dom'
import { X, Compass } from 'lucide-react'
import { TOURS, ROUTE_TOURS } from '../lib/tours'
import { useAuth } from '../context/useAuth'

/* ══ Estado global mínimo ═════════════════════════════════ */
let state = { id: null, step: 0, userId: null }
const subs = new Set()
const set = (patch) => { state = { ...state, ...patch }; subs.forEach(f => f()) }
const useTourState = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f) }, () => state)

const KEY = (userId, id) => `sp_tour:${userId || 'anon'}:${id}`
const wasSeen = (userId, id) => { try { return localStorage.getItem(KEY(userId, id)) === '1' } catch { return true } }
const markSeen = (userId, id) => { try { localStorage.setItem(KEY(userId, id), '1') } catch { /* ignore */ } }

export const isTourOpen = () => !!state.id
export function startTour(id, userId) { if (TOURS[id]) set({ id, step: 0, userId: userId ?? state.userId }) }
function finish() { if (state.id) markSeen(state.userId, state.id); set({ id: null, step: 0 }) }
function next() { const steps = TOURS[state.id]; if (!steps) return; state.step + 1 >= steps.length ? finish() : set({ step: state.step + 1 }) }
function prev() { set({ step: Math.max(0, state.step - 1) }) }

// Abre la guía la primera vez (espera a que la página esté lista y no haya un modal encima)
export function useAutoTour(id, user, { ready = true, delay = 700 } = {}) {
  useEffect(() => {
    if (!user?.id || !ready || !TOURS[id] || wasSeen(user.id, id)) return
    // Si hay algo abierto encima (un aviso, un modal), espera a que se cierre
    let tries = 0, iv = null
    const t = setTimeout(() => {
      iv = setInterval(() => {
        if (state.id || ++tries > 40) return clearInterval(iv)
        if (document.querySelector('[role="dialog"], .modal-overlay')) return
        clearInterval(iv); startTour(id, user.id)
      }, 400)
    }, delay)
    return () => { clearTimeout(t); clearInterval(iv) }
  }, [id, user?.id, ready])
}

export function TourButton({ id, user, label = 'Ver guía' }) {
  useStyles()
  return (
    <button type="button" className="tour-btn" onClick={() => startTour(id, user?.id)} aria-label={label} title={label}>
      <Compass size={16} />
    </button>
  )
}

/* ══ Guía de cada pantalla ═══════════════════════════════ */
export function routeTourId(pathname, role) {
  const path = pathname.replace(/\/+$/, '') || '/'
  return ROUTE_TOURS[`${role}:${path}`] || ROUTE_TOURS[path] || null
}

// Se monta una vez (Layout): abre la guía de la pantalla la primera vez que el usuario entra
export function RouteTours() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const id = routeTourId(pathname, user?.role)
  useEffect(() => { if (user?.id) set({ userId: user.id }) }, [user?.id])
  useAutoTour(id, user, { ready: !!id, delay: 1100 })
  return null
}

// Botón de guía de la pantalla actual (en la cabecera)
export function RouteTourButton() {
  const { user } = useAuth()
  const { pathname } = useLocation()
  const id = routeTourId(pathname, user?.role)
  useStyles()
  if (!id) return null
  return (
    <button type="button" className="tour-btn" onClick={() => startTour(id, user?.id)} aria-label="Ver guía de esta pantalla" title="Ver guía de esta pantalla" data-tour="tour-btn">
      <Compass size={16} />
    </button>
  )
}

/* ══ Host (uno solo, en el Layout) ════════════════════════ */
const PAD = 8, GAP = 14, M = 16

function findVisible(selector) {
  if (!selector) return null
  for (const sel of [].concat(selector)) {
    for (const el of document.querySelectorAll(sel)) {
      const r = el.getBoundingClientRect()
      // Visible y dentro de la pantalla a lo ancho (un menú lateral cerrado en móvil queda fuera)
      if (r.width > 0 && r.height > 0 && r.right > 4 && r.left < window.innerWidth - 4 && getComputedStyle(el).visibility !== 'hidden') return el
    }
  }
  return null
}

export function TourHost() {
  useStyles()
  const { id, step } = useTourState()
  const steps = id ? TOURS[id] : null
  const cur = steps?.[step]
  const { pathname } = useLocation()
  const route = useRef(pathname)
  const cardRef = useRef(null)
  const [rect, setRect] = useState(null)
  const [cardH, setCardH] = useState(200)
  const [, force] = useState(0)

  // Cambiar de página cierra la guía (sin marcarla como vista)
  useEffect(() => { if (route.current !== pathname && state.id) set({ id: null, step: 0 }); route.current = pathname }, [pathname])
  useLayoutEffect(() => { if (cardRef.current) setCardH(cardRef.current.offsetHeight) })

  useLayoutEffect(() => {
    if (!cur) return
    let el = null, alive = true, tries = 0, iv = null
    const measure = () => { if (el && alive) setRect(el.getBoundingClientRect()) }
    const onResize = () => { measure(); force(n => n + 1) }
    const hook = (e) => {
      el = e
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      measure(); setTimeout(measure, 380)
    }
    setRect(null)
    const first = findVisible(cur.target)
    if (first) hook(first)
    else if (cur.target) {
      // La sección puede estar cargando: se espera un momento
      iv = setInterval(() => { const e = findVisible(cur.target); if (e || ++tries > 25) { clearInterval(iv); if (e) hook(e) } }, 150)
    }
    window.addEventListener('resize', onResize)
    window.addEventListener('scroll', measure, true)
    return () => { alive = false; clearInterval(iv); window.removeEventListener('resize', onResize); window.removeEventListener('scroll', measure, true) }
  }, [id, step])

  useEffect(() => {
    if (!id) return
    const onKey = (e) => { if (e.key === 'Escape') finish(); if (e.key === 'ArrowRight') next(); if (e.key === 'ArrowLeft') prev() }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [id])

  if (!cur) return null

  const vw = window.innerWidth, vh = window.innerHeight
  const w = Math.min(340, vw - M * 2)
  const clamp = (v, a, b) => Math.min(Math.max(v, a), Math.max(a, b))
  // Si el elemento es más alto que la pantalla, se recorta a lo visible
  const view = rect ? (() => {
    const top = Math.max(rect.top, PAD + 4), bottom = Math.min(rect.bottom, vh - PAD - 4)
    return bottom > top ? { left: rect.left, top, width: rect.width, height: bottom - top, right: rect.right, bottom } : rect
  })() : null
  let pos
  if (view) {
    const rect = view
    const hx = rect.left - PAD, hy = rect.top - PAD, hw = rect.width + PAD * 2, hh = rect.height + PAD * 2
    const cx = clamp(hx + hw / 2 - w / 2, M, vw - w - M), cy = clamp(hy + hh / 2 - cardH / 2, M, vh - cardH - M)
    if (hy + hh + GAP + cardH <= vh - M)      pos = { left: cx, top: hy + hh + GAP }
    else if (hy - GAP - cardH >= M)           pos = { left: cx, top: hy - GAP - cardH }
    else if (hx + hw + GAP + w <= vw - M)     pos = { left: hx + hw + GAP, top: cy }
    else if (hx - GAP - w >= M)               pos = { left: hx - GAP - w, top: cy }
    else                                      pos = { left: cx, top: vh - cardH - M }
  } else pos = { left: (vw - w) / 2, top: Math.max(M, (vh - cardH) / 2) }

  const last = step === steps.length - 1
  return createPortal(
    <div className="tour-layer" role="dialog" aria-modal="true" aria-labelledby="tour-title">
      {rect
        ? <div className="tour-hole" style={{ left: view.left - PAD, top: view.top - PAD, width: view.width + PAD * 2, height: view.height + PAD * 2 }} />
        : <div className="tour-veil" />}
      <div key={`${id}-${step}`} ref={cardRef} className="tour-card" style={{ ...pos, width: w }}>
        <button className="tour-x" onClick={finish} aria-label="Cerrar guía"><X size={15} /></button>
        <p className="tour-step">PASO {step + 1} DE {steps.length}</p>
        <h2 id="tour-title" className="tour-title">{cur.title}</h2>
        <p className="tour-text" dangerouslySetInnerHTML={{ __html: cur.text }} />
        <div className="tour-foot">
          <div className="tour-dots" aria-hidden="true">{steps.map((_, i) => <span key={i} className={i === step ? 'on' : ''} />)}</div>
          {step === 0
            ? <button className="btn-ghost btn-sm" onClick={finish}>Saltar</button>
            : <button className="btn-ghost btn-sm" onClick={prev}>Atrás</button>}
          <button className="btn-primary btn-sm" onClick={next}>{last ? '¡Listo!' : 'Siguiente'}</button>
        </div>
      </div>
    </div>,
    document.body
  )
}

/* ══ Estilos ══════════════════════════════════════════════ */
const CSS = `
.tour-layer { position: fixed; inset: 0; z-index: 9000; }
.tour-hole {
  position: absolute; border-radius: 16px; pointer-events: none;
  box-shadow: 0 0 0 2px var(--brand, #8b5cf6), 0 0 26px 4px var(--brand-glow, rgba(139,92,246,.45)), 0 0 0 9999px rgba(4,3,10,.74);
  transition: left .32s cubic-bezier(.2,.8,.2,1), top .32s cubic-bezier(.2,.8,.2,1), width .32s cubic-bezier(.2,.8,.2,1), height .32s cubic-bezier(.2,.8,.2,1);
}
[data-theme="light"] .tour-hole { box-shadow: 0 0 0 2px var(--brand, #7c3aed), 0 0 0 9999px rgba(18,14,34,.55); }
.tour-veil { position: absolute; inset: 0; background: rgba(4,3,10,.74); }
[data-theme="light"] .tour-veil { background: rgba(18,14,34,.55); }
.tour-card {
  position: absolute; padding: 18px 18px 16px; border-radius: 18px; max-height: calc(100dvh - 32px); overflow-y: auto;
  background: #15131d; border: 1px solid var(--brand-line, rgba(139,92,246,.4));
  box-shadow: 0 22px 60px rgba(0,0,0,.6), 0 0 40px var(--brand-glow, rgba(139,92,246,.2));
  animation: tourIn .22s ease both;
}
[data-theme="light"] .tour-card { background: #fff; box-shadow: 0 22px 60px rgba(15,15,40,.25); }
@keyframes tourIn { from { opacity: 0; transform: translateY(8px) } to { opacity: 1; transform: none } }
.tour-x { position: absolute; top: 10px; right: 10px; padding: 6px; display: flex; border-radius: 9px; cursor: pointer; background: none; border: 1px solid transparent; color: var(--text-muted); }
.tour-x:hover { color: var(--text-primary); border-color: var(--border); }
.tour-step { margin: 0 0 4px; font-family: 'JetBrains Mono Variable', 'JetBrains Mono', monospace; font-size: .62rem; font-weight: 700; letter-spacing: .1em; color: var(--violet-light, var(--brand)); }
.tour-title { margin: 0 28px 6px 0; font-size: 1rem; font-weight: 800; letter-spacing: -.01em; color: var(--text-primary); }
.tour-text { margin: 0; font-size: .82rem; line-height: 1.55; color: var(--text-secondary, var(--text-muted)); }
.tour-text b { color: var(--text-primary); }
.tour-foot { display: flex; align-items: center; gap: 8px; margin-top: 16px; }
.tour-dots { display: flex; gap: 4px; margin-right: auto; }
.tour-dots span { width: 6px; height: 6px; border-radius: 99px; background: var(--border); transition: width .2s; }
.tour-dots span.on { width: 16px; background: var(--brand, #8b5cf6); }
.tour-btn {
  width: 30px; height: 30px; border-radius: 10px; flex-shrink: 0; cursor: pointer; display: inline-grid; place-items: center;
  color: var(--text-muted); background: var(--bg-key, transparent); border: 1px solid var(--border);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.05), 0 2px 0 rgba(0,0,0,.35); transition: color .15s, border-color .15s;
}
[data-theme="light"] .tour-btn { background: #fff; box-shadow: inset 0 1px 0 #fff, 0 2px 0 rgba(15,15,40,.10); }
.tour-btn:hover { color: var(--violet-light, #a78bfa); border-color: var(--brand-line, rgba(139,92,246,.4)); }
.tour-btn:active { transform: translateY(2px); box-shadow: none; }
@media (prefers-reduced-motion: reduce) { .tour-hole, .tour-card { transition: none; animation: none; } }
`
let injected = false
function useStyles() {
  useEffect(() => {
    if (injected || typeof document === 'undefined') return
    const el = document.createElement('style'); el.dataset.tour = '1'; el.textContent = CSS
    document.head.appendChild(el); injected = true
  }, [])
}
