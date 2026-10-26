import { useState, useEffect } from 'react'
import { useAuth } from '../context/useAuth'
import { splitBrandName } from '../lib/brand'
import StreamLogo from './StreamLogo'

// Nombre del panel: parte neutra en el color del texto + parte final en el color de marca
export function BrandName({ name, style }) {
  const { panelName } = useAuth()
  const [head, tail] = splitBrandName(name ?? panelName)
  return (
    <span className="brand-name" style={style}>
      {head}<span className="brand-name-accent">{tail}</span>
    </span>
  )
}

// Logo del panel: el del proveedor (si tiene y carga) o el de StreamPanel
export function PanelLogo({ size = 32, src }) {
  const { brand, user } = useAuth()
  const url = src ?? (user?.role === 'admin' ? null : brand.panel_logo_url)
  const [failed, setFailed] = useState(false)
  useEffect(() => { setFailed(false) }, [url])

  if (!url || failed) return <StreamLogo size={size} />
  return (
    <img src={url} alt="" onError={() => setFailed(true)}
      style={{
        width: size, height: size, borderRadius: Math.round(size * 0.28),
        objectFit: 'cover', flexShrink: 0, display: 'block',
        boxShadow: '0 0 0 1px var(--border), 0 4px 14px -6px var(--brand-glow)',
        background: 'var(--bg-elevated)',
      }} />
  )
}
