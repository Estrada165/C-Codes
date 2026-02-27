export default function StreamLogo({ size = 40, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg" className={className}>
      <defs>
        <linearGradient id="lg1" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#7c3aed" />
          <stop offset="100%" stopColor="#a855f7" />
        </linearGradient>
        <linearGradient id="lg2" x1="0" y1="0" x2="40" y2="40" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#a855f7" stopOpacity="0.4" />
          <stop offset="100%" stopColor="#7c3aed" stopOpacity="0" />
        </linearGradient>
      </defs>
      <rect width="40" height="40" rx="11" fill="url(#lg1)" />
      <rect x="2" y="2" width="36" height="36" rx="9" fill="url(#lg2)" />
      <path d="M7.5 20 Q11 13 15 20 Q19 27 23 20 Q27 13 32.5 20"
        stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <circle cx="20" cy="20" r="2.2" fill="white"/>
      <circle cx="20" cy="20" r="1" fill="#c4b5fd"/>
      <path d="M18 8.5 L20 5.5 L22 8.5" stroke="rgba(255,255,255,0.45)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
      <circle cx="20" cy="5" r="1" fill="rgba(255,255,255,0.3)"/>
    </svg>
  )
}
