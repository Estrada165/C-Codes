// StreamPanel · Vigilancia de la base de datos y reinicio de Supabase
//
// 1. Cada minuto mide cuánto tarda Supabase en responder una consulta mínima.
// 2. Si responde lento (> 3 s) o falla 3 minutos seguidos → aviso push a los administradores.
//    Cuando vuelve a la normalidad → segundo aviso «todo normal».
// 3. Reinicio programado (semanal o cada 2 semanas, de madrugada, hora de Lima).
// 4. Auto-reparación: si sigue mal 10 minutos seguidos, reinicia el proyecto solo
//    (como máximo una vez cada 6 horas).
//
// El reinicio usa la API de administración de Supabase y necesita en Railway:
//   SUPABASE_ACCESS_TOKEN = token personal (supabase.com → Account → Access Tokens)
// El proyecto se toma de SUPABASE_URL (o de SUPABASE_PROJECT_REF si lo defines).

const supabase = require('./supabase')
const metrics  = require('./metrics')

const SLOW_MS        = 3000
const ALERT_AFTER    = 3          // minutos seguidos mal → aviso
const HEAL_AFTER     = 10         // minutos seguidos mal → reinicio automático
const HEAL_COOLDOWN  = 6 * 3600 * 1000
const ALERT_COOLDOWN = 60 * 60 * 1000
const RESTART_GRACE  = 5 * 60 * 1000   // tras reiniciar no se cuentan fallos durante 5 min

const DEFAULT_CFG = { schedule: 'weekly', weekday: 1, hour: 3, heal: true }
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

// Limpieza del historial de códigos: 'previous' = conserva el mes actual y el anterior · 'current' = solo el mes actual
const DEFAULT_RET = { mode: 'previous', lastRun: null, lastDeleted: null, lastDay: null }
const CLEAN_HOUR = 4   // 04:00 de Lima, después del reinicio programado

const state = {
  cfg: { ...DEFAULT_CFG },
  ret: { ...DEFAULT_RET },
  badStreak: 0,
  alerted: false,
  lastAlertAt: 0,
  lastRestartAt: 0,
  lastScheduledAt: 0,
  restarting: false,
  history: [],          // copia en memoria por si la base no responde al guardar
}

const projectRef = () => {
  if (process.env.SUPABASE_PROJECT_REF) return process.env.SUPABASE_PROJECT_REF
  try { return new URL(process.env.SUPABASE_URL).hostname.split('.')[0] } catch { return null }
}
const canRestart = () => !!(process.env.SUPABASE_ACCESS_TOKEN && projectRef())

// Hora de Lima (UTC-5, sin horario de verano)
const lima = (ms = Date.now()) => new Date(ms - 5 * 3600 * 1000)

/* ── Configuración ─────────────────────────────────────── */
async function loadConfig() {
  const { data } = await supabase.from('system_config').select('value').eq('key', 'restart').maybeSingle()
  if (data?.value) state.cfg = { ...DEFAULT_CFG, ...data.value }
  const { data: ret } = await supabase.from('system_config').select('value').eq('key', 'retention').maybeSingle()
  if (ret?.value) state.ret = { ...DEFAULT_RET, ...ret.value }
  const { data: rows } = await supabase.from('system_restarts').select('at, reason, ok, detail').order('at', { ascending: false }).limit(10)
  if (rows) {
    state.history = rows
    const last = rows.find(r => r.ok !== false)
    if (last) state.lastRestartAt = new Date(last.at).getTime()
    const sched = rows.find(r => r.reason === 'programado' && r.ok !== false)
    if (sched) state.lastScheduledAt = new Date(sched.at).getTime()
  }
}

function cleanConfig(v = {}) {
  const schedule = ['off', 'weekly', 'biweekly'].includes(v.schedule) ? v.schedule : state.cfg.schedule
  const weekday  = Number.isInteger(v.weekday) && v.weekday >= 0 && v.weekday <= 6 ? v.weekday : state.cfg.weekday
  const hour     = Number.isInteger(v.hour) && v.hour >= 0 && v.hour <= 23 ? v.hour : state.cfg.hour
  const heal     = typeof v.heal === 'boolean' ? v.heal : state.cfg.heal
  return { schedule, weekday, hour, heal }
}

async function saveConfig(v) {
  const cfg = cleanConfig(v)
  const { error } = await supabase.from('system_config').upsert({ key: 'restart', value: cfg, updated_at: new Date().toISOString() })
  if (error) throw error
  state.cfg = cfg
  return cfg
}

