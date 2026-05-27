export default function StreamLogo({ size = 40, className = '' }) {
  const id = 'sl'
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none"
      xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id={`${id}bg`} x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#18181b" />
          <stop offset="100%" stopColor="#1c1c20" />
        </linearGradient>
        <linearGradient id={`${id}v`} x1="4" y1="4" x2="36" y2="36" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#c084fc" />
          <stop offset="100%" stopColor="#7c3aed" />
        </linearGradient>
        <linearGradient id={`${id}w`} x1="8" y1="22" x2="32" y2="22" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.3" />
          <stop offset="50%" stopColor="#f4f4f5" />
          <stop offset="100%" stopColor="#a855f7" stopOpacity="0.3" />
        </linearGradient>
      </defs>

      {/* Fondo */}
      <rect width="40" height="40" rx="11" fill={`url(#${id}bg)`} />
      <rect x="0.5" y="0.5" width="39" height="39" rx="10.5"
        stroke="rgba(168,85,247,0.25)" strokeWidth="1" />

      {/* Sobre / correo — parte superior */}
      <rect x="8" y="9" width="24" height="16" rx="3"
        stroke={`url(#${id}v)`} strokeWidth="1.5" fill="none" />
      {/* Línea V del sobre */}
      <polyline points="8,11 20,19 32,11"
        stroke={`url(#${id}v)`} strokeWidth="1.5"
        strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* Rayo / extracción — flecha hacia abajo */}
      <line x1="20" y1="27" x2="20" y2="33"
        stroke={`url(#${id}w)`} strokeWidth="1.8" strokeLinecap="round" />
      <polyline points="16,30 20,34 24,30"
        stroke={`url(#${id}w)`} strokeWidth="1.8"
        strokeLinecap="round" strokeLinejoin="round" fill="none" />

      {/* Punto brillante en centro del sobre */}
      <circle cx="20" cy="15" r="1.8" fill="white" fillOpacity="0.9" />
      <circle cx="20" cy="15" r="0.9" fill="#c084fc" />
    </svg>
  )
}