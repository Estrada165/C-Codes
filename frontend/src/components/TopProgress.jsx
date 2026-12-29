// StreamPanel · Barra de carga superior + aviso de conexión lenta
// - La barra solo aparece si un pedido tarda más de 250 ms (lo rápido no parpadea).
// - Si algo tarda más de 5 s, sale un aviso discreto abajo: «Conexión lenta, seguimos cargando…».
import { useEffect, useRef, useState } from 'react'
import { WifiOff } from 'lucide-react'
import { useNetActivity } from '../lib/netActivity'

export default function TopProgress() {
  const { busy, slow } = useNetActivity()
  const [phase, setPhase] = useState('idle')   // idle | run | done
  const delay = useRef(null)

  useEffect(() => {
    clearTimeout(delay.current)
    if (busy) {
      if (phase === 'idle' || phase === 'done') delay.current = setTimeout(() => setPhase('run'), 250)
    } else if (phase === 'run') {
      delay.current = setTimeout(() => {
        setPhase('done')
        delay.current = setTimeout(() => setPhase('idle'), 420)
      }, 0)
    }
    return () => clearTimeout(delay.current)
  }, [busy]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <div className={`top-progress tp-${phase}`} aria-hidden="true"><span /></div>
      {slow && (
        <div className="slow-net" role="status">
          <WifiOff size={14} /> Conexión lenta, seguimos cargando…
        </div>
      )}
    </>
  )
}