// Próximo reinicio programado (ms) o null
function nextScheduled() {
  const { schedule, weekday, hour } = state.cfg
  if (schedule === 'off') return null
  const now = Date.now()
  for (let d = 0; d < 21; d++) {
    const l = lima(now)
    l.setUTCDate(l.getUTCDate() + d)
    l.setUTCHours(hour, 0, 0, 0)
    const at = l.getTime() + 5 * 3600 * 1000   // de vuelta a UTC
    if (at <= now || l.getUTCDay() !== weekday) continue
    if (schedule === 'biweekly' && state.lastScheduledAt && at - state.lastScheduledAt < 13 * 86400000) continue
    return at
  }
  return null
}

/* ── Limpieza mensual del historial de códigos ─────────── */
// Inicio de mes en hora de Lima, devuelto en UTC (ISO). back = 0 → este mes, 1 → el anterior
function limaMonthStart(back = 0) {
  const l = lima()
  const d = new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() - back, 1, 5, 0, 0))   // 00:00 Lima = 05:00 UTC
  return d.toISOString()
}
const retentionCutoff = (mode = state.ret.mode) => limaMonthStart(mode === 'current' ? 0 : 1)

async function saveRetention(patch) {
  const next = { ...state.ret, ...patch }
  if (!['previous', 'current'].includes(next.mode)) next.mode = 'previous'
  const { error } = await supabase.from('system_config').upsert({ key: 'retention', value: next, updated_at: new Date().toISOString() })
  if (error) throw error
  state.ret = next
  return next
}

async function runCleanup() {
  const cutoff = retentionCutoff()
  const { count, error } = await supabase.from('codes_log').delete({ count: 'exact' }).lt('created_at', cutoff)
  if (error) throw error
  // Registro de actividad: se conserva 90 días
  try { await supabase.from('audit_log').delete().lt('at', new Date(Date.now() - 90 * 86400000).toISOString()) } catch { /* tabla opcional */ }
  const l = lima()
  await saveRetention({ lastRun: new Date().toISOString(), lastDeleted: count || 0, lastDay: l.toISOString().slice(0, 10) })
  if (count) console.log(`🧹 Historial de códigos: ${count} filas anteriores a ${cutoff.slice(0, 10)} borradas`)
  return { deleted: count || 0, cutoff }
}

/* ── Avisos a los administradores ──────────────────────── */
async function notifyAdmins(payload) {
  try {
    const push = require('./push')
    if (!push.enabled) return
    const { data: admins } = await supabase.from('users').select('id').eq('role', 'admin')
    for (const a of admins || []) await push.sendToUser(a.id, { url: '/app/sistema', tag: 'sp-sistema', ...payload })
  } catch (err) { console.warn('aviso sistema:', err.message) }
}

/* ── Reinicio ──────────────────────────────────────────── */
async function logRestart(row) {
  state.history = [row, ...state.history].slice(0, 10)
  try { await supabase.from('system_restarts').insert(row) } catch { /* la base puede estar caída */ }
}

