// StreamPanel v3 · Intensidad del modo oscuro (3 niveles probados, con buen contraste)
export const DARK_LEVELS = [
  { id: 'soft',   label: 'Oscuro suave', bg: '#101016', hint: 'Gris carbón, más descansado' },
  { id: 'normal', label: 'Oscuro',       bg: '#07070a', hint: 'El de siempre' },
  { id: 'black',  label: 'Negro total',  bg: '#000000', hint: 'Negro puro: ideal en pantallas OLED' },
]
const KEY = 'sp_dark_level'

export function getDarkLevel() {
  try { return localStorage.getItem(KEY) || 'normal' } catch { return 'normal' }
}
export function darkBg(level = getDarkLevel()) {
  return (DARK_LEVELS.find(l => l.id === level) || DARK_LEVELS[1]).bg
}
export function setDarkLevel(level) {
  try { localStorage.setItem(KEY, level) } catch { /* ignore */ }
  const root = document.documentElement
  root.setAttribute('data-dark-level', level)
  if (root.getAttribute('data-theme') === 'dark') {
    root.style.background = darkBg(level)
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', darkBg(level))
  }
}
