// StreamPanel v2 · Utilidades de fecha compartidas (zona horaria Lima)
const TZ = 'America/Lima'

export function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}

// dd/mm/aaaa
export function fDate(iso, fallback = '') {
  if (!iso) return fallback
  return new Date(iso).toLocaleDateString('es-PE', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' })
}

// "hace 5m" (corto) / "hace 5 min" (largo)
export function timeAgo(iso, long = false) {
  if (!iso) return long ? '' : 'Nunca'
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000)
  if (diff < 60)    return 'hace un momento'
  if (diff < 3600)  return `hace ${Math.floor(diff / 60)}${long ? ' min' : 'm'}`
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)}${long ? ' h' : 'h'}`
  const d = Math.floor(diff / 86400)
  return long ? `hace ${d} día${d !== 1 ? 's' : ''}` : `hace ${d}d`
}

// aaaa-mm-dd (para inputs type=date y para el backend)
// Día de calendario en Lima (antes usaba UTC: después de las 7 p. m. daba el día siguiente)
export function isoDay(d) { return new Date(d).toLocaleDateString('en-CA', { timeZone: TZ }) }

export function addDaysFromNow(days) {
  const d = new Date(); d.setDate(d.getDate() + days)
  return isoDay(d)
}

// Suma sobre la fecha base si aún no venció; si venció, desde hoy
export function addDaysFromBase(base, days) {
  const d = base && new Date(base) > new Date() ? new Date(base) : new Date()
  d.setDate(d.getDate() + days)
  return isoDay(d)
}

// aaaa-mm-dd → dd/mm/aaaa (sin desfase de zona horaria)
export function fDay(ymd) {
  if (!ymd) return ''
  const [y, m, d] = ymd.split('-')
  return `${d}/${m}/${y}`
}