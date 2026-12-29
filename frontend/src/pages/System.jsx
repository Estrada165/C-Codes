// StreamPanel · Estado del sistema (solo admin)
// Muestra dónde se va el tiempo de cada pedido: tu conexión → servidor (Railway) → base de datos (Supabase),
// qué secciones van lentas, y permite programar/forzar el reinicio de Supabase.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Activity, Database, Server, Smartphone, Gauge, AlertTriangle, Clock, RefreshCw, RotateCcw,
  CheckCircle2, XCircle, Zap, ListOrdered, Timer, Info, ArrowRight, Save, Eraser,
} from 'lucide-react'
import { PageHeader, Tiles, Notice, ConfirmDialog, Chip, CheckRow, EmptyState } from '../components/ui'
import Select from '../components/Select'
import { toast } from '../components/Toaster'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const auth = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` })
const REFRESH_MS = 15000

/* ── Umbrales: verde / amarillo / rojo ───────────────────── */
const LIMITS = {
  conn: [400, 1000],     // tu dispositivo ↔ servidor
  db:   [700, 2000],     // servidor ↔ Supabase
  req:  [900, 2500],     // respuesta completa de una sección
  code: [8000, 15000],   // obtener código: lee el correo, es normal que tarde más
}
const toneOf = (ms, [g, w]) => (ms == null ? 'muted' : ms < g ? 'ok' : ms < w ? 'warn' : 'bad')
const TONE_TXT = { ok: 'Rápido', warn: 'Lento', bad: 'Muy lento', muted: 'Sin datos' }
const TILE_TONE = { ok: 'success', warn: 'warn', bad: 'danger', muted: 'muted' }
const WORST = (...t) => (t.includes('bad') ? 'bad' : t.includes('warn') ? 'warn' : t.every(x => x === 'muted') ? 'muted' : 'ok')

const fms = (ms) => (ms == null ? '—' : ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(ms < 10000 ? 1 : 0)} s`)
const fTime = (t) => new Date(t).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })
const fDateTime = (t) => new Date(t).toLocaleString('es-PE', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })
const fDayLong = (t) => new Date(t).toLocaleDateString('es-PE', { day: 'numeric', month: 'long', timeZone: 'America/Lima' })
const fUptime = (s) => (s < 3600 ? `${Math.floor(s / 60)} min` : s < 86400 ? `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min` : `${Math.floor(s / 86400)} d ${Math.floor((s % 86400) / 3600)} h`)

