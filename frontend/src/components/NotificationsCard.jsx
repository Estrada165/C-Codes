// StreamPanel v3 · Configuración → Notificaciones
// Explica qué avisos llegan, pide el permiso SOLO al pulsar «Activar» y permite probarlas.
import { useEffect, useState } from 'react'
import { Bell, BellOff, BellRing, CalendarClock, KeyRound, Smartphone, Send, ShieldCheck, Share, PlusSquare, Users, Store } from 'lucide-react'
import { getPushStatus, enablePush, disablePush, sendTestPush } from '../lib/push'
import { toast } from './Toaster'

const h2Style = { fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 6px', display: 'flex', alignItems: 'center', gap: 8 }

export default function NotificationsCard({ user }) {
  const isProvider = user?.role === 'proveedor'
  const isDist     = user?.role === 'distribuidor'
  const isAdmin    = user?.role === 'admin'
  const [status, setStatus] = useState('loading')
  const [busy,   setBusy]   = useState(false)

  const refresh = () => getPushStatus().then(setStatus).catch(() => setStatus('unsupported'))
  useEffect(() => { refresh() }, [])

  const benefits = [
    isProvider && { icon: CalendarClock, t: 'Tu acceso al panel por vencer', d: 'Te avisamos 7 días antes, 3 días antes, un día antes y el mismo día.' },
    isDist     && { icon: CalendarClock, t: 'Tu acceso por vencer',         d: '3 días antes, un día antes y el mismo día.' },
    isDist     && { icon: Smartphone,    t: 'Plataformas por vencer',       d: 'Cada plataforma que te asignaron, antes de que venza.' },
    isProvider && { icon: Users,         t: 'Distribuidores por vencer',    d: 'Cuando el acceso de uno de tus distribuidores vence en 3 días, mañana o hoy.' },
    isAdmin    && { icon: Store,         t: 'Proveedores por vencer',       d: 'Cuando el acceso de un proveedor vence en 7 o 3 días, mañana o hoy.' },
    { icon: KeyRound, t: 'Tu código llegó', d: 'Si cambias de app mientras esperas un código, te avisamos al instante.' },
  ].filter(Boolean)

  const activate = async () => {
    setBusy(true)
    try { await enablePush(); toast('Notificaciones activadas'); await sendTestPush().catch(() => {}) }
    catch (e) {
      const m = e.message
      toast(m === 'denied' ? 'Bloqueaste las notificaciones. Mira abajo cómo habilitarlas.'
        : m === 'dismissed' ? 'No se activaron. Puedes intentarlo cuando quieras.'
        : m === 'server-off' ? 'Las notificaciones aún no están disponibles en el servidor.'
        : m, 'error')
    }
    await refresh(); setBusy(false)
  }
  const deactivate = async () => { setBusy(true); await disablePush(); toast('Notificaciones desactivadas'); await refresh(); setBusy(false) }
  const test = async () => { setBusy(true); try { await sendTestPush(); toast('Prueba enviada: debería llegarte en unos segundos') } catch (e) { toast(e.message, 'error') } setBusy(false) }

  const on = status === 'on'
  return (
    <div className="card anim-fade-up-1 nt-card" data-tour="set-notif">
      <div className="nt-hero">
        <div className={`nt-bell${on ? ' on' : ''}`}>{on ? <BellRing size={22} /> : <Bell size={22} />}</div>
        <div style={{ minWidth: 0 }}>
          <h2 style={h2Style}>Notificaciones</h2>
          <p className="nt-sub">
            {on ? 'Activadas en este dispositivo. Te avisaremos solo lo importante.'
              : 'Recibe avisos suaves en tu celular o computadora, sin tener el panel abierto.'}
          </p>
        </div>
        <span className={`nt-state ${on ? 'on' : ''}`}>{status === 'loading' ? '…' : on ? 'Activadas' : 'Desactivadas'}</span>
      </div>

      <p className="label" style={{ margin: '18px 0 8px' }}>Qué te vamos a avisar</p>
      <div className="nt-list">
        {benefits.map(b => {
          const Icon = b.icon
          return (
            <div key={b.t} className="nt-row">
              <span className="nt-ic"><Icon size={15} /></span>
              <div style={{ minWidth: 0 }}><p className="nt-t">{b.t}</p><p className="nt-d">{b.d}</p></div>
            </div>
          )
        })}
      </div>
      <p className="nt-note"><ShieldCheck size={13} /> Nada de publicidad ni mensajes de madrugada: solo avisos entre 9 a. m. y 9 p. m.</p>

      {status === 'needs-install' && (
        <div className="nt-box">
          <p className="nt-t" style={{ marginBottom: 8 }}>En iPhone, primero instala el panel</p>
          <ol className="nt-steps">
            <li>Abre el panel en <b>Safari</b>.</li>
            <li>Toca <b>Compartir</b> <Share size={13} /> y luego <b>«Agregar a inicio»</b> <PlusSquare size={13} />.</li>
            <li>Abre el panel desde el ícono nuevo y vuelve aquí para activarlas.</li>
          </ol>
        </div>
      )}
      {status === 'denied' && (
        <div className="nt-box warn">
          <p className="nt-t" style={{ marginBottom: 6 }}>Las notificaciones están bloqueadas</p>
          <p className="nt-d">Toca el candado 🔒 junto a la dirección del panel (o los ajustes de la app) → <b>Notificaciones</b> → <b>Permitir</b>. Luego recarga esta página.</p>
        </div>
      )}
      {status === 'unsupported' && (
        <div className="nt-box"><p className="nt-d">Este navegador no admite notificaciones. Prueba con Chrome, Edge o Safari actualizados.</p></div>
      )}

      {(status === 'off' || status === 'on') && (
        <div className="nt-actions">
          {on ? (
            <>
              <button type="button" className="btn-ghost" onClick={test} disabled={busy}><Send size={15} /> Enviar prueba</button>
              <button type="button" className="btn-ghost" onClick={deactivate} disabled={busy}><BellOff size={15} /> Desactivar</button>
            </>
          ) : (
            <button type="button" className="btn-primary" onClick={activate} disabled={busy}>
              {busy ? <><span className="spinner" /> Activando…</> : <><Bell size={16} /> Activar notificaciones</>}
            </button>
          )}
        </div>
      )}
    </div>
  )
}
