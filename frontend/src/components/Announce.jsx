// StreamPanel v3 · Avisos suaves del panel
// - WhatsNew: recorrido corto de novedades + instalar app y notificaciones. Sale UNA sola vez por usuario y dispositivo.
// - ExpiryBanner: franja cuando el acceso está por vencer. Se puede ocultar por el día.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, X, Download, Bell, CalendarClock, HelpCircle, KeyRound, Settings2, Zap, ArrowRight, ArrowLeft } from 'lucide-react'
import { Modal } from './ui'
import { canInstall, openInstallModal } from './InstallApp'
import { isTourOpen } from './Tour'
import { getPushStatus } from '../lib/push'
import { daysLeft, fDate } from '../lib/dates'
import { waUrl, WhatsAppIcon } from './ui'

const store = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return '1' } },
  set: (k, v = '1') => { try { localStorage.setItem(k, v) } catch { /* ignore */ } },
}

const SUPPORT_WA = import.meta.env.VITE_SUPPORT_WHATSAPP || ''

export function ExpiryBanner({ user, expiresAt }) {
  const d = daysLeft(expiresAt)
  const isProv = user?.role === 'proveedor'
  const limit = isProv ? 7 : 3
  const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Lima' })
  const key = `sp_expiry_hide:${user?.id}:${today}`
  const [hidden, setHidden] = useState(() => !!store.get(key))
  if (!expiresAt || d === null || d > limit || hidden) return null

  const expired = d < 0
  const when = expired ? `venció el ${fDate(expiresAt)}` : d === 0 ? 'vence hoy' : d === 1 ? 'vence mañana' : `vence en ${d} días`
  const who = isProv ? 'Renuévalo para que tus distribuidores sigan sin interrupciones.' : 'Escríbele a tu proveedor para renovarlo.'
  return (
    <div className={`xb${expired || d <= 1 ? ' hot' : ''}`} role="status">
      <CalendarClock size={16} />
      <p><b>Tu acceso {when}.</b> {who}</p>
      {isProv && SUPPORT_WA && (
        <a className="xb-wa" href={waUrl(SUPPORT_WA, `Hola, quiero renovar mi acceso a StreamPanel (${user?.name || ''}).`)} target="_blank" rel="noreferrer">
          <WhatsAppIcon size={13} /> Renovar
        </a>
      )}
      <button className="xb-x" onClick={() => { store.set(key); setHidden(true) }} aria-label="Ocultar por hoy" title="Ocultar por hoy"><X size={14} /></button>
    </div>
  )
}


/* ══ Novedades (sale una sola vez por usuario y dispositivo) ══════════
   Pequeño recorrido de lo nuevo; al final ofrece instalar la app y activar notificaciones. */
export function WhatsNew({ user }) {
  const navigate = useNavigate()
  const key = `sp_whatsnew_v3:${user?.id}`
  const [show, setShow] = useState(false)
  const [i, setI] = useState(0)
  const [push, setPush] = useState('off')
  const [inst, setInst] = useState(false)
  const dist = user?.role === 'distribuidor'

  useEffect(() => {
    if (!user?.id || store.get(key)) return
    let alive = true, t
    const attempt = async () => {
      if (!alive) return
      if (isTourOpen() || document.querySelector('.modal-backdrop, .modal')) { t = setTimeout(attempt, 2000); return }   // nunca encima de otra guía o ventana
      const st = await getPushStatus().catch(() => 'unsupported')
      if (!alive) return
      setPush(st); setInst(canInstall()); setShow(true); store.set(key)
    }
    t = setTimeout(attempt, 2500)
    return () => { alive = false; clearTimeout(t) }
  }, [user?.id])

  if (!show) return null
  const slides = [
    { icon: Sparkles,   t: '¡Hay novedades en tu panel!', d: 'Lo hicimos más rápido y más cómodo, sobre todo en el celular. Te lo mostramos en 30 segundos.' },
    { icon: KeyRound,   t: 'Códigos más rápidos', d: dist
        ? 'Después de pulsar «Obtener código», el panel revisa solo cada 5 segundos y te avisa al llegar. Si otra persona pide el mismo código a la vez, te mostramos los 3 últimos para que pruebes.'
        : 'El panel revisa cada 5 segundos y avisa si dos personas piden un código de la misma cuenta a la vez. Las secciones ahora abren al instante.' },
    { icon: HelpCircle, t: 'Ayuda en cada pantalla', d: 'Toca el «?» junto al título para ver la ayuda, repetir el recorrido guiado' + (dist ? '.' : ' o saber qué significa cada ícono.') },
    { icon: Settings2,  t: 'Configuración renovada', d: 'Ahora va por pestañas y puedes elegir qué tan oscuro quieres el modo oscuro: suave, normal o negro total.' },
    { icon: Zap,        t: 'App y notificaciones', d: 'Instala el panel como una app en tu celular y activa las notificaciones: te avisamos antes de que venza tu acceso' + (dist ? ' o tus plataformas' : '') + ' y cuando llega tu código.', last: true },
  ]
  const s = slides[i]
  const Icon = s.icon
  const close = () => setShow(false)
  const goNotif = () => { close(); navigate('/app/settings#notificaciones') }

  return (
    <Modal title="Novedades" subtitle={`${i + 1} de ${slides.length}`} icon={Sparkles} width={430} onClose={close}
      footer={<>
        {i > 0 ? <button className="btn-ghost" onClick={() => setI(i - 1)}><ArrowLeft size={15} /> Atrás</button>
               : <button className="btn-ghost" onClick={close}>Ahora no</button>}
        {!s.last ? <button className="btn-primary" onClick={() => setI(i + 1)}>Siguiente <ArrowRight size={15} /></button>
          : inst ? <button className="btn-primary" onClick={() => { close(); openInstallModal() }}><Download size={15} /> Instalar app</button>
          : push === 'off' ? <button className="btn-primary" onClick={goNotif}><Bell size={15} /> Activar notificaciones</button>
          : <button className="btn-primary" onClick={close}>¡Listo!</button>}
      </>}>
      <div className="wn-slide" key={i}>
        <div className="wn-ic"><Icon size={26} /></div>
        <p className="wn-t">{s.t}</p>
        <p className="wn-d">{s.d}</p>
        {s.last && inst && push === 'off' && (
          <button type="button" className="wn-link" onClick={goNotif}><Bell size={13} /> O activa las notificaciones primero</button>
        )}
      </div>
      <div className="wn-dots">{slides.map((_, k) => <button key={k} type="button" aria-label={`Paso ${k + 1}`} className={k === i ? 'on' : ''} onClick={() => setI(k)} />)}</div>
    </Modal>
  )
}