async function restartProject(reason) {
  if (!canRestart()) throw new Error('Falta configurar SUPABASE_ACCESS_TOKEN en Railway')
  if (state.restarting) throw new Error('Ya hay un reinicio en curso')
  state.restarting = true
  const at = new Date().toISOString()
  try {
    const res = await fetch(`https://api.supabase.com/v1/projects/${projectRef()}/restart`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${process.env.SUPABASE_ACCESS_TOKEN}` },
    })
    const ok = res.ok
    const detail = ok ? 'Reinicio solicitado' : `Supabase respondió ${res.status}: ${(await res.text()).slice(0, 160)}`
    await logRestart({ at, reason, ok, detail })
    if (!ok) throw new Error(detail)
    state.lastRestartAt = Date.now()
    if (reason === 'programado') state.lastScheduledAt = Date.now()
    state.badStreak = 0
    console.log(`🔄 Supabase reiniciado (${reason})`)
    return { at, reason, ok }
  } catch (err) {
    if (!state.history[0] || state.history[0].at !== at) await logRestart({ at, reason, ok: false, detail: err.message })
    throw err
  } finally {
    setTimeout(() => { state.restarting = false }, 60 * 1000)
  }
}

/* ── Prueba de la base de datos ────────────────────────── */
async function probe() {
  const t0 = Date.now()
  let ok = true
  try {
    const { error } = await supabase.from('platforms').select('id').limit(1)
    if (error) ok = false
  } catch { ok = false }
  const ms = Date.now() - t0
  metrics.recordProbe(ms, ok)
  return { ms, ok }
}

async function tick() {
  const { ms, ok } = await probe()
  const inGrace = Date.now() - state.lastRestartAt < RESTART_GRACE
  const bad = !ok || ms > SLOW_MS

  if (bad && !inGrace) state.badStreak++
  else if (!bad) {
    if (state.alerted) {
      state.alerted = false
      notifyAdmins({ title: 'Base de datos normal de nuevo', body: `Supabase vuelve a responder en ${ms} ms.` })
    }
    state.badStreak = 0
  }

  // Aviso
  if (state.badStreak >= ALERT_AFTER && !state.alerted && Date.now() - state.lastAlertAt > ALERT_COOLDOWN) {
    state.alerted = true
    state.lastAlertAt = Date.now()
    notifyAdmins({
      title: 'La base de datos está lenta',
      body: ok ? `Supabase tarda ${(ms / 1000).toFixed(1)} s en responder desde hace ${state.badStreak} min.` : `Supabase no responde desde hace ${state.badStreak} min.`,
    })
  }

  // Auto-reparación
  if (state.badStreak >= HEAL_AFTER && state.cfg.heal && canRestart() && Date.now() - state.lastRestartAt > HEAL_COOLDOWN) {
    try {
      await restartProject('automatico')
      notifyAdmins({ title: 'Reinicié la base de datos', body: 'Seguía lenta 10 minutos. En 1–2 minutos todo debería ir normal.' })
    } catch (err) { console.warn('auto-reinicio:', err.message) }
  }

  // Limpieza diaria del historial (a las 04:00 de Lima, una vez por día)
  const l = lima()
  if (l.getUTCHours() === CLEAN_HOUR && state.ret.lastDay !== l.toISOString().slice(0, 10) && ok) {
    try { await runCleanup() } catch (err) { console.warn('limpieza:', err.message) }
  }

  // Reinicio programado (dentro de la hora elegida, una sola vez)
  const { schedule, weekday, hour } = state.cfg
  if (schedule !== 'off' && canRestart() && l.getUTCDay() === weekday && l.getUTCHours() === hour && Date.now() - state.lastRestartAt > 20 * 3600 * 1000) {
    const gap = schedule === 'biweekly' ? 13 * 86400000 : 6 * 86400000
    if (!state.lastScheduledAt || Date.now() - state.lastScheduledAt > gap) {
      try { await restartProject('programado') } catch (err) { console.warn('reinicio programado:', err.message) }
    }
  }
}

function start() {
  loadConfig().catch(err => console.warn('estado del sistema:', err.message))
  const run = () => tick().catch(err => console.warn('monitor:', err.message))
  setTimeout(run, 10 * 1000)
  setInterval(run, 60 * 1000).unref()
  console.log(`🩺 Monitor de base de datos activo${canRestart() ? ' (reinicio disponible)' : ' (reinicio sin configurar)'}`)
}

function info() {
  const recent = metrics.lastProbes(5)
  const okRecent = recent.filter(p => p.ok)
  const avg = okRecent.length ? Math.round(okRecent.reduce((a, b) => a + b.ms, 0) / okRecent.length) : null
  const next = nextScheduled()
  return {
    db: { avg, last: recent[recent.length - 1] || null, badStreak: state.badStreak, failing: recent.length > 0 && okRecent.length === 0 },
    restart: {
      available: canRestart(),
      restarting: state.restarting,
      config: state.cfg,
      next,
      nextText: next ? `${WEEKDAYS[lima(next).getUTCDay()]} ${lima(next).toISOString().slice(8, 10)}/${lima(next).toISOString().slice(5, 7)} a las ${String(state.cfg.hour).padStart(2, '0')}:00` : null,
      history: state.history,
    },
    retention: { ...state.ret, cutoff: retentionCutoff() },
    server: {
      uptime: Math.round(process.uptime()),
      memoryMb: Math.round(process.memoryUsage().rss / 1048576),
      node: process.version,
      region: process.env.RAILWAY_REPLICA_REGION || process.env.RAILWAY_REGION || null,
    },
  }
}

module.exports = { start, probe, info, saveConfig, restartProject, saveRetention, runCleanup }
