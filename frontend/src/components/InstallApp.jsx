// StreamPanel v2 · Botón "Instalar app" (PWA)
// Android / Chrome / Edge: usa el aviso nativo del navegador.
// iPhone (Safari): muestra cómo agregarla a la pantalla de inicio.
import { useEffect, useState } from 'react'
import { Download, Share, PlusSquare, Smartphone } from 'lucide-react'
import { Modal } from './ui'

const isStandalone = () => window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.MSStream

export default function InstallApp({ compact = false }) {
  const [canPrompt, setCanPrompt] = useState(!!window.__spInstall)
  const [installed, setInstalled] = useState(isStandalone())
  const [iosHelp,   setIosHelp]   = useState(false)

  useEffect(() => {
    const onReady = () => setCanPrompt(true)
    const onDone  = () => { setInstalled(true); setCanPrompt(false) }
    window.addEventListener('sp:installable', onReady)
    window.addEventListener('appinstalled', onDone)
    return () => { window.removeEventListener('sp:installable', onReady); window.removeEventListener('appinstalled', onDone) }
  }, [])

  if (installed || (!canPrompt && !isIOS())) return null

  const install = async () => {
    if (isIOS()) return setIosHelp(true)
    const ev = window.__spInstall
    if (!ev) return
    ev.prompt()
    const { outcome } = await ev.userChoice.catch(() => ({}))
    if (outcome === 'accepted') setInstalled(true)
    window.__spInstall = null; setCanPrompt(false)
  }

  return (
    <>
      <button onClick={install} className="install-btn" title="Instalar StreamPanel en este dispositivo"
        style={compact ? { justifyContent: 'center', padding: '9px 0' } : undefined}>
        <Download size={14} strokeWidth={2} />
        {!compact && <span>Instalar app</span>}
      </button>

      {iosHelp && (
        <Modal title="Instalar en iPhone" subtitle="Toma 10 segundos" icon={Smartphone} width={400} onClose={() => setIosHelp(false)}
          footer={<button className="btn-primary" onClick={() => setIosHelp(false)}>Entendido</button>}>
          <ol className="guide-steps" style={{ padding: 0 }}>
            <li><span className="guide-n">1</span><div><p className="guide-t">Abre el panel en Safari</p><p className="guide-d">En Chrome para iPhone no aparece la opción.</p></div></li>
            <li><span className="guide-n">2</span><div><p className="guide-t" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>Toca Compartir <Share size={14} /></p><p className="guide-d">Es el cuadrado con la flecha hacia arriba, abajo en la pantalla.</p></div></li>
            <li><span className="guide-n">3</span><div><p className="guide-t" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>«Agregar a inicio» <PlusSquare size={14} /></p><p className="guide-d">Confirma con «Agregar». Te queda el ícono como una app más.</p></div></li>
          </ol>
        </Modal>
      )}
    </>
  )
}
