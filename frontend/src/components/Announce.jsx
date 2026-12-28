// StreamPanel v3 · Avisos suaves del panel
// - AnnounceCard: novedad «instala la app + notificaciones». Sale UNA sola vez por usuario y dispositivo.
// - ExpiryBanner: franja cuando el acceso está por vencer. Se puede ocultar por el día.
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Sparkles, X, Download, Bell, CalendarClock } from 'lucide-react'
import { canInstall, openInstallModal } from './InstallApp'
import { isTourOpen } from './Tour'
import { getPushStatus } from '../lib/push'
import { daysLeft, fDate } from '../lib/dates'
import { waUrl, WhatsAppIcon } from './ui'

const store = {
  get: (k) => { try { return localStorage.getItem(k) } catch { return '1' } },
  set: (k, v = '1') => { try { localStorage.setItem(k, v) } catch { /* ignore */ } },
}

export function AnnounceCard({ user }) {
  const navigate = useNavigate()
  const key = `sp_announce_v3:${user?.id}`
  const [show, setShow] = useState(false)
  const [push, setPush] = useState('off')
  const [inst, setInst] = useState(false)

  useEffect(() => {
    if (!user?.id || store.get(key)) return
    let alive = true, t
    const attempt = async () => {
      if (!alive) return
      if (isTourOpen()) { t = setTimeout(attempt, 2000); return }   // nunca encima de una guía
      const st = await getPushStatus().catch(() => 'unsupported')
      if (!alive || isTourOpen()) { t = setTimeout(attempt, 2000); return }
      const installable = canInstall()
      if (!installable && (st === 'on' || st === 'unsupported' || st === 'denied')) { store.set(key); return }   // nada que ofrecer
      setPush(st); setInst(installable); setShow(true); store.set(key)   // se muestra una sola vez
    }
    t = setTimeout(attempt, 3500)
    return () => { alive = false; clearTimeout(t) }
  }, [user?.id])

  if (!show) return null
  const close = () => setShow(false)
  return (
    <div className="an-card" role="dialog" aria-label="Novedad">
      <button className="an-x" onClick={close} aria-label="Cerrar"><X size={14} /></button>
      <div className="an-ic"><Sparkles size={17} /></div>
      <div style={{ minWidth: 0 }}>
        <p className="an-t">Novedad en tu panel</p>
        <p className="an-d">
          {inst ? 'Ahora puedes instalar StreamPanel como app y activar notificaciones para enterarte de tus vencimientos.'
                : 'Ahora puedes activar notificaciones para enterarte de tus vencimientos y de cuando llega tu código.'}
        </p>
        <div className="an-actions">
          {inst && <button className="btn-primary btn-sm" onClick={() => { close(); openInstallModal() }}><Download size={13} /> Instalar app</button>}
          {push === 'off' && <button className={inst ? 'btn-ghost btn-sm' : 'btn-primary btn-sm'} onClick={() => { close(); navigate('/app/settings#notificaciones') }}><Bell size={13} /> Notificaciones</button>}
          {!inst && push !== 'off' && <button className="btn-ghost btn-sm" onClick={close}>Entendido</button>}
        </div>
      </div>
    </div>
  )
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
