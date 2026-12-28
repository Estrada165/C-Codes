// StreamPanel v3 · Instalar la app (PWA)
// - El botón abre un modal que explica qué ganas con la app y, abajo, «Instalar».
//   Android / Chrome / Edge: usa el aviso nativo del navegador.
//   iPhone (Safari): muestra los 3 pasos para agregarla a la pantalla de inicio.
// - Cualquier parte del panel puede abrir este modal con openInstallModal().
import { useEffect, useState } from 'react'
import { Download, Share, PlusSquare, Smartphone, Zap, Maximize, Bell, Check } from 'lucide-react'
import { Modal } from './ui'
import { isIOS, isStandalone } from '../lib/push'

const OPEN_EVENT = 'sp:open-install'
export const openInstallModal = () => window.dispatchEvent(new CustomEvent(OPEN_EVENT))
export const canInstall = () => !isStandalone() && (!!window.__spInstall || isIOS())

const PERKS = [
  { icon: Zap,      t: 'Entra al instante',       d: 'Un ícono en tu pantalla de inicio, sin buscar el enlace.' },
  { icon: Maximize, t: 'Pantalla completa',       d: 'Se ve y se usa como una app, sin barras del navegador.' },
  { icon: Bell,     t: 'Notificaciones',          d: 'Avisos de vencimientos y de «tu código llegó». Las activas en Configuración.' },
]

export function InstallModal({ onClose }) {
  const [step, setStep] = useState(isIOS() ? 'ios' : 'info')
  const [done, setDone] = useState(false)

  const install = async () => {
    const ev = window.__spInstall
    if (!ev) return setStep('ios')
    ev.prompt()
    const { outcome } = await ev.userChoice.catch(() => ({}))
    window.__spInstall = null
    if (outcome === 'accepted') setDone(true)
  }

  return (
    <Modal title={done ? '¡App instalada!' : 'Instala StreamPanel'} subtitle={done ? 'Ya la tienes en tu dispositivo' : 'Gratis · toma 10 segundos'}
      icon={done ? Check : Smartphone} iconTone={done ? 'success' : 'brand'} width={420} onClose={onClose}
      footer={done
        ? <button className="btn-primary" onClick={onClose}>Listo</button>
        : step === 'ios'
          ? <button className="btn-primary" onClick={onClose}>Entendido</button>
          : <><button className="btn-ghost" onClick={onClose}>Ahora no</button><button className="btn-primary" onClick={install}><Download size={15} /> Instalar ahora</button></>}>
      {done ? (
        <p style={{ margin: 0, fontSize: '0.84rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
          Ábrela desde el ícono de tu pantalla de inicio. Te recomendamos activar las <b>notificaciones</b> en Configuración para recibir avisos de vencimiento.
        </p>
      ) : (
        <>
          <div className="ia-perks">
            {PERKS.map(p => {
              const Icon = p.icon
              return (
                <div key={p.t} className="ia-perk">
                  <span className="ia-ic"><Icon size={16} /></span>
                  <div><p className="ia-t">{p.t}</p><p className="ia-d">{p.d}</p></div>
                </div>
              )
            })}
          </div>
          {step === 'ios' && (
            <ol className="guide-steps" style={{ padding: 0 }}>
              <li><span className="guide-n">1</span><div><p className="guide-t">Abre el panel en Safari</p><p className="guide-d">En Chrome para iPhone no aparece la opción.</p></div></li>
              <li><span className="guide-n">2</span><div><p className="guide-t" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Toca Compartir <Share size={14} /></p><p className="guide-d">El cuadrado con la flecha hacia arriba, abajo en la pantalla.</p></div></li>
              <li><span className="guide-n">3</span><div><p className="guide-t" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>«Agregar a inicio» <PlusSquare size={14} /></p><p className="guide-d">Confirma con «Agregar». Te queda el ícono como una app más.</p></div></li>
            </ol>
          )}
        </>
      )}
    </Modal>
  )
}

// Botón del menú lateral: solo abre el modal (el modal vive una sola vez en el Layout)
export default function InstallApp({ compact = false }) {
  const [available, setAvailable] = useState(canInstall())

  useEffect(() => {
    const sync = () => setAvailable(canInstall())
    window.addEventListener('sp:installable', sync)
    window.addEventListener('appinstalled', sync)
    window.addEventListener('sp:install-closed', sync)
    return () => {
      window.removeEventListener('sp:installable', sync)
      window.removeEventListener('appinstalled', sync)
      window.removeEventListener('sp:install-closed', sync)
    }
  }, [])

  if (!available) return null
  return (
    <button onClick={openInstallModal} className="install-btn" title="Instalar StreamPanel en este dispositivo"
      style={compact ? { justifyContent: 'center', padding: '9px 0' } : undefined}>
      <Download size={14} strokeWidth={2} />
      {!compact && <span>Instalar app</span>}
    </button>
  )
}

// Se monta una vez en el Layout
export function InstallHost() {
  const [open, setOpen] = useState(false)
  useEffect(() => {
    const onOpen = () => setOpen(true)
    window.addEventListener(OPEN_EVENT, onOpen)
    return () => window.removeEventListener(OPEN_EVENT, onOpen)
  }, [])
  if (!open) return null
  return <InstallModal onClose={() => { setOpen(false); window.dispatchEvent(new CustomEvent('sp:install-closed')) }} />
}
