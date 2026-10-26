// StreamPanel v2 · Logo
// Una tecla con relieve (cara degradada + profundidad abajo + brillo arriba) y,
// dentro, un "play" con una cerradura recortada: streaming + acceso.
// Usa var(--brand) y var(--brand-2), así que se tiñe solo con el color del proveedor.
import { useId } from 'react'

export default function StreamLogo({ size = 40, className = '', style }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '')
  const face = `slf${uid}`, gloss = `slg${uid}`, hole = `slh${uid}`

  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"
      className={className} style={{ display: 'block', flexShrink: 0, ...style }} aria-label="StreamPanel" role="img">
      <defs>
        <linearGradient id={face} x1="4" y1="2" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0" style={{ stopColor: 'color-mix(in srgb, var(--brand, #8b5cf6) 82%, #fff)' }} />
          <stop offset="0.55" style={{ stopColor: 'var(--brand, #8b5cf6)' }} />
          <stop offset="1" style={{ stopColor: 'color-mix(in srgb, var(--brand, #8b5cf6) 40%, var(--brand-2, #22d3ee))' }} />
        </linearGradient>
        <linearGradient id={gloss} x1="20" y1="1" x2="20" y2="20" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#fff" stopOpacity="0.42" />
          <stop offset="1" stopColor="#fff" stopOpacity="0" />
        </linearGradient>
        {/* Cerradura recortada del play */}
        <mask id={hole} maskUnits="userSpaceOnUse" x="0" y="0" width="40" height="40">
          <rect width="40" height="40" fill="#fff" />
          <circle cx="19.2" cy="17.2" r="2.35" fill="#000" />
          <path d="M18.15 18.4h2.1l.55 4.1h-3.2z" fill="#000" />
        </mask>
      </defs>

      {/* Profundidad (la "base" de la tecla) */}
      <rect x="0.5" y="2.5" width="39" height="37" rx="11" style={{ fill: 'color-mix(in srgb, var(--brand, #8b5cf6) 45%, #000)' }} />
      {/* Cara */}
      <rect x="0.5" y="0.5" width="39" height="36.5" rx="11" fill={`url(#${face})`} />
      {/* Brillo superior */}
      <rect x="2" y="1.6" width="36" height="17" rx="9.5" fill={`url(#${gloss})`} />
      {/* Filo de luz */}
      <rect x="1" y="1" width="38" height="35.5" rx="10.5" stroke="#fff" strokeOpacity="0.28" />

      {/* Play con cerradura */}
      <path d="M14.6 11.6c0-1.3 1.4-2.1 2.5-1.4l11 7.1c1 .65 1 2.15 0 2.8l-11 7.1c-1.1.7-2.5-.1-2.5-1.4z"
        fill="#fff" mask={`url(#${hole})`} style={{ filter: 'drop-shadow(0 1px 0 rgba(0,0,0,0.18))' }} />
    </svg>
  )
}