/* ── Nombres entendibles para cada sección ───────────────── */
const SECTION_NAMES = [
  [/^POST \/auth\/login/, 'Inicio de sesión'],
  [/^GET \/auth\/me/, 'Revisar sesión'],
  [/^POST \/auth\/register/, 'Registro'],
  [/^GET \/dashboard/, 'Dashboard'],
  [/^POST \/codes\/fetch/, 'Obtener código'],
  [/^GET \/codes\/history/, 'Historial de códigos'],
  [/^GET \/codes/, 'Códigos'],
  [/^GET \/emails\/my/, 'Mis correos'],
  [/^GET \/emails/, 'Correos (lista)'],
  [/^POST \/emails\/:id\/test/, 'Probar correo'],
  [/ \/emails/, 'Correos (cambios)'],
  [/^GET \/assignments/, 'Asignaciones (lista)'],
  [/ \/assignments/, 'Asignaciones (cambios)'],
  [/^GET \/invite-codes/, 'Códigos de acceso (lista)'],
  [/ \/invite-codes/, 'Códigos de acceso (cambios)'],
  [/^GET \/users/, 'Usuarios (lista)'],
  [/ \/users/, 'Usuarios (cambios)'],
  [/^GET \/platforms/, 'Plataformas'],
  [/ \/platforms/, 'Plataformas (cambios)'],
  [/\/public\//, 'Marca del login'],
  [/\/push\//, 'Notificaciones'],
  [/\/integration/, 'StreamVault'],
]
const sectionName = (k) => SECTION_NAMES.find(([re]) => re.test(k))?.[1] || k
const TABLE_NAMES = {
  users: 'Usuarios', emails: 'Correos', codes_log: 'Historial de códigos', platforms: 'Plataformas',
  vinculations: 'Vinculaciones', assignments: 'Asignaciones', invite_codes: 'Códigos de acceso',
  push_subscriptions: 'Dispositivos (notificaciones)', push_log: 'Avisos enviados', system_config: 'Configuración del sistema',
  system_restarts: 'Historial de reinicios', auth: 'Autenticación', storage: 'Archivos',
}
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado']

/* ── Mide tu conexión con el servidor ────────────────────── */
async function pingOnce() {
  const t0 = performance.now()
  await fetch(`${API}/health?t=${Date.now()}`, { cache: 'no-store' })
  return performance.now() - t0
}
const median = (a) => { const s = [...a].sort((x, y) => x - y); return s.length ? s[Math.floor(s.length / 2)] : null }

/* ── Piezas ─────────────────────────────────────────────── */
function Dot({ tone }) { return <span className={`sys-dot sys-${tone}`} aria-hidden="true" /> }

function Hop({ icon: Icon, label, sub, ms, tone, hint }) {
  return (
    <div className={`sys-hop sys-b-${tone}`}>
      <div className="sys-hop-top">
        <span className="sys-hop-ico"><Icon size={16} /></span>
        <span className={`badge sys-badge-${tone}`}><Dot tone={tone} /> {TONE_TXT[tone]}</span>
      </div>
      <div className="sys-hop-ms">{fms(ms)}</div>
      <div className="sys-hop-label">{label}</div>
      <div className="sys-hop-sub">{sub}</div>
      {hint && <div className="sys-hop-hint">{hint}</div>}
    </div>
  )
}

// Línea minuto a minuto de la base de datos, con zonas verde/amarilla/roja y lectura al pasar el dedo/ratón
function ProbeChart({ probes }) {
  const [hover, setHover] = useState(null)
  const [W, setW] = useState(640)
  const ref = useRef(null)
  // Se dibuja al ancho real (sin estirar el texto de los ejes)
  useEffect(() => {
    const el = ref.current?.parentElement
    if (!el) return
    const ro = new ResizeObserver(([e]) => setW(Math.max(260, Math.round(e.contentRect.width))))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  const H = 170, P = { l: 46, r: 8, t: 10, b: 22 }
  const data = probes.slice(-120)
  if (data.length < 2) return <div className="sys-chart"><p className="sys-empty" ref={ref}>Juntando mediciones… (una por minuto)</p></div>
  const vals = data.map(d => (d.ok ? d.ms : null))
  const top = Math.max(2500, ...vals.filter(v => v != null)) * 1.1
  const x = (i) => P.l + (i / (data.length - 1)) * (W - P.l - P.r)
  const y = (v) => P.t + (1 - Math.min(v, top) / top) * (H - P.t - P.b)
  let d = '', pen = false
  vals.forEach((v, i) => { if (v == null) { pen = false; return } d += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true })
  const ticks = [LIMITS.db[0], LIMITS.db[1]].filter(t => t < top * 0.92)
  const onMove = (e) => {
    const r = ref.current.getBoundingClientRect()
    const px = ((e.touches?.[0]?.clientX ?? e.clientX) - r.left) / r.width * W
    setHover(Math.max(0, Math.min(data.length - 1, Math.round((px - P.l) / (W - P.l - P.r) * (data.length - 1)))))
  }
  const h = hover != null ? data[hover] : null
  return (
    <div className="sys-chart">
      <svg ref={ref} viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="img"
        aria-label="Tiempo de respuesta de la base de datos, minuto a minuto"
        onMouseMove={onMove} onMouseLeave={() => setHover(null)} onTouchStart={onMove} onTouchMove={onMove} onTouchEnd={() => setHover(null)}>
        <rect x={P.l} y={y(top)} width={W - P.l - P.r} height={y(LIMITS.db[1]) - y(top)} className="sys-zone-bad" />
        <rect x={P.l} y={y(LIMITS.db[1])} width={W - P.l - P.r} height={y(LIMITS.db[0]) - y(LIMITS.db[1])} className="sys-zone-warn" />
        {ticks.map(t => (
          <g key={t}>
            <line x1={P.l} x2={W - P.r} y1={y(t)} y2={y(t)} className="sys-grid" />
            <text x={P.l - 6} y={y(t) + 3} textAnchor="end" className="sys-axis">{fms(t)}</text>
          </g>
        ))}
        <text x={P.l} y={H - 6} className="sys-axis">{fTime(data[0].t)}</text>
        <text x={W - P.r} y={H - 6} textAnchor="end" className="sys-axis">{fTime(data[data.length - 1].t)}</text>
        <line x1={P.l} x2={W - P.r} y1={y(0)} y2={y(0)} className="sys-base" />
        <path d={d} className="sys-line" />
        {data.map((p, i) => !p.ok && <line key={i} x1={x(i)} x2={x(i)} y1={P.t} y2={H - P.b} className="sys-fail" />)}
        {h && <line x1={x(hover)} x2={x(hover)} y1={P.t} y2={H - P.b} className="sys-cross" />}
        {h?.ok && <circle cx={x(hover)} cy={y(h.ms)} r="4" className="sys-pt" />}
      </svg>
      {h && (
        <div className="sys-tip" style={{ left: `${(x(hover) / W) * 100}%` }}>
          <b>{h.ok ? fms(h.ms) : 'Sin respuesta'}</b><span>{fTime(h.t)}</span>
        </div>
      )}
    </div>
  )
}

// Barras por hora (24 h): tiempo promedio de respuesta del panel
function HourlyBars({ hours }) {
  const [hover, setHover] = useState(null)
  if (!hours.length) return <p className="sys-empty">Aún no hay pedidos registrados.</p>
  const max = Math.max(LIMITS.req[1], ...hours.map(h => h.avg)) * 1.1
  return (
    <div className="sys-bars" onMouseLeave={() => setHover(null)}>
      {hours.map((h, i) => {
        const tone = toneOf(h.avg, LIMITS.req)
        return (
          <button type="button" key={h.t} className="sys-bar-hit" onMouseEnter={() => setHover(i)} onFocus={() => setHover(i)} onClick={() => setHover(i)}
            aria-label={`${fTime(h.t)}: ${fms(h.avg)} promedio, ${h.n} pedidos`}>
            <span className={`sys-bar sys-bg-${tone}`} style={{ height: `${Math.max(4, (h.avg / max) * 100)}%` }} />
            {hover === i && <span className="sys-tip sys-tip-bar"><b>{fms(h.avg)}</b><span>{fTime(h.t)} · {h.n} pedidos</span></span>}
          </button>
        )
      })}
    </div>
  )
}

function TimingList({ rows, nameOf, limitOf, empty, head = 'Sección' }) {
  if (!rows.length) return <p className="sys-empty">{empty}</p>
  const max = Math.max(...rows.map(r => r.p95), 1)
  return (
    <div className="sys-list">
      <div className="sys-row sys-row-head" aria-hidden="true">
        <span>{head}</span><span>Pedidos</span><span>Promedio</span><span>Lento (p95)</span>
      </div>
      {rows.map(r => {
        const tone = toneOf(r.avg, limitOf(r.name))
        return (
          <div className="sys-row" key={r.name}>
            <div className="sys-row-name">
              <Dot tone={tone} />
              <span className="ellipsis" title={r.name}>{nameOf(r.name)}</span>
              {r.errors > 0 && <span className="badge badge-red sys-err">{r.errors} error{r.errors > 1 ? 'es' : ''}</span>}
            </div>
            <span className="sys-num" data-l="Pedidos">{r.count}</span>
            <span className="sys-num" data-l="Promedio"><b>{fms(r.avg)}</b></span>
            <span className="sys-num sys-p95" data-l="Lento">
              <span className="sys-meter"><span className={`sys-bg-${toneOf(r.p95, limitOf(r.name))}`} style={{ width: `${(r.p95 / max) * 100}%` }} /></span>
              {fms(r.p95)}
            </span>
          </div>
        )
      })}
    </div>
  )
}

/* ── Página ─────────────────────────────────────────────── */
export default function System() {
  const [data, setData]       = useState(null)
  const [error, setError]     = useState('')
  const [win, setWin]         = useState('1h')
  const [pings, setPings]     = useState([])
  const [probing, setProbing] = useState(false)
  const [cfg, setCfg]         = useState(null)
  const [saving, setSaving]   = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [restarting, setRestarting] = useState(false)
  const [retMode, setRetMode] = useState(null)
  const [cleanAsk, setCleanAsk] = useState(false)
  const [cleaning, setCleaning] = useState(false)
  const [, tick] = useState(0)

  const load = useCallback(async () => {
    try {
      const res = await fetch(`${API}/system/status?window=${win}`, { headers: auth() })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message || 'No se pudo cargar')
      setData(json); setError('')
      setCfg(c => c || json.restart.config)
      setRetMode(m => m || json.retention?.mode || 'previous')
    } catch (e) { setError(e.message) }
    try { const ms = await pingOnce(); setPings(p => [...p.slice(-4), ms]) } catch { /* sin conexión */ }
  }, [win])

  useEffect(() => {
    load()
    const id = setInterval(() => { if (!document.hidden) load() }, REFRESH_MS)
    const t = setInterval(() => tick(n => n + 1), 1000)
    return () => { clearInterval(id); clearInterval(t) }
  }, [load])

  const measureNow = async () => {
    setProbing(true)
    try {
      const r1 = []; for (let i = 0; i < 3; i++) r1.push(await pingOnce())
      setPings(p => [...p, ...r1].slice(-5))
      const res = await fetch(`${API}/system/probe`, { method: 'POST', headers: auth() })
      const p = await res.json()
      toast(p.ok ? `Base de datos: ${fms(p.ms)} · Tu conexión: ${fms(median(r1))}` : 'La base de datos no respondió', p.ok ? 'success' : 'error')
      await load()
    } catch { toast('No se pudo medir', 'error') }
    setProbing(false)
  }

  const saveCfg = async () => {
    setSaving(true)
    try {
      const res = await fetch(`${API}/system/config`, { method: 'PUT', headers: auth(), body: JSON.stringify(cfg) })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message)
      setCfg(json.config); toast('Horario guardado'); load()
    } catch (e) { toast(e.message || 'No se pudo guardar', 'error') }
    setSaving(false)
  }

  const restartNow = async () => {
    setRestarting(true)
    try {
      const res = await fetch(`${API}/system/restart`, { method: 'POST', headers: auth() })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message)
      toast('Reinicio solicitado. En 1–2 minutos vuelve a la normalidad.', 'info')
      setConfirm(false); load()
    } catch (e) { toast(e.message || 'No se pudo reiniciar', 'error') }
    setRestarting(false)
  }

  const saveRet = async (mode) => {
    setRetMode(mode)
    try {
      const res = await fetch(`${API}/system/retention`, { method: 'PUT', headers: auth(), body: JSON.stringify({ mode }) })
      if (!res.ok) throw new Error((await res.json()).message)
      toast('Limpieza actualizada'); load()
    } catch (e) { toast(e.message || 'No se pudo guardar', 'error') }
  }

  const cleanNow = async () => {
    setCleaning(true)
    try {
      const res = await fetch(`${API}/system/cleanup`, { method: 'POST', headers: auth() })
      const json = await res.json()
      if (!res.ok) throw new Error(json.message)
      toast(json.deleted ? `${json.deleted} registros antiguos borrados` : 'No había registros antiguos para borrar')
      setCleanAsk(false); load()
    } catch (e) { toast(e.message || 'No se pudo limpiar', 'error') }
    setCleaning(false)
  }

  const conn = median(pings)
  const view = useMemo(() => {
    if (!data) return null
    const limitOf = (k) => (/codes\/fetch/.test(k) ? LIMITS.code : LIMITS.req)
    // El promedio general sin «Obtener código» (ese lee el correo y siempre tarda más)
    const normal = data.sections.filter(s => !/codes\/fetch/.test(s.name))
    const n = normal.reduce((a, s) => a + s.count, 0)
    const reqAvg = n ? Math.round(normal.reduce((a, s) => a + s.avg * s.count, 0) / n) : null
    const dbAvg = data.db.failing ? 99999 : data.db.avg
    const tConn = toneOf(conn, LIMITS.conn)
    const tDb   = data.db.failing ? 'bad' : toneOf(dbAvg, LIMITS.db)
    const tReq  = toneOf(reqAvg, LIMITS.req)

    // Puntos críticos, en palabras
    const issues = []
    if (data.db.failing) issues.push({ tone: 'bad', text: 'La base de datos no responde. Si sigue así unos minutos, reiníciala abajo.' })
    else if (tDb !== 'ok' && dbAvg != null) issues.push({ tone: tDb, text: `La base de datos tarda ${fms(dbAvg)} en responder (lo normal es menos de ${fms(LIMITS.db[0])}).` })
    if (tConn !== 'ok' && conn != null) issues.push({ tone: tConn, text: `Tu conexión a internet está tardando ${fms(conn)}. Es tu red, no el panel.` })
    // Una sección es punto crítico si su promedio es lento, o si sus picos (p95) llegan a «muy lento»
    for (const s of data.sections) {
      if (s.count < 2) continue
      const tAvg = toneOf(s.avg, limitOf(s.name)), tP95 = toneOf(s.p95, limitOf(s.name))
      if (tAvg !== 'ok') issues.push({ tone: tAvg, text: `«${sectionName(s.name)}» tarda ${fms(s.avg)} en promedio.` })
      else if (tP95 === 'bad') issues.push({ tone: 'warn', text: `«${sectionName(s.name)}» a veces tarda ${fms(s.p95)}.` })
    }
    const errs = data.sections.filter(s => s.errors > 0)
    if (errs.length) issues.push({ tone: 'warn', text: `Hubo errores en: ${errs.map(s => sectionName(s.name)).join(', ')}.` })

    const overall = WORST(tConn, tDb, tReq, ...issues.map(i => i.tone))
    const hops = [['conn', tConn], ['db', tDb], ['req', tReq]]
    const bottleneck = hops.find(([, t]) => t === 'bad') || hops.find(([, t]) => t === 'warn')
    return { limitOf, reqAvg, dbAvg, tConn, tDb, tReq, overall, issues: issues.slice(0, 6), bottleneck: bottleneck?.[0] }
  }, [data, conn])

  const VERDICT = {
    ok:    { icon: CheckCircle2, title: 'Todo funciona bien', text: 'El panel y la base de datos responden rápido.' },
    warn:  { icon: AlertTriangle, title: 'Algo va más lento de lo normal', text: 'Revisa los puntos críticos de abajo.' },
    bad:   { icon: XCircle, title: 'Hay un problema de velocidad', text: 'Mira el punto marcado en rojo: ahí está el cuello de botella.' },
    muted: { icon: Info, title: 'Juntando datos', text: 'En un minuto aparecen las primeras mediciones.' },
  }
  const BOTTLE = { conn: 'tu conexión a internet', db: 'la base de datos (Supabase)', req: 'el servidor (Railway)' }

  if (!data && !error) {
    return (
      <div className="sys-page">
        <PageHeader eyebrow={['Administración', 'Sistema']} title="Estado del sistema" subtitle="Velocidad del panel y de la base de datos" />
        <div className="sk-tiles">{[0, 1, 2].map(i => <div key={i} className="skeleton sk-tile" style={{ height: 150 }} />)}</div>
      </div>
    )
  }

  const v = view
  const verdict = v ? VERDICT[v.overall] : VERDICT.muted
  const ago = data ? Math.max(0, Math.round((Date.now() - data.at) / 1000)) : 0
  const r = data?.restart

  return (
    <div className="sys-page">
      <PageHeader eyebrow={['Administración', 'Sistema']} title="Estado del sistema"
        subtitle="Velocidad del panel y de la base de datos, en vivo"
        actions={
          <button className="btn-primary" onClick={measureNow} disabled={probing}>
            {probing ? <span className="spinner" /> : <Gauge size={15} />} Medir ahora
          </button>
        } />

      {error && <Notice tone="danger" title="No se pudo cargar el estado">{error}</Notice>}

      {data && v && (<>
        {/* Veredicto general */}
        <div className={`card sys-verdict sys-b-${v.overall} anim-fade-up-1`}>
          <span className={`sys-verdict-ico sys-${v.overall}-ink`}><verdict.icon size={22} /></span>
          <div style={{ minWidth: 0, flex: 1 }}>
            <h2>{verdict.title}</h2>
            <p>{v.bottleneck ? <>El cuello de botella ahora es <b>{BOTTLE[v.bottleneck]}</b>.</> : verdict.text}</p>
          </div>
          <span className="meta sys-ago"><RefreshCw size={11} /> hace {ago} s</span>
        </div>

        {/* Recorrido de un pedido */}
        <p className="section-cap">Recorrido de un pedido</p>
        <div className="sys-hops anim-fade-up-1">
          <Hop icon={Smartphone} label="Tu conexión" sub="Tu equipo ↔ servidor" ms={conn} tone={v.tConn} />
          <ArrowRight className="sys-hop-arrow" size={16} aria-hidden="true" />
          <Hop icon={Database} label="Base de datos" sub="Servidor ↔ Supabase (São Paulo)" ms={v.dbAvg === 99999 ? null : v.dbAvg} tone={v.tDb}
            hint={data.db.failing ? 'No responde' : null} />
          <ArrowRight className="sys-hop-arrow" size={16} aria-hidden="true" />
          <Hop icon={Server} label="Respuesta del panel" sub="Promedio por sección" ms={v.reqAvg} tone={v.tReq} />
        </div>

        {/* Puntos críticos */}
        {v.issues.length > 0 && (
          <div className="card sys-card anim-fade-up-2">
            <div className="card-head"><h2 className="sys-h2"><AlertTriangle size={15} /> Puntos críticos</h2></div>
            <ul className="sys-issues">
              {v.issues.map((it, i) => <li key={i}><Dot tone={it.tone} /> {it.text}</li>)}
            </ul>
          </div>
        )}

        {/* Rango */}
        <div className="sys-toolbar anim-fade-up-2">
          <p className="section-cap" style={{ margin: 0 }}>Resumen</p>
          <div className="sys-chips">
            <Chip active={win === '1h'} onClick={() => setWin('1h')}>Última hora</Chip>
            <Chip active={win === '24h'} onClick={() => setWin('24h')}>Últimas 24 h</Chip>
          </div>
        </div>
        <Tiles className="anim-fade-up-2 tiles-4" items={[
          { label: 'Pedidos', value: data.totals.count, icon: ListOrdered, tone: 'brand' },
          { label: 'Promedio', value: fms(v.reqAvg), icon: Timer, tone: TILE_TONE[v.tReq] },
          { label: 'Base de datos', value: fms(v.dbAvg === 99999 ? null : v.dbAvg), icon: Database, tone: TILE_TONE[v.tDb] },
          { label: 'Errores', value: data.totals.errors, icon: AlertTriangle, tone: data.totals.errors ? 'danger' : 'muted' },
        ]} />

        {/* Gráficos */}
        <div className="sys-grid2">
          <div className="card sys-card anim-fade-up-2">
            <div className="card-head">
              <h2 className="sys-h2"><Database size={15} /> Base de datos, minuto a minuto</h2>
              <span className="meta">últimas {Math.min(120, data.probes.length)} mediciones</span>
            </div>
            <ProbeChart probes={data.probes} />
            <p className="sys-note">Franja amarilla: lento · roja: muy lento · línea roja vertical: no respondió.</p>
          </div>
          <div className="card sys-card anim-fade-up-2">
            <div className="card-head">
              <h2 className="sys-h2"><Clock size={15} /> Respuesta del panel por hora</h2>
              <span className="meta">24 h</span>
            </div>
            <HourlyBars hours={data.hourly} />
            <p className="sys-note">Cada barra es el tiempo promedio de esa hora. Tócala para ver el detalle.</p>
          </div>
        </div>

        {/* Secciones */}
        <div className="card sys-card anim-fade-up-3">
          <div className="card-head">
            <h2 className="sys-h2"><Activity size={15} /> Secciones del panel</h2>
            <span className="meta">de la más lenta a la más rápida</span>
          </div>
          <TimingList rows={data.sections} nameOf={sectionName} limitOf={v.limitOf} empty="Todavía nadie usó el panel en este rango." />
          <p className="sys-note">«Lento (p95)»: 95 de cada 100 pedidos tardan menos que esto. «Obtener código» lee el correo, por eso su límite es más alto.</p>
        </div>

        <div className="sys-grid2">
          <div className="card sys-card anim-fade-up-3">
            <div className="card-head"><h2 className="sys-h2"><Database size={15} /> Consultas a Supabase por tabla</h2></div>
            <TimingList rows={data.supabase.tables} nameOf={(k) => TABLE_NAMES[k] || k} limitOf={() => LIMITS.db} head="Tabla" empty="Sin consultas en este rango." />
          </div>
          <div className="card sys-card anim-fade-up-3">
            <div className="card-head"><h2 className="sys-h2"><Zap size={15} /> Pedidos lentos recientes</h2><span className="meta">más de 1,5 s</span></div>
            {data.slowest.length === 0
              ? <p className="sys-empty sys-good"><CheckCircle2 size={15} /> Ningún pedido lento en este rango.</p>
              : (
                <ul className="sys-slow">
                  {data.slowest.map((s, i) => (
                    <li key={i}>
                      <span className="sys-slow-time">{fTime(s.t)}</span>
                      <span className="ellipsis" title={s.k}>{sectionName(s.k)}</span>
                      <b className={`sys-${toneOf(s.ms, v.limitOf(s.k))}-ink`}>{fms(s.ms)}</b>
                    </li>
                  ))}
                </ul>
              )}
          </div>
        </div>

        {/* Reinicio */}
        <div className="card sys-card anim-fade-up-3">
          <div className="card-head">
            <h2 className="sys-h2"><RotateCcw size={15} /> Reinicio de la base de datos</h2>
            {r.available ? <span className="badge badge-green">Listo</span> : <span className="badge badge-yellow">Falta configurar</span>}
          </div>
          <p className="sys-text">Reiniciar Supabase destraba la conexión cuando se queda lenta (como pasó el 28/12). Tarda 1–2 minutos y <b>no borra ni cambia ningún dato</b>.</p>

          {!r.available && (
            <Notice tone="warn" title="Para activarlo (una sola vez)">
              1. En supabase.com → tu foto (arriba a la derecha) → <b>Account preferences → Access Tokens</b> → «Generate new token».<br />
              2. En Railway → tu backend → <b>Variables</b> → agrega <code>SUPABASE_ACCESS_TOKEN</code> con ese token.<br />
              3. Railway se redespliega solo y esta tarjeta pasa a «Listo».
            </Notice>
          )}

          {cfg && (
            <div className="sys-form">
              <div>
                <label className="label">Reinicio programado</label>
                <Select value={cfg.schedule} onChange={(val) => setCfg(c => ({ ...c, schedule: val }))} ariaLabel="Frecuencia"
                  options={[{ value: 'off', label: 'Desactivado' }, { value: 'weekly', label: 'Cada semana' }, { value: 'biweekly', label: 'Cada 2 semanas' }]} />
              </div>
              <div>
                <label className="label">Día</label>
                <Select value={cfg.weekday} onChange={(val) => setCfg(c => ({ ...c, weekday: val }))} ariaLabel="Día"
                  options={WEEKDAYS.map((d, i) => ({ value: i, label: d }))} />
              </div>
              <div>
                <label className="label">Hora (Lima)</label>
                <Select value={cfg.hour} onChange={(val) => setCfg(c => ({ ...c, hour: val }))} ariaLabel="Hora" mono
                  options={[0, 1, 2, 3, 4, 5, 6].map(h => ({ value: h, label: `${String(h).padStart(2, '0')}:00` }))} />
              </div>
            </div>
          )}
          {cfg && (
            <CheckRow on={cfg.heal} onClick={() => setCfg(c => ({ ...c, heal: !c.heal }))}>
              Auto-reparación: si la base sigue lenta 10 minutos seguidos, reiniciar sola (máx. una vez cada 6 h)
            </CheckRow>
          )}
          <p className="sys-note">
            {r.nextText && cfg?.schedule !== 'off' ? <>Próximo reinicio programado: <b>{r.nextText}</b>. </> : null}
            Si la base va lenta 3 minutos te llega una notificación, aunque la auto-reparación esté apagada.
          </p>

          <div className="sys-actions">
            <button className="btn-ghost" onClick={() => setConfirm(true)} disabled={!r.available || r.restarting}>
              <RotateCcw size={14} /> {r.restarting ? 'Reiniciando…' : 'Reiniciar ahora'}
            </button>
            <button className="btn-primary" onClick={saveCfg} disabled={saving}>
              {saving ? <span className="spinner" /> : <Save size={14} />} Guardar horario
            </button>
          </div>

          {r.history.length > 0 && (<>
            <p className="section-cap" style={{ marginTop: 18 }}>Últimos reinicios</p>
            <ul className="sys-slow">
              {r.history.slice(0, 5).map((h, i) => (
                <li key={i}>
                  <span className="sys-slow-time">{fDateTime(h.at)}</span>
                  <span className="ellipsis" title={h.detail || ''}>{h.reason === 'manual' ? 'Manual' : h.reason === 'programado' ? 'Programado' : 'Automático (estaba lenta)'}</span>
                  {h.ok === false ? <b className="sys-bad-ink">Falló</b> : <b className="sys-ok-ink">OK</b>}
                </li>
              ))}
            </ul>
          </>)}
        </div>

        {/* Limpieza del historial */}
        {data.retention && (
          <div className="card sys-card anim-fade-up-3">
            <div className="card-head">
              <h2 className="sys-h2"><Eraser size={15} /> Limpieza del historial de códigos</h2>
              <span className="badge badge-green">Automática</span>
            </div>
            <p className="sys-text">Cada día a las 04:00 se borran solas las solicitudes de códigos antiguas para que el panel siga liviano. Los correos, usuarios y asignaciones <b>no se tocan</b>.</p>
            <div className="sys-form sys-form-1">
              <div>
                <label className="label">Conservar</label>
                <Select value={retMode || data.retention.mode} onChange={saveRet} ariaLabel="Qué conservar"
                  options={[{ value: 'previous', label: 'Mes actual y el anterior' }, { value: 'current', label: 'Solo el mes actual' }]} />
              </div>
            </div>
            <p className="sys-note">
              Ahora se conserva desde el <b>{fDayLong(data.retention.cutoff)}</b>.
              {data.retention.lastRun ? <> Última limpieza: {fDateTime(data.retention.lastRun)} ({data.retention.lastDeleted || 0} borrados).</> : null}
              {(retMode || data.retention.mode) === 'current' ? ' Con «Solo el mes actual», cada día 1 el historial empieza vacío.' : ''}
            </p>
            <div className="sys-actions">
              <button className="btn-ghost" onClick={() => setCleanAsk(true)}><Eraser size={14} /> Limpiar ahora</button>
            </div>
          </div>
        )}

        {/* Servidor */}
        <div className="card sys-card sys-server anim-fade-up-3">
          <div><span>Servidor encendido</span><b>{fUptime(data.server.uptime)}</b></div>
          <div><span>Memoria</span><b>{data.server.memoryMb} MB</b></div>
          <div><span>Región del servidor</span><b>{data.server.region || 'Railway'}</b></div>
          <div><span>Datos desde</span><b>{fDateTime(data.since)}</b></div>
        </div>
        <p className="sys-note sys-foot">
          <Info size={12} /> Las mediciones viven en la memoria del servidor: se reinician cada vez que se actualiza el backend. Se refresca sola cada 15 s.
        </p>
      </>)}

      {!data && error && <EmptyState icon={Activity} title="Sin datos" text="Revisa que el backend esté actualizado." />}

      {cleanAsk && data?.retention && (
        <ConfirmDialog tone="danger" title="¿Limpiar el historial ahora?" icon={Eraser}
          message={`Se borran las solicitudes de códigos anteriores al ${fDayLong(data.retention.cutoff)}. No se puede deshacer.`}
          confirmLabel="Limpiar" loading={cleaning} onConfirm={cleanNow} onCancel={() => setCleanAsk(false)} />
      )}

      {confirm && (
        <ConfirmDialog tone="warn" title="¿Reiniciar la base de datos ahora?" icon={RotateCcw}
          message="Durante 1–2 minutos el panel no podrá cargar datos. No se borra ni cambia nada."
          confirmLabel="Reiniciar" loading={restarting} onConfirm={restartNow} onCancel={() => setConfirm(false)} />
      )}
    </div>
  )
}
