// StreamPanel v2 · Utilidades de marca (paleta, color compañero, contraste)

// Paletas predefinidas: color principal + compañero para el degradado
export const PALETTE = [
  { name: 'Violeta',   hex: '#8b5cf6', pair: '#22d3ee' },
  { name: 'Cian',      hex: '#22d3ee', pair: '#6366f1' },
  { name: 'Índigo',    hex: '#6366f1', pair: '#22d3ee' },
  { name: 'Esmeralda', hex: '#10b981', pair: '#22d3ee' },
  { name: 'Amarillo',  hex: '#facc15', pair: '#f97316' },
  { name: 'Naranja',   hex: '#f97316', pair: '#facc15' },
  { name: 'Rojo',      hex: '#ef4444', pair: '#f97316' },
  { name: 'Rosa',      hex: '#ec4899', pair: '#8b5cf6' },
]

export const HEX_RE = /^#[0-9a-f]{6}$/i

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function rgbToHsl(r, g, b) {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  let h = 0, s = 0
  const l = (max + min) / 2
  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    if (max === r)      h = (g - b) / d + (g < b ? 6 : 0)
    else if (max === g) h = (b - r) / d + 2
    else                h = (r - g) / d + 4
    h *= 60
  }
  return [h, s, l]
}

function hslToHex(h, s, l) {
  const k = n => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = n => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))
  return '#' + [f(0), f(8), f(4)].map(x => Math.round(x * 255).toString(16).padStart(2, '0')).join('')
}

// Luminancia relativa (WCAG)
export function luminance(hex) {
  const [r, g, b] = hexToRgb(hex).map(v => {
    v /= 255
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r + 0.7152 * g + 0.0722 * b
}

// ¿El color es claro? (amarillo, cian…) → texto oscuro encima
export function isLight(hex) {
  return HEX_RE.test(hex || '') && luminance(hex) > 0.42
}

// Color compañero para el degradado: preset o giro de tono de 38°
export function companionOf(hex) {
  if (!HEX_RE.test(hex || '')) return null
  const preset = PALETTE.find(p => p.hex === hex.toLowerCase())
  if (preset) return preset.pair
  const [h, s, l] = rgbToHsl(...hexToRgb(hex))
  return hslToHex((h + 38) % 360, Math.min(1, s * 1.05), Math.min(0.72, l + 0.06))
}

// Aplica el acento al <html>. null → paleta por defecto del CSS.
export function applyBrandToDom(accent) {
  try {
    const root = document.documentElement
    if (HEX_RE.test(accent || '')) {
      root.style.setProperty('--brand', accent)
      root.style.setProperty('--brand-2', companionOf(accent))
      root.setAttribute('data-brand-tone', isLight(accent) ? 'light' : 'dark')
    } else {
      root.style.removeProperty('--brand')
      root.style.removeProperty('--brand-2')
      root.removeAttribute('data-brand-tone')
    }
  } catch { /* ignore */ }
}

// Divide el nombre del panel en [parte neutra, parte de color]
//   "StreamPanel"        → ["Stream", "Panel"]
//   "DM Streaming"       → ["DM ", "Streaming"]
//   "Tu Panel Streaming" → ["Tu Panel ", "Streaming"]
//   "Netflixero"         → ["", "Netflixero"]
export function splitBrandName(name) {
  const n = (name || 'StreamPanel').trim()
  const sp = n.lastIndexOf(' ')
  if (sp > 0) return [n.slice(0, sp + 1), n.slice(sp + 1)]
  for (let i = n.length - 1; i > 0; i--) {
    const up = /[A-ZÁÉÍÓÚÑ]/.test(n[i])
    if (up && /[a-záéíóúñ0-9]/.test(n[i - 1])) return [n.slice(0, i), n.slice(i)]
    // "DMStream" → ["DM", "Stream"]
    if (up && /[A-ZÁÉÍÓÚÑ]/.test(n[i - 1]) && /[a-záéíóúñ]/.test(n[i + 1] || '')) return [n.slice(0, i), n.slice(i)]
  }
  return ['', n]
}
