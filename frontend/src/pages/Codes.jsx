import { useState, useEffect, useCallback, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import {
  KeyRound, Copy, Check, Mail, X, Clock, AlertTriangle, ExternalLink, ChevronLeft, ChevronRight,
  History, Inbox, Lock, Plane, Home, ShieldAlert, ChevronDown, ChevronUp, Link2, Users,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import PlatformIcon from '../components/PlatformIcon'
import { toast } from '../components/Toaster'
import { PageHeader, Notice, Modal } from '../components/ui'
import { daysLeft, timeAgo } from '../lib/dates'
import { typeIdsFor } from '../lib/platformTypes'
import Select from '../components/Select'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

// Tipos de correo ('any' solo admin; el resto se filtra según la plataforma)
const ALL_EMAIL_TYPES = [
  { id: 'any',     label: 'Cualquier correo',           icon: Inbox,       adminOnly: true  },
  { id: 'login',   label: 'Código de inicio de sesión', icon: KeyRound,    adminOnly: false },
  { id: 'reset',   label: 'Restablecer contraseña',     icon: Lock,        adminOnly: false },
  { id: 'travel',  label: 'Modo viaje',                 icon: Plane,       adminOnly: false },
  { id: 'home',    label: 'Actualizar hogar',           icon: Home,        adminOnly: false },
  { id: 'account', label: 'Código de 6 dígitos',        icon: ShieldAlert, adminOnly: false },
]

function getTypesForPlatform(platformName, isAdmin) {
  if (!platformName) return ALL_EMAIL_TYPES.filter(t => !t.adminOnly || isAdmin)
  const allowed = typeIdsFor(platformName)
  return ALL_EMAIL_TYPES.filter(t => (t.adminOnly && isAdmin) || allowed.includes(t.id))
}

// Espera automática: si el correo aún no llega, se vuelve a revisar cada 5 s durante 1 min
const POLL_MS    = 5000
const POLL_TOTAL = 60000
// Anti-spam: entre pulsaciones hay 5 s; más de 6 pulsaciones en 1 min bloquea el botón 15 s
const PRESS_GAP_MS   = 5000
const PRESS_MAX      = 6
const PRESS_WINDOW   = 60000
const LOCK_MS        = 15000
const LOCK_KEY       = 'sp_code_lock'
const readLock = () => { try { return Number(sessionStorage.getItem(LOCK_KEY)) || 0 } catch { return 0 } }
const saveLock = (until) => { try { sessionStorage.setItem(LOCK_KEY, String(until)) } catch { /* ignore */ } }
// Solo estos tipos traen un código para pegar; los de viaje/hogar/restablecer son enlaces
const AUTO_COPY_TYPES = ['login', 'account']

const isMobile = () => typeof window !== 'undefined' && window.matchMedia?.('(max-width: 768px)').matches

export default function Codes() {
  const { user }       = useAuth()
  const isAdmin        = user?.role === 'admin'
  const isDistribuidor = user?.role === 'distribuidor'

  const [emails,         setEmails]         = useState([])
  const [allPlatforms,   setAllPlatforms]   = useState([])
  const [emailId,        setEmailId]        = useState('')
  const [platformId,     setPlatformId]     = useState(null)
  const [emailType,      setEmailType]      = useState(isAdmin ? 'any' : 'login')
  const [platformFilter, setPlatformFilter] = useState('all')
  const [loading,        setLoading]        = useState(false)
  const [loadingEmails,  setLoadingEmails]  = useState(true)
  const [results,        setResults]        = useState([])
  const [activeIdx,      setActiveIdx]      = useState(0)
  const [fromCache,      setFromCache]      = useState(false)
  const [cachedAt,       setCachedAt]       = useState(null)
  const [history,        setHistory]        = useState([])
  const [error,          setError]          = useState('')
  const [copied,         setCopied]         = useState(false)
  const [expiryInfo,     setExpiryInfo]     = useState(null)
  const [showLinkModal,  setShowLinkModal]  = useState(false)
  const [showMail,       setShowMail]       = useState(true)
  const resultRef = useRef(null)
  const [waiting,  setWaiting]  = useState(null)   // { endsAt } mientras se espera el correo
  const [timedOut, setTimedOut] = useState(false)  // pasó el minuto sin correo nuevo
  const [now,      setNow]      = useState(Date.now())
  const pollRef  = useRef(null)
  const tickRef  = useRef(null)
  const runIdRef = useRef(0)                       // invalida esperas viejas
  const pressesRef = useRef([])                    // horas de las últimas pulsaciones
  const [lastPress, setLastPress] = useState(0)
  const [lockUntil, setLockUntil] = useState(readLock)
  const [showLock,  setShowLock]  = useState(false)
  const [concurrent, setConcurrent] = useState(null)   // { secondsAgo } si otra persona pidió lo mismo
  const location = useLocation()
  const navigate = useNavigate()

  const loadData = useCallback(async () => {
    setLoadingEmails(true); setError(''); setExpiryInfo(null)
    try {
      const pRes  = await fetch(`${API}/platforms`, { headers: authHeaders() })
      const pData = await pRes.json()
      if (Array.isArray(pData)) setAllPlatforms(pData)

      if (isDistribuidor) {
        const aRes = await fetch(`${API}/assignments/my`, { headers: authHeaders() })
        if (!aRes.ok) {
          const err = await aRes.json()
          if (aRes.status === 403) setExpiryInfo({ msg: err.message, isExpired: true, daysLeft: 0 })
          else setError(err.message || 'Error cargando correos')
          setLoadingEmails(false); return
        }
        try {
          const meRes  = await fetch(`${API}/auth/me`, { headers: authHeaders() })
          const meData = await meRes.json()
          if (meData.expires_at) {
            const dl = daysLeft(meData.expires_at)
            if (dl !== null && dl >= 0 && dl <= 5)
              setExpiryInfo({ msg: `Tu acceso vence en ${dl} día${dl !== 1 ? 's' : ''}. Contacta a tu proveedor.`, isExpired: false, daysLeft: dl })
          }
        } catch { /* ignore */ }

        const aData = await aRes.json()
        if (!Array.isArray(aData) || aData.length === 0) { setEmails([]); setLoadingEmails(false); return }

        // Un correo con todas sus plataformas disponibles (sin duplicar el correo)
        const emailMap = {}
        aData.filter(a => a.emails?.id && a.platform).forEach(a => {
          const id = a.emails.id
          if (!emailMap[id]) emailMap[id] = { id, email: a.emails.email, availablePlatforms: [] }
          if (!emailMap[id].availablePlatforms.find(p => p.id === a.platform.id)) {
            emailMap[id].availablePlatforms.push({ ...a.platform, expires_at: a.expires_at, allowed_types: a.allowed_types || null })
          }
        })
        setEmails(Object.values(emailMap))
      } else {
        const eRes  = await fetch(`${API}/emails`, { headers: authHeaders() })
        const eData = await eRes.json()
        if (Array.isArray(eData)) {
          const seen = new Set()
          setEmails(eData.filter(e => { if (seen.has(e.id)) return false; seen.add(e.id); return true }))
        }
      }
    } catch { setError('Error de conexión') }
    setLoadingEmails(false)
  }, [isAdmin, isDistribuidor])

  useEffect(() => { setEmailType(isAdmin ? 'any' : 'login'); loadData() }, [loadData])

  const platformsOf = (email) => isDistribuidor
    ? (email.availablePlatforms || [])
    : (email.vinculations || []).map(v => v.platforms).filter(Boolean)

  const allAvailablePlatforms = (() => {
    const seen = new Map()
    emails.forEach(email => platformsOf(email).forEach(p => { if (p?.id && !seen.has(p.id)) seen.set(p.id, p) }))
    return Array.from(seen.values())
  })()

  const filteredEmails = emails.filter(email => platformFilter === 'all' || platformsOf(email).some(p => p?.id === platformFilter))
  const selectedEmail  = filteredEmails.find(e => e.id === emailId) || emails.find(e => e.id === emailId)

  const linkedPlatforms = (() => {
    if (!selectedEmail) return []
    if (isDistribuidor) {
      const ps = selectedEmail.availablePlatforms || []
      return platformFilter === 'all' ? ps : ps.filter(p => p?.id === platformFilter)
    }
    const vins = selectedEmail.vinculations || []
    if (vins.length === 0) return allPlatforms
    const seen = new Set()
    return vins
      .filter(v => v.active !== false)
      .map(v => {
        const pid = v.platforms?.id || v.platform_id
        if (!pid || seen.has(pid)) return null
        seen.add(pid)
        const platform = allPlatforms.find(p => p.id === pid) || v.platforms
        if (!platform?.id) return null
        return { ...platform, expires_at: v.expires_at }
      })
      .filter(Boolean)
  })()

  // Aviso de vencimiento de la plataforma seleccionada
  const selectedLinkedPlatform = linkedPlatforms.find(p => p.id === platformId)
  const platformExpiryWarning = (() => {
    if (!selectedLinkedPlatform?.expires_at) return null
    const dl = daysLeft(selectedLinkedPlatform.expires_at)
    const name = selectedLinkedPlatform.name || 'esta plataforma'
    if (dl < 0)  return { msg: `El acceso a ${name} ha vencido.`, expired: true }
    if (dl <= 7) return { msg: `El acceso a ${name} vence en ${dl} día${dl !== 1 ? 's' : ''}.`, expired: false }
    return null
  })()

  // Tipos de correo según la plataforma (y, para distribuidores, según lo permitido)
  const selectedPlatformName = allPlatforms.find(p => p.id === platformId)?.name || ''
  const selectedPlatformData = isDistribuidor ? selectedEmail?.availablePlatforms?.find(p => p.id === platformId) : null
  const availableEmailTypes = (() => {
    const base = getTypesForPlatform(selectedPlatformName, isAdmin)
    if (!isDistribuidor || !selectedPlatformData?.allowed_types?.length) return base
    return base.filter(t => selectedPlatformData.allowed_types.includes(t.id))
  })()
  const typesToShow = platformId ? availableEmailTypes : ALL_EMAIL_TYPES.filter(t => !t.adminOnly || isAdmin)
  const effectiveEmailType = availableEmailTypes.find(t => t.id === emailType) ? emailType : (availableEmailTypes[0]?.id || 'login')

  const activeResult = results[activeIdx] || null

  const copy = () => {
    if (!activeResult?.code) return
    navigator.clipboard.writeText(activeResult.code).catch(() => {})
    setCopied(true); setTimeout(() => setCopied(false), 2500)
    toast('Código copiado')
  }

  const stopWaiting = () => {
    runIdRef.current++
    clearTimeout(pollRef.current); clearInterval(tickRef.current)
    setWaiting(null)
  }
  useEffect(() => () => { clearTimeout(pollRef.current); clearInterval(tickRef.current) }, [])

  // Muestra el resultado; si es un código de inicio de sesión nuevo, lo copia solo
  const showResults = (enriched, data, type) => {
    setResults(enriched)
    setActiveIdx(0)
    setFromCache(data.fromCache || false)
    setCachedAt(data.cachedAt || null)
    setConcurrent(!data.fromCache && enriched.length > 1 ? (data.concurrent || null) : null)
    setShowMail(!(isMobile() && enriched[0]?.code))   // en móvil, con código, el correo empieza plegado
    if (enriched.length > 0 && !data.fromCache && !isDistribuidor) {
      setHistory(h => [enriched[0], ...h.filter(x => x !== enriched[0])].slice(0, 8))
    }
    const first = enriched[0]
    if (enriched.length && !data.fromCache) announceArrival(first)
    if (first?.code && !data.fromCache && AUTO_COPY_TYPES.includes(type)) {
      navigator.clipboard?.writeText(first.code)
        .then(() => { setCopied(true); setTimeout(() => setCopied(false), 2500); toast('Código copiado automáticamente') })
        .catch(() => {})   // si el navegador no lo permite, queda el botón Copiar
    }
  }

  // Llegó un código: vibración corta en el celular y, si la pestaña está oculta, notificación
  const announceArrival = (r) => {
    try { navigator.vibrate?.([60, 40, 60]) } catch { /* ignore */ }
    if (typeof document !== 'undefined' && document.hidden && 'Notification' in window && Notification.permission === 'granted') {
      const body = r?.code ? `Tu código de ${r.platform}: ${r.code}` : `Llegó tu correo de ${r?.platform || 'la plataforma'}`
      navigator.serviceWorker?.getRegistration?.().then(reg => {
        if (reg) reg.showNotification('Tu código llegó', { body, icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', tag: 'sp-code', data: { url: '/app/codes' } })
        else new Notification('Tu código llegó', { body, icon: '/icons/icon-192.png' })
      }).catch(() => {})
    }
  }

  const lockFor = (ms) => {
    const until = Date.now() + ms
    setLockUntil(until); saveLock(until); setShowLock(true)
  }

  const fetchCode = async () => {
    if (!emailId || !platformId) return
    const t = Date.now()
    if (t < lockUntil) { setShowLock(true); return }
    if (t - lastPress < PRESS_GAP_MS) return
    pressesRef.current = [...pressesRef.current.filter(x => t - x < PRESS_WINDOW), t]
    if (pressesRef.current.length > PRESS_MAX) { pressesRef.current = []; stopWaiting(); setLoading(false); lockFor(LOCK_MS); return }
    setLastPress(t); setNow(t)
    stopWaiting()
    const runId = runIdRef.current
    const type  = effectiveEmailType
    const endsAt = Date.now() + POLL_TOTAL
    setLoading(true); setResults([]); setActiveIdx(0); setError(''); setTimedOut(false)
    setFromCache(false); setCachedAt(null); setConcurrent(null)
    if (isMobile()) setTimeout(() => resultRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50)

    const platform  = allPlatforms.find(p => p.id === platformId)
    const emailAddr = emails.find(e => e.id === emailId)

    const attempt = async (n) => {
      if (runId !== runIdRef.current) return
      try {
        const res  = await fetch(`${API}/codes/fetch`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ emailId, platformId, emailType: type, retry: n }),
        })
        const data = await res.json()
        if (runId !== runIdRef.current) return
        if (res.status === 429) { stopWaiting(); setLoading(false); lockFor((data.retryAfter || 15) * 1000); return }
        if (!res.ok) { setError(data.message || 'Error al obtener el código'); stopWaiting(); setLoading(false); return }

        const enriched = (data.results || []).map(r => ({ ...r, platformColor: platform?.color, emailAddr: emailAddr?.email }))
        const isNew = enriched.length > 0 && !data.fromCache

        if (isNew) { stopWaiting(); setLoading(false); showResults(enriched, data, type); return }

        // Aún no llega el correo → esperar y volver a revisar
        if (Date.now() + POLL_MS <= endsAt) {
          if (n === 0) {
            setNow(Date.now()); setWaiting({ endsAt })
            tickRef.current = setInterval(() => setNow(Date.now()), 1000)
          }
          pollRef.current = setTimeout(() => attempt(n + 1), POLL_MS)
          return
        }

        // Pasó el minuto: se muestra lo último que haya (si hay) y se permite reintentar
        stopWaiting(); setLoading(false); setTimedOut(true)
        if (enriched.length) showResults(enriched, data, type)
      } catch {
        if (runId !== runIdRef.current) return
        setError('Error de conexión con el servidor'); stopWaiting(); setLoading(false)
      }
    }
    attempt(0)
  }

  const cancelWaiting = () => { stopWaiting(); setLoading(false); setTimedOut(false) }
  const secondsLeft = waiting ? Math.max(0, Math.ceil((waiting.endsAt - now) / 1000)) : 0
  const lockLeft    = Math.max(0, Math.ceil((lockUntil - now) / 1000))
  const gapLeft     = Math.max(0, Math.ceil((lastPress + PRESS_GAP_MS - now) / 1000))

  // Reloj de 1 s solo mientras hay una cuenta regresiva (pausa o bloqueo) y no hay espera activa
  useEffect(() => {
    if (waiting || (lockLeft === 0 && gapLeft === 0)) return
    const id = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(id)
  }, [waiting, lockLeft > 0, gapLeft > 0])
  useEffect(() => { if (showLock && lockLeft === 0) setShowLock(false) }, [showLock, lockLeft])

  // Llegada desde un acceso directo (Inicio → plataforma → correo): preselecciona correo y plataforma
  useEffect(() => {
    const pre = location.state
    if (loadingEmails || !pre?.emailId) return
    if (emails.some(e => e.id === pre.emailId)) {
      setPlatformFilter('all'); setEmailId(pre.emailId); setPlatformId(pre.platformId || null); setResults([])
    }
    navigate(location.pathname, { replace: true, state: null })
  }, [loadingEmails])

  useEffect(() => {
    if (emailId && !filteredEmails.find(e => e.id === emailId)) {
      setEmailId(''); setPlatformId(null); setResults([])
    }
  }, [platformFilter])

  const clearResult = () => { setResults([]); setActiveIdx(0); setFromCache(false); setTimedOut(false) }

  return (
    <div style={{ maxWidth: 980 }}>
      <PageHeader
        help="codes"
        eyebrow={[isDistribuidor ? 'Distribuidor' : 'Herramienta', 'Códigos']}
        title={isDistribuidor ? 'Mis códigos' : 'Obtener código'}
        subtitle={isDistribuidor ? 'Solo ves los correos que tu proveedor te ha asignado' : undefined}
      />

      {/* Expiración del acceso del distribuidor */}
      {expiryInfo && (
        <Notice tone={expiryInfo.isExpired ? 'danger' : 'warn'} icon={expiryInfo.isExpired ? AlertTriangle : Clock}
          title={expiryInfo.isExpired ? 'Acceso expirado' : 'Acceso próximo a vencer'}
          onClose={expiryInfo.isExpired ? undefined : () => setExpiryInfo(null)} style={{ marginBottom: 16 }}>
          {expiryInfo.msg}
        </Notice>
      )}

      {/* Vencimiento de la plataforma seleccionada */}
      {platformExpiryWarning && (
        <Notice tone={platformExpiryWarning.expired ? 'danger' : 'warn'} icon={platformExpiryWarning.expired ? AlertTriangle : Clock}
          title={platformExpiryWarning.expired ? 'Acceso vencido' : 'Por vencer'} style={{ marginBottom: 16 }}>
          {platformExpiryWarning.msg}
        </Notice>
      )}

      {/* Filtro por plataforma */}
      {!loadingEmails && allAvailablePlatforms.length > 1 && (
        <div className="scroll-row anim-fade-up-1">
          <button onClick={() => setPlatformFilter('all')} className={`platform-chip${platformFilter === 'all' ? ' active' : ''}`} style={{ paddingLeft: 12 }}>
            Todas <span className="count-pill">{emails.length}</span>
          </button>
          {allAvailablePlatforms.map(p => {
            const count  = emails.filter(e => platformsOf(e).some(pl => pl?.id === p.id)).length
            const active = platformFilter === p.id
            return (
              <button key={p.id} onClick={() => setPlatformFilter(active ? 'all' : p.id)} className={`platform-chip${active ? ' active' : ''}`}>
                <PlatformIcon name={p.name} color={p.color} size={20} radius={6} /> {p.name} <span className="count-pill">{count}</span>
              </button>
            )
          })}
        </div>
      )}

      <div className="codes-layout">
        {/* ── Panel izquierdo ─────────────────────────── */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
          <div className="card anim-fade-up-1" style={{ padding: 20, display: 'flex', flexDirection: 'column', gap: 18 }} data-tour="codes-form">

            {/* Paso 1 · correo */}
            <div>
              <label className="label step-label"><span className="step-n">1</span> Correo</label>
              {loadingEmails ? (
                <div className="well-msg" style={{ display: 'flex', alignItems: 'center', gap: 10, textAlign: 'left' }}>
                  <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} /> Cargando correos...
                </div>
              ) : filteredEmails.length === 0 ? (
                <Notice tone="warn">
                  {emails.length === 0
                    ? isDistribuidor ? 'Tu proveedor aún no te ha asignado correos.' : 'No hay correos registrados.'
                    : 'Sin correos para esta plataforma.'}
                </Notice>
              ) : (
                <Select value={emailId} ariaLabel="Correo" placeholder="Selecciona un correo"
                  onChange={v => { setEmailId(v); setPlatformId(null); setResults([]) }}
                  options={filteredEmails.map(e => ({ value: e.id, label: e.email, sub: e.availablePlatforms?.length ? e.availablePlatforms.map(p => p.name).join(' · ') : (e.vinculations || []).map(v => v.platforms?.name).filter(Boolean).join(' · ') || undefined }))} />
              )}
            </div>

            {/* Paso 2 · plataforma */}
            <div>
              <label className="label step-label"><span className="step-n">2</span> Plataforma</label>
              {!emailId ? (
                <p className="hint" style={{ margin: 0 }}>Selecciona un correo primero.</p>
              ) : linkedPlatforms.length === 0 ? (
                <p className="hint" style={{ margin: 0 }}>Sin plataformas vinculadas.</p>
              ) : (
                <div className="plat-grid">
                  {linkedPlatforms.map(p => (
                    <button key={p.id} onClick={() => { setPlatformId(p.id); setResults([]) }} className={`plat-key${platformId === p.id ? ' on' : ''}`}>
                      <PlatformIcon name={p.name} color={p.color} size={28} />
                      <span className="ellipsis">{p.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Paso 3 · tipo */}
            <div>
              <label className="label step-label"><span className="step-n">3</span> Tipo de correo</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {typesToShow.map(t => {
                  const Icon = t.icon
                  const on = (platformId ? effectiveEmailType : emailType) === t.id
                  return (
                    <button key={t.id} onClick={() => setEmailType(t.id)} className={`select-row${on ? ' on' : ''}`}>
                      <Icon size={15} style={{ opacity: on ? 1 : 0.55, flexShrink: 0 }} />
                      <span style={{ flex: 1 }}>{t.label}</span>
                    </button>
                  )
                })}
              </div>
            </div>

            {error && <Notice tone="danger">{error}</Notice>}

            <button className="btn-primary" onClick={fetchCode} data-tour="codes-fetch"
              disabled={!emailId || !platformId || (loading && !waiting) || gapLeft > 0 || lockLeft > 0 || loadingEmails || expiryInfo?.isExpired || platformExpiryWarning?.expired}
              style={{ width: '100%', padding: 14, fontSize: '0.92rem' }}>
              {lockLeft > 0 ? <><Lock size={16} /> Espera {lockLeft}s</>
                : loading && !waiting ? <><span className="spinner" /> Revisando bandeja...</>
                : waiting && gapLeft > 0 ? <><span className="spinner" /> Esperando correo · {secondsLeft}s</>
                : waiting ? <><KeyRound size={17} /> Buscar ahora</>
                : gapLeft > 0 ? <><Clock size={16} /> Un momento… ({gapLeft}s)</>
                : <><KeyRound size={17} /> {timedOut ? 'Buscar de nuevo' : 'Obtener código'}</>}
            </button>
            {gapLeft > 0 && !waiting && lockLeft === 0 && (
              <p className="hint" style={{ margin: '-4px 0 0', textAlign: 'center' }}>Esperamos unos segundos entre pedidos para no saturar el sistema.</p>
            )}
          </div>

          {/* Historial (admin / proveedor) */}
          {history.length > 0 && !isDistribuidor && (
            <div className="card" style={{ padding: 18 }}>
              <p className="section-cap" style={{ display: 'flex', alignItems: 'center', gap: 6 }}><History size={12} /> Historial reciente</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {history.map((item, i) => (
                  <button key={i} onClick={() => { setResults([item]); setActiveIdx(0); setFromCache(false) }} className={`select-row${activeResult === item ? ' on' : ''}`} style={{ padding: '8px 10px' }}>
                    <PlatformIcon name={item.platform} color={item.platformColor} size={20} radius={6} />
                    <span className="ellipsis" style={{ flex: 1, fontSize: '0.78rem' }}>{item.platform}</span>
                    {item.code && <span className="mono" style={{ fontSize: '0.76rem', color: 'var(--violet-light)', fontWeight: 700 }}>{item.code}</span>}
                    <span style={{ fontSize: '0.64rem', color: 'var(--text-muted)', flexShrink: 0 }}>{item.receivedAt}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* ── Panel derecho: resultado ────────────────── */}
        <div ref={resultRef} className="card anim-fade-up-2 result-panel">

          {results.length === 0 && !loading && (
            <div className="result-empty">
              <div className="empty-icon"><Inbox size={26} /></div>
              <p style={{ fontWeight: 700, color: 'var(--text-secondary)', margin: 0 }}>Tu código aparecerá aquí</p>
              <p className="hint" style={{ margin: 0, textAlign: 'center' }}>Elige correo, plataforma y tipo, y pulsa «Obtener código».</p>
            </div>
          )}

          {loading && (
            <div className="result-empty">
              <div className="scan-ring"><Mail size={20} /></div>
              {waiting ? (
                <>
                  <p style={{ fontSize: '0.9rem', color: 'var(--text-primary)', fontWeight: 700, margin: 0 }}>Esperando tu correo…</p>
                  <p className="hint" style={{ margin: 0, textAlign: 'center' }}>Revisamos cada 5 s por {secondsLeft}s más. No hace falta volver a pulsar.</p>
                  <div className="wait-bar"><span style={{ width: `${100 - (secondsLeft / 60) * 100}%` }} /></div>
                  <button className="btn-ghost btn-sm" onClick={cancelWaiting}>Cancelar</button>
                </>
              ) : (
                <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>Revisando bandeja de entrada...</p>
              )}
            </div>
          )}

          {timedOut && !loading && (
            <div className="timeout-bar">
              <Clock size={14} /> <span>No llegó un correo nuevo en 1 minuto. {results.length ? 'Te mostramos el último recibido.' : ''} Puedes volver a intentarlo.</span>
            </div>
          )}

          {results.length > 0 && !loading && activeResult && (
            <>
              {fromCache && cachedAt && !isDistribuidor && (
                <div className="cache-bar">
                  <History size={13} /> No hay correos nuevos — mostrando el último obtenido ({timeAgo(cachedAt, true)})
                </div>
              )}

              {concurrent && (
                <div className="concurrent-bar" role="status">
                  <Users size={14} />
                  <span>
                    <b>Otra persona pidió un código de esta cuenta casi al mismo tiempo.</b> Puede que el primero no sea el tuyo:
                    si no funciona, prueba con los otros ({results.length}) en orden, del más reciente al más antiguo.
                  </span>
                </div>
              )}

              {/* Cabecera del correo */}
              <div className="result-head">
                <PlatformIcon name={activeResult.platform} color={activeResult.platformColor} size={36} />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <p className="ellipsis" style={{ margin: 0, fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-primary)' }}>{activeResult.subject}</p>
                  <p className="mono ellipsis" style={{ margin: '2px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>De: {activeResult.from} · {activeResult.receivedAt}</p>
                </div>
                <button onClick={clearResult} className="modal-x" aria-label="Cerrar resultado"><X size={16} /></button>
              </div>

              {/* Código protagonista */}
              <div className="result-hero">
                {activeResult.code ? (
                  <div className="code-well anim-pop">
                    <p className="section-cap" style={{ textAlign: 'center', marginBottom: 6 }}>Tu código</p>
                    <div className="code-display" style={{ letterSpacing: '0.18em' }}>{activeResult.code}</div>
                    <button onClick={copy} className={`btn-primary copy-btn${copied ? ' done' : ''}`}>
                      {copied ? <><Check size={16} /> Copiado</> : <><Copy size={16} /> Copiar código</>}
                    </button>
                  </div>
                ) : activeResult.mainLink ? (
                  <div className="link-well anim-pop">
                    <span className="link-well-ic"><Link2 size={20} /></span>
                    <div style={{ minWidth: 0 }}>
                      <p className="link-well-t">Este correo trae un enlace</p>
                      <p className="link-well-d">Ábrelo para confirmar (hogar, viaje o cambio de contraseña).</p>
                    </div>
                    <button onClick={() => setShowLinkModal(true)} className="btn-primary link-well-btn">
                      <ExternalLink size={15} /> Abrir enlace
                    </button>
                  </div>
                ) : (
                  <div className="well-msg">Este correo no trae código ni enlace. Revísalo completo aquí abajo.</div>
                )}

                {/* Navegación entre correos encontrados */}
                {results.length > 1 && (
                  <div className="result-nav">
                    <button className="btn-ghost btn-icon" style={{ width: 32, height: 32 }} onClick={() => setActiveIdx(i => Math.max(0, i - 1))} disabled={activeIdx === 0} aria-label="Anterior"><ChevronLeft size={14} /></button>
                    <div className="scroll-row" style={{ flex: 1, margin: 0 }}>
                      {results.map((r, i) => (
                        <button key={i} onClick={() => setActiveIdx(i)} className={`chip${i === activeIdx ? ' active' : ''}`} style={{ flexShrink: 0 }}>
                          {r.code ? <span className="mono" style={{ fontWeight: 800 }}>{r.code}</span> : r.mainLink ? <><Link2 size={11} /> Enlace</> : `Correo ${i + 1}`}
                          <span style={{ fontSize: '0.6rem', color: 'var(--text-muted)' }}>{r.receivedAt}</span>
                        </button>
                      ))}
                    </div>
                    <button className="btn-ghost btn-icon" style={{ width: 32, height: 32 }} onClick={() => setActiveIdx(i => Math.min(results.length - 1, i + 1))} disabled={activeIdx === results.length - 1} aria-label="Siguiente"><ChevronRight size={14} /></button>
                  </div>
                )}

                {/* Acciones secundarias en una sola fila */}
                <div className="result-actions">
                  {activeResult.code && activeResult.mainLink && (
                    <button onClick={() => setShowLinkModal(true)} className="ra-btn">
                      <ExternalLink size={14} /> Abrir enlace
                    </button>
                  )}
                  <button className={`ra-btn${showMail ? ' on' : ''}`} onClick={() => setShowMail(s => !s)} aria-expanded={showMail}>
                    <Mail size={14} /> {showMail ? 'Ocultar correo' : 'Ver correo completo'}
                    {showMail ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
                  </button>
                </div>
              </div>

              {showMail && (
                <div className="mail-frame">
                  <iframe key={activeIdx} srcDoc={activeResult.html} title="Vista del correo"
                    sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms" />
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modal: abrir enlace (advertencia de sesión) */}
      {showLock && lockLeft > 0 && (
        <Modal icon={Lock} iconTone="warn" title="Un momento, por favor" subtitle={`Podrás volver a pedir un código en ${lockLeft} s`}
          onClose={() => setShowLock(false)}
          footer={<button className="btn-primary" onClick={() => setShowLock(false)}>Entendido</button>}>
          <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            Pulsaste el botón muchas veces seguidas, así que lo pausamos unos segundos para no saturar el servicio.
          </p>
          <p style={{ margin: 0, fontSize: '0.86rem', lineHeight: 1.6, color: 'var(--text-secondary)' }}>
            No hace falta insistir: después de pulsar una vez, <b>el panel revisa solo cada 5 segundos</b> durante 1 minuto y te muestra el código apenas llegue.
          </p>
        </Modal>
      )}

      {showLinkModal && activeResult?.mainLink && (
        <Modal title="Abrir enlace" subtitle="Lee esto antes de continuar" icon={ExternalLink} iconTone="warn" width={460} onClose={() => setShowLinkModal(false)}
          footer={<>
            <button className="btn-ghost" onClick={() => setShowLinkModal(false)}>Cancelar</button>
            <button className="btn-ghost" onClick={() => { window.open(activeResult.mainLink, '_blank', 'noopener,noreferrer'); setShowLinkModal(false) }}>
              <ExternalLink size={14} /> Abrir de todas formas
            </button>
            <button className="btn-primary" onClick={() => { navigator.clipboard.writeText(activeResult.mainLink).catch(() => {}); setShowLinkModal(false); toast('Enlace copiado') }}>
              <Copy size={14} /> Copiar enlace
            </button>
          </>}>
          <div className="kv-row" style={{ flexDirection: 'column', alignItems: 'flex-start', gap: 3 }}>
            <span>Este enlace pertenece al correo</span>
            <strong className="mono" style={{ color: 'var(--violet-light)' }}>{activeResult.emailAddr || emails.find(e => e.id === emailId)?.email || ''}</strong>
          </div>
          <Notice tone="warn" title="Cierra sesión antes de abrirlo">
            Si tienes una cuenta propia de <strong>{activeResult.platform}</strong> abierta en el navegador, el enlace se aplicará a esa cuenta y no a la correcta.
            Ábrelo en una <strong>ventana de incógnito</strong> o cierra sesión primero.
          </Notice>
          <div className="well-msg" style={{ textAlign: 'left' }}>
            <p className="section-cap" style={{ marginBottom: 4 }}>Enlace</p>
            <p className="mono" style={{ margin: 0, fontSize: '0.68rem', wordBreak: 'break-all', lineHeight: 1.45 }}>{activeResult.mainLink}</p>
          </div>
        </Modal>
      )}
    </div>
  )
}
