import { useState, useEffect, useCallback } from 'react'
import { KeyRound, Copy, Check, Mail, ChevronDown, X, Clock, AlertTriangle, Filter, ExternalLink, ChevronLeft, ChevronRight, History } from 'lucide-react'
import { useAuth } from '../context/useAuth'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function token() { return localStorage.getItem('sp_token') }
function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token()}` }
}
function daysLeft(iso) {
  if (!iso) return null
  return Math.ceil((new Date(iso) - new Date()) / 86400000)
}
function timeAgo(iso) {
  if (!iso) return ''
  const diff = Math.floor((Date.now() - new Date(iso)) / 1000)
  if (diff < 60)    return 'hace un momento'
  if (diff < 3600)  return `hace ${Math.floor(diff / 60)} min`
  if (diff < 86400) return `hace ${Math.floor(diff / 3600)} h`
  return `hace ${Math.floor(diff / 86400)} días`
}

const IconInbox = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11L2 12v6a2 2 0 002 2h16a2 2 0 002-2v-6l-3.45-6.89A2 2 0 0016.76 4H7.24a2 2 0 00-1.79 1.11z"/></svg>
const IconKey   = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 2l-2 2m-7.61 7.61a5.5 5.5 0 11-7.778 7.778 5.5 5.5 0 017.777-7.777zm0 0L15.5 7.5m0 0l3 3L22 7l-3-3m-3.5 3.5L19 4"/></svg>
const IconLock  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"/><path d="M7 11V7a5 5 0 0110 0v4"/></svg>
const IconPlane = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
const IconHome  = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M3 9l9-7 9 7v11a2 2 0 01-2 2H5a2 2 0 01-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>

// Tipos de correo disponibles por plataforma
// 'any' solo para admin. El resto se filtra según la plataforma seleccionada.
const IconShield = () => <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>

const ALL_EMAIL_TYPES = [
  { id: 'any',     label: 'Cualquier correo',            icon: <IconInbox />,  adminOnly: true  },
  { id: 'login',   label: 'Código de inicio de sesión',  icon: <IconKey />,    adminOnly: false },
  { id: 'reset',   label: 'Restablecer contraseña',      icon: <IconLock />,   adminOnly: false },
  { id: 'travel',  label: 'Modo viaje',                  icon: <IconPlane />,  adminOnly: false },
  { id: 'home',    label: 'Actualizar hogar',            icon: <IconHome />,   adminOnly: false },
  { id: 'account', label: 'Código de 6 dígitos',      icon: <IconShield />, adminOnly: false },
]

// Qué tipos muestra cada plataforma (por nombre lowercase)
// 'any' siempre disponible para admin independientemente
const PLATFORM_EMAIL_TYPES = {
  'netflix':      ['login', 'reset', 'travel', 'home', 'account'],
  'disney+':      ['login', 'travel'],
  'hbo max':      ['login', 'reset'],
  'crunchyroll':  ['login', 'reset'],
  'amazon prime': ['login', 'reset'],
  'chatgpt':      ['login'],
  'openai':       ['login'],
  'universal plus': ['login', 'reset'],
  'universal':    ['login', 'reset'],
  'spotify':      ['login', 'reset'],
  'paramount+':   ['login', 'reset'],
  // default para plataformas no configuradas: mostrar login y reset
  '_default':     ['login', 'reset'],
}

function getTypesForPlatform(platformName, isAdmin) {
  if (!platformName) return ALL_EMAIL_TYPES.filter(t => !t.adminOnly || isAdmin)
  const name    = platformName.toLowerCase().trim()
  const allowed = PLATFORM_EMAIL_TYPES[name] || PLATFORM_EMAIL_TYPES['_default']
  return ALL_EMAIL_TYPES.filter(t => (t.adminOnly && isAdmin) || allowed.includes(t.id))
}

export default function Codes() {
  const { user }       = useAuth()
  const isAdmin        = user?.role === 'admin'
  const isDistribuidor = user?.role === 'distribuidor'

  const emailTypes = ALL_EMAIL_TYPES.filter(t => !t.adminOnly || isAdmin) // fallback inicial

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

        // Nuevo modelo: agrupar por correo, cada asignación tiene una sola plataforma
        // Resultado: un correo con todas sus plataformas disponibles (sin duplicar el correo)
        const emailMap = {}
        aData.filter(a => a.emails?.id && a.platform).forEach(a => {
          const id = a.emails.id
          if (!emailMap[id]) emailMap[id] = { id, email: a.emails.email, availablePlatforms: [] }
          // Guardar plataforma con su expires_at y allowed_types para filtrar tipos
          if (!emailMap[id].availablePlatforms.find(p => p.id === a.platform.id)) {
            emailMap[id].availablePlatforms.push({
              ...a.platform,
              expires_at:    a.expires_at,
              allowed_types: a.allowed_types || null,
            })
          }
        })
        setEmails(Object.values(emailMap))
      } else {
        const eRes  = await fetch(`${API}/emails`, { headers: authHeaders() })
        const eData = await eRes.json()
        if (Array.isArray(eData)) {
          // Deduplicar por id por si el backend devuelve filas repetidas
          const seen = new Set()
          setEmails(eData.filter(e => { if (seen.has(e.id)) return false; seen.add(e.id); return true }))
        }
      }
    } catch { setError('Error de conexión') }
    setLoadingEmails(false)
  }, [isAdmin, isDistribuidor])

  useEffect(() => { setEmailType(isAdmin ? 'any' : 'login'); loadData() }, [loadData])

  const allAvailablePlatforms = (() => {
    const seen = new Map()
    emails.forEach(email => {
      const platforms = isDistribuidor
        ? (email.availablePlatforms || [])
        : (email.vinculations || []).map(v => v.platforms).filter(Boolean)
      platforms.forEach(p => { if (p?.id && !seen.has(p.id)) seen.set(p.id, p) })
    })
    return Array.from(seen.values())
  })()

  const filteredEmails = emails.filter(email => {
    if (platformFilter === 'all') return true
    const platforms = isDistribuidor
      ? (email.availablePlatforms || [])
      : (email.vinculations || []).map(v => v.platforms).filter(Boolean)
    return platforms.some(p => p?.id === platformFilter)
  })

  const selectedEmail = filteredEmails.find(e => e.id === emailId) || emails.find(e => e.id === emailId)

  const linkedPlatforms = (() => {
    if (!selectedEmail) return []
    if (isDistribuidor) {
      const ps = selectedEmail.availablePlatforms || []
      return platformFilter === 'all' ? ps : ps.filter(p => p?.id === platformFilter)
    }
    // Admin/proveedor: extraer plataformas de vinculations con expires_at
    const vins = selectedEmail.vinculations || []
    if (vins.length === 0) return allPlatforms
    const seen = new Set()
    return vins
      .filter(v => v.active !== false)
      .map(v => {
        // v.platforms puede ser objeto { id, name, color } o null
        const pid = v.platforms?.id || v.platform_id
        if (!pid || seen.has(pid)) return null
        seen.add(pid)
        const platform = allPlatforms.find(p => p.id === pid) || v.platforms
        if (!platform?.id) return null
        return { ...platform, expires_at: v.expires_at }
      })
      .filter(Boolean)
  })()

  // Aviso de vencimiento de la plataforma seleccionada — para todos los roles
  const selectedLinkedPlatform = linkedPlatforms.find(p => p.id === platformId)
  const platformExpiryWarning = (() => {
    if (!selectedLinkedPlatform?.expires_at) return null
    const dl = Math.ceil((new Date(selectedLinkedPlatform.expires_at) - new Date()) / 86400000)
    const name = selectedLinkedPlatform.name || 'esta plataforma'
    if (dl < 0)  return { msg: `El acceso a ${name} ha vencido.`, expired: true, dl }
    if (dl <= 7) return { msg: `El acceso a ${name} vence en ${dl} día${dl !== 1 ? 's' : ''}.`, expired: false, dl }
    return null
  })()

  // Tipos de correo filtrados según la plataforma seleccionada
  const selectedPlatformName = allPlatforms.find(p => p.id === platformId)?.name || ''
  const selectedPlatformData = isDistribuidor
    ? selectedEmail?.availablePlatforms?.find(p => p.id === platformId)
    : null

  // Para distribuidores: filtrar por allowed_types de su asignación
  const availableEmailTypes = (() => {
    const base = getTypesForPlatform(selectedPlatformName, isAdmin)
    if (!isDistribuidor || !selectedPlatformData?.allowed_types?.length) return base
    return base.filter(t => selectedPlatformData.allowed_types.includes(t.id))
  })()

  // Si el tipo actual no está disponible para la plataforma seleccionada, usar el primero disponible
  const effectiveEmailType = availableEmailTypes.find(t => t.id === emailType)
    ? emailType
    : (availableEmailTypes[0]?.id || 'login')

  const copy = () => {
    const result = results[activeIdx]
    if (!result?.code) return
    navigator.clipboard.writeText(result.code)
    setCopied(true); setTimeout(() => setCopied(false), 2500)
  }

  const [showLinkModal, setShowLinkModal] = useState(false)

  const openLink = () => {
    const result = results[activeIdx]
    if (!result?.mainLink) return
    setShowLinkModal(true)
  }

  const fetchCode = async () => {
    if (!emailId || !platformId) return
    setLoading(true); setResults([]); setActiveIdx(0); setError('')
    setFromCache(false); setCachedAt(null)
    try {
      const res  = await fetch(`${API}/codes/fetch`, {
        method: 'POST', headers: authHeaders(),
        body: JSON.stringify({ emailId, platformId, emailType: effectiveEmailType }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al obtener el código'); setLoading(false); return }

      const platform  = allPlatforms.find(p => p.id === platformId)
      const emailAddr = emails.find(e => e.id === emailId)
      const enriched  = (data.results || []).map(r => ({ ...r, platformColor: platform?.color, emailAddr: emailAddr?.email }))

      setResults(enriched)
      setActiveIdx(0)
      setFromCache(data.fromCache || false)
      setCachedAt(data.cachedAt || null)

      if (enriched.length > 0 && !data.fromCache && !isDistribuidor) {
        setHistory(h => [enriched[0], ...h.filter(x => x !== enriched[0])].slice(0, 8))
      }
    } catch { setError('Error de conexión con el servidor') }
    setLoading(false)
  }

  useEffect(() => {
    if (emailId && !filteredEmails.find(e => e.id === emailId)) {
      setEmailId(''); setPlatformId(null); setResults([])
    }
  }, [platformFilter])

  const activeResult = results[activeIdx] || null

  return (
    <div style={{ maxWidth: 960 }}>

      {/* Header */}
      <div className="anim-fade-up" style={{ marginBottom: 28 }}>
        <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.1em' }}>
          {isDistribuidor ? 'DISTRIBUIDOR' : 'HERRAMIENTA'} · CÓDIGOS
        </p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>
          {isDistribuidor ? 'Mis códigos' : 'Obtener código'}
        </h1>
        {isDistribuidor && (
          <p style={{ margin: '4px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Solo ves los correos que tu proveedor te ha asignado</p>
        )}
      </div>

      {/* Banner expiración de acceso (código de invite) */}
      {expiryInfo && (
        <div style={{ background: expiryInfo.isExpired ? 'var(--color-danger-bg)' : 'var(--color-warn-bg)', border: `1px solid ${expiryInfo.isExpired ? 'var(--color-danger-border)' : 'var(--color-warn-border)'}`, borderRadius: 14, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          {expiryInfo.isExpired ? <AlertTriangle size={18} color="var(--color-danger)" style={{ flexShrink: 0 }} /> : <Clock size={18} color="var(--color-warn)" style={{ flexShrink: 0 }} />}
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.84rem', color: expiryInfo.isExpired ? 'var(--color-danger)' : 'var(--color-warn)' }}>
              {expiryInfo.isExpired ? 'Acceso expirado' : '⏳ Acceso próximo a vencer'}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>{expiryInfo.msg}</p>
          </div>
          {!expiryInfo.isExpired && <button onClick={() => setExpiryInfo(null)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 4 }}><X size={14} /></button>}
        </div>
      )}

      {/* Banner vencimiento de plataforma seleccionada */}
      {platformExpiryWarning && (
        <div style={{ background: platformExpiryWarning.expired ? 'var(--color-danger-bg)' : 'var(--color-warn-bg)', border: `1px solid ${platformExpiryWarning.expired ? 'var(--color-danger-border)' : 'var(--color-warn-border)'}`, borderRadius: 14, padding: '14px 18px', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 12 }}>
          {platformExpiryWarning.expired
            ? <AlertTriangle size={18} color="var(--color-danger)" style={{ flexShrink: 0 }} />
            : <Clock size={18} color="var(--color-warn)" style={{ flexShrink: 0 }} />}
          <div style={{ flex: 1 }}>
            <p style={{ margin: 0, fontWeight: 700, fontSize: '0.84rem', color: platformExpiryWarning.expired ? 'var(--color-danger)' : 'var(--color-warn)' }}>
              {platformExpiryWarning.expired ? '⚠ Acceso vencido' : '⏳ Por vencer'}
            </p>
            <p style={{ margin: '2px 0 0', fontSize: '0.76rem', color: 'var(--text-muted)' }}>{platformExpiryWarning.msg}</p>
          </div>
        </div>
      )}

      {/* Filtro plataforma */}
      {!loadingEmails && allAvailablePlatforms.length > 1 && (
        <div className="anim-fade-up-1" style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap', alignItems: 'center' }}>
          <Filter size={13} color="var(--text-muted)" />
          <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', fontWeight: 600 }}>Plataforma:</span>
          <button onClick={() => setPlatformFilter('all')}
            style={{ padding: '6px 13px', borderRadius: 20, border: `1px solid ${platformFilter === 'all' ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: platformFilter === 'all' ? 'rgba(124,58,237,0.12)' : 'transparent', color: platformFilter === 'all' ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.73rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
            Todas ({emails.length})
          </button>
          {allAvailablePlatforms.map(p => {
            const count  = emails.filter(e => {
              const plats = isDistribuidor ? (e.availablePlatforms || []) : (e.vinculations || []).map(v => v.platforms).filter(Boolean)
              return plats.some(pl => pl?.id === p.id)
            }).length
            const active = platformFilter === p.id
            return (
              <button key={p.id} onClick={() => setPlatformFilter(active ? 'all' : p.id)}
                style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: '6px 13px', borderRadius: 20, border: `1px solid ${active ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: active ? 'rgba(124,58,237,0.12)' : 'transparent', color: active ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.73rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                <div style={{ width: 7, height: 7, borderRadius: 2, background: p.color }} />
                {p.name}
                <span style={{ padding: '1px 5px', borderRadius: 10, background: active ? 'rgba(124,58,237,0.2)' : 'rgba(255,255,255,0.06)', fontSize: '0.6rem', fontWeight: 700 }}>{count}</span>
              </button>
            )
          })}
        </div>
      )}

      {/* Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'min(340px, 100%) 1fr', gap: 20, alignItems: 'start' }} className="codes-grid">

        {/* Panel izquierdo */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
          <div className="card anim-fade-up-1" style={{ padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>

            {/* Correo */}
            <div>
              <label className="label">Correo electrónico</label>
              {loadingEmails ? (
                <div style={{ padding: '13px 18px', borderRadius: 14, background: 'var(--input-bg)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="spinner" style={{ width: 14, height: 14, borderWidth: 2 }} />
                  <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Cargando correos...</span>
                </div>
              ) : filteredEmails.length === 0 ? (
                <div style={{ padding: '13px 18px', borderRadius: 14, background: 'rgba(239,68,68,0.06)', border: '1px solid rgba(239,68,68,0.15)', fontSize: '0.82rem', color: '#fca5a5' }}>
                  {emails.length === 0
                    ? isDistribuidor ? 'Tu proveedor aún no te ha asignado correos' : 'No hay correos registrados'
                    : 'Sin correos para esta plataforma'}
                </div>
              ) : (
                <select value={emailId} onChange={e => { setEmailId(e.target.value); setPlatformId(null); setResults([]) }}
                    className="input-field" style={{ cursor: 'pointer' }}>
                    <option value="">— Selecciona un correo —</option>
                    {filteredEmails.map(e => <option key={e.id} value={e.id}>{e.email}</option>)}
                  </select>
              )}
            </div>

            {/* Plataformas */}
            <div>
              <label className="label">Plataforma</label>
              {!emailId ? (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Selecciona un correo primero</p>
              ) : linkedPlatforms.length === 0 ? (
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: 0 }}>Sin plataformas vinculadas</p>
              ) : (
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                  {linkedPlatforms.map(p => (
                    <button key={p.id} onClick={() => { setPlatformId(p.id); setResults([]) }}
                      style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', background: platformId === p.id ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', border: `1px solid ${platformId === p.id ? 'rgba(124,58,237,0.35)' : 'var(--border)'}`, fontSize: '0.8rem', fontWeight: 600, color: platformId === p.id ? '#c4b5fd' : 'var(--text-secondary)', fontFamily: 'Outfit, sans-serif' }}>
                      <div style={{ width: 9, height: 9, borderRadius: 3, background: p.color, flexShrink: 0 }} />
                      {p.name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Tipo correo */}
            <div>
              <label className="label">Tipo de correo</label>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {(platformId ? availableEmailTypes : emailTypes).map(t => (
                  <button key={t.id} onClick={() => setEmailType(t.id)}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 12, cursor: 'pointer', background: emailType === t.id ? 'rgba(124,58,237,0.12)' : 'var(--input-bg)', border: `1px solid ${emailType === t.id ? 'rgba(124,58,237,0.35)' : 'var(--border)'}`, fontSize: '0.8rem', fontWeight: 600, color: emailType === t.id ? '#c4b5fd' : 'var(--text-secondary)', fontFamily: 'Outfit, sans-serif', textAlign: 'left' }}>
                    <span style={{ display: 'flex', opacity: emailType === t.id ? 1 : 0.5 }}>{t.icon}</span>
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 10, padding: '10px 14px', fontSize: '0.82rem', color: '#fca5a5' }}>
                {error}
              </div>
            )}

            <button className="btn-primary" onClick={fetchCode}
              disabled={!emailId || !platformId || loading || loadingEmails || expiryInfo?.isExpired || platformExpiryWarning?.expired}
              style={{ width: '100%', padding: 14 }}>
              {loading ? <><span className="spinner" /> Revisando bandeja...</> : <><KeyRound size={17} /> Obtener código</>}
            </button>
          </div>

          {/* Historial — solo admin/proveedor */}
          {history.length > 0 && !isDistribuidor && (
            <div className="card" style={{ padding: 18 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-primary)' }}>Historial reciente</h3>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                {history.map((item, i) => (
                  <button key={i} onClick={() => { setResults([item]); setActiveIdx(0); setFromCache(false) }}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, padding: '9px 12px', borderRadius: 10, background: activeResult === item ? 'rgba(124,58,237,0.1)' : 'transparent', border: `1px solid ${activeResult === item ? 'rgba(124,58,237,0.25)' : 'var(--border)'}`, cursor: 'pointer', textAlign: 'left', fontFamily: 'Outfit, sans-serif' }}>
                    <div style={{ width: 7, height: 7, borderRadius: '50%', background: item.platformColor || '#7c3aed', flexShrink: 0 }} />
                    <span className="history-item-text" style={{ fontSize: '0.78rem', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{item.platform}</span>
                    {item.code && <span className="mono" style={{ fontSize: '0.75rem', color: '#c4b5fd', fontWeight: 700 }}>{item.code}</span>}
                    <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', flexShrink: 0 }}>{item.receivedAt}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Panel derecho */}
        <div className="card anim-fade-up-2" style={{ minHeight: 500, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>

          {/* Vacío */}
          {results.length === 0 && !loading && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 40 }}>
              <div style={{ width: 60, height: 60, borderRadius: 16, background: 'rgba(124,58,237,0.07)', border: '1px solid rgba(124,58,237,0.12)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                <Mail size={26} color="rgba(167,139,250,0.35)" />
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', margin: 0, textAlign: 'center' }}>
                Selecciona correo y plataforma para buscar
              </p>
            </div>
          )}

          {/* Loading */}
          {loading && (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16 }}>
              <div style={{ position: 'relative', width: 60, height: 60 }}>
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid rgba(124,58,237,0.15)' }} />
                <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: '2px solid transparent', borderTopColor: '#7c3aed', animation: 'spin 0.9s linear infinite' }} />
                <Mail size={20} color="rgba(167,139,250,0.6)" style={{ position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%,-50%)' }} />
              </div>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', fontWeight: 600, margin: 0 }}>Revisando bandeja de entrada...</p>
            </div>
          )}

          {/* Resultado */}
          {results.length > 0 && !loading && activeResult && (
            <>
              {/* Banner caché — solo admin/proveedor */}
              {fromCache && cachedAt && !isDistribuidor && (
                <div style={{ padding: '10px 18px', background: 'rgba(251,191,36,0.07)', borderBottom: '1px solid rgba(251,191,36,0.15)', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <History size={13} color="#fbbf24" style={{ flexShrink: 0 }} />
                  <span style={{ fontSize: '0.72rem', color: '#fbbf24', fontWeight: 600 }}>
                    No hay correos nuevos — mostrando el último obtenido ({timeAgo(cachedAt)})
                  </span>
                </div>
              )}

              {/* Header */}
              <div style={{ padding: '16px 20px', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: 10, flexShrink: 0 }}>

                {/* Fila 1: plataforma + asunto + cerrar */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
                  <div style={{ width: 32, height: 32, borderRadius: 8, background: activeResult.platformColor || '#7c3aed', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                    <span style={{ color: 'white', fontWeight: 800, fontSize: '0.8rem' }}>{activeResult.platform?.[0]}</span>
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <p className="email-text" style={{ margin: 0, fontSize: '0.88rem', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{activeResult.subject}</p>
                    <p className="mono" style={{ margin: '2px 0 0', fontSize: '0.62rem', color: 'var(--text-muted)' }}>De: {activeResult.from} · {activeResult.receivedAt}</p>
                  </div>
                  <button onClick={() => { setResults([]); setActiveIdx(0); setFromCache(false) }} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 4, borderRadius: 8, flexShrink: 0 }}>
                    <X size={16} />
                  </button>
                </div>

                {/* Fila 2: código + link + nav */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>

                  {activeResult.code && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '8px 14px', borderRadius: 12, background: 'rgba(124,58,237,0.12)', border: '1px solid rgba(124,58,237,0.3)', flexShrink: 0 }}>
                      <span className="mono" style={{ fontSize: '1.2rem', fontWeight: 800, color: '#c4b5fd', letterSpacing: '0.15em' }}>{activeResult.code}</span>
                      <button onClick={copy} style={{ background: 'none', border: 'none', cursor: 'pointer', color: copied ? '#86efac' : '#a78bfa', display: 'flex', padding: 2 }}>
                        {copied ? <Check size={15} /> : <Copy size={15} />}
                      </button>
                    </div>
                  )}

                  {activeResult.mainLink && (
                    <button onClick={openLink}
                      style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '8px 14px', borderRadius: 12, background: 'rgba(34,197,94,0.1)', border: '1px solid rgba(34,197,94,0.25)', color: '#86efac', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', flexShrink: 0 }}>
                      <ExternalLink size={14} />
                      Abrir enlace
                    </button>
                  )}

                  {!activeResult.code && !activeResult.mainLink && (
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontStyle: 'italic' }}>Solo lectura — revisa el correo abajo</span>
                  )}

                  {/* Nav entre correos */}
                  {results.length > 1 && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginLeft: 'auto' }}>
                      <button onClick={() => setActiveIdx(i => Math.max(0, i - 1))} disabled={activeIdx === 0}
                        style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: activeIdx === 0 ? 'not-allowed' : 'pointer', color: 'var(--text-secondary)', opacity: activeIdx === 0 ? 0.4 : 1 }}>
                        <ChevronLeft size={13} />
                      </button>
                      {results.map((_, i) => (
                        <button key={i} onClick={() => setActiveIdx(i)}
                          style={{ width: i === activeIdx ? 18 : 7, height: 7, borderRadius: 4, background: i === activeIdx ? '#7c3aed' : 'rgba(124,58,237,0.25)', border: 'none', cursor: 'pointer', transition: 'all 0.2s', padding: 0 }} />
                      ))}
                      <button onClick={() => setActiveIdx(i => Math.min(results.length - 1, i + 1))} disabled={activeIdx === results.length - 1}
                        style={{ width: 28, height: 28, borderRadius: 7, background: 'transparent', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: activeIdx === results.length - 1 ? 'not-allowed' : 'pointer', color: 'var(--text-secondary)', opacity: activeIdx === results.length - 1 ? 0.4 : 1 }}>
                        <ChevronRight size={13} />
                      </button>
                      <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)', marginLeft: 2 }}>{activeIdx + 1}/{results.length}</span>
                    </div>
                  )}
                </div>

                {/* Tabs de correos */}
                {results.length > 1 && (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {results.map((r, i) => (
                      <button key={i} onClick={() => setActiveIdx(i)}
                        style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '5px 11px', borderRadius: 10, border: `1px solid ${i === activeIdx ? 'rgba(124,58,237,0.4)' : 'var(--border)'}`, background: i === activeIdx ? 'rgba(124,58,237,0.12)' : 'transparent', color: i === activeIdx ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                        <Mail size={11} />
                        {r.code ? <span className="mono" style={{ fontWeight: 800 }}>{r.code}</span> : r.mainLink ? <><ExternalLink size={10} /> Enlace</> : `Correo ${i + 1}`}
                        <span style={{ fontSize: '0.58rem', color: 'var(--text-muted)' }}>{r.receivedAt}</span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Iframe */}
              <div style={{ flex: 1, background: '#fff', minHeight: 400 }}>
                <iframe key={activeIdx} srcDoc={activeResult.html}
                  style={{ width: '100%', height: '100%', minHeight: 400, border: 'none', display: 'block' }}
                  sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms"
                  title="Email preview" />
              </div>
            </>
          )}
        </div>
      </div>

      <style>{`@media (max-width: 700px) { .codes-grid { grid-template-columns: 1fr !important; } }`}</style>

      {/* Modal de enlace — advertencia de sesión */}
      {showLinkModal && activeResult?.mainLink && (
        <div className="overlay">
          <div className="modal" style={{ maxWidth: 460 }}>
            <div className="modal-header">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <div style={{ width: 40, height: 40, borderRadius: 11, background: 'rgba(251,191,36,0.1)', border: '1px solid rgba(251,191,36,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <ExternalLink size={18} color="#fbbf24" />
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1rem', fontWeight: 700, color: 'var(--text-primary)' }}>Abrir enlace</h3>
                  <p style={{ margin: '2px 0 0', fontSize: '0.72rem', color: 'var(--text-muted)' }}>Lee antes de continuar</p>
                </div>
              </div>
              <button onClick={() => setShowLinkModal(false)} style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', padding: 4, display: 'flex' }}>
                <X size={18} />
              </button>
            </div>
            <div className="divider" />
            <div className="modal-body" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>

              {/* Correo del que viene */}
              <div style={{ background: 'rgba(124,58,237,0.06)', border: '1px solid rgba(124,58,237,0.18)', borderRadius: 12, padding: '10px 14px' }}>
                <p style={{ margin: 0, fontSize: '0.7rem', color: 'var(--text-muted)', marginBottom: 3 }}>Este enlace pertenece al correo:</p>
                <p className="mono" style={{ margin: 0, fontSize: '0.82rem', fontWeight: 700, color: '#c4b5fd' }}>
                  {activeResult.emailAddr || emails.find(e => e.id === emailId)?.email || ''}
                </p>
              </div>

              {/* Advertencia sesión */}
              <div style={{ background: 'rgba(251,191,36,0.06)', border: '1px solid rgba(251,191,36,0.2)', borderRadius: 12, padding: '12px 14px', display: 'flex', gap: 10 }}>
                <AlertTriangle size={16} color="#fbbf24" style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <p style={{ margin: '0 0 5px', fontSize: '0.78rem', fontWeight: 700, color: '#fbbf24' }}>⚠ Cierra sesión antes de abrir</p>
                  <p style={{ margin: 0, fontSize: '0.73rem', color: 'var(--text-muted)', lineHeight: 1.5 }}>
                    Si tienes una cuenta propia de <strong style={{ color: 'var(--text-secondary)' }}>{activeResult.platform}</strong> abierta en el navegador,
                    el enlace se vinculará a esa cuenta en vez del correo correcto.
                    <br /><br />
                    Para evitarlo: abre el enlace en una <strong style={{ color: '#c4b5fd' }}>ventana de incógnito</strong> o cierra sesión primero.
                  </p>
                </div>
              </div>

              {/* URL visible */}
              <div style={{ background: 'var(--input-bg)', border: '1px solid var(--border)', borderRadius: 10, padding: '9px 12px' }}>
                <p style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)', marginBottom: 3 }}>Enlace:</p>
                <p className="mono" style={{ margin: 0, fontSize: '0.68rem', color: 'var(--text-secondary)', wordBreak: 'break-all', lineHeight: 1.4 }}>
                  {activeResult.mainLink}
                </p>
              </div>

            </div>
            <div className="divider" />
            <div className="modal-footer" style={{ gap: 8 }}>
              <button className="btn-ghost" onClick={() => setShowLinkModal(false)}>Cancelar</button>
              <button
                onClick={() => { window.open(activeResult.mainLink, '_blank', 'noopener,noreferrer'); setShowLinkModal(false) }}
                style={{ display: 'flex', alignItems: 'center', gap: 7, padding: '9px 16px', borderRadius: 12, background: 'rgba(251,191,36,0.12)', border: '1px solid rgba(251,191,36,0.3)', color: '#fbbf24', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}>
                <ExternalLink size={14} /> Abrir de todas formas
              </button>
              <button
                onClick={() => { navigator.clipboard.writeText(activeResult.mainLink).catch(() => {}); setShowLinkModal(false) }}
                className="btn-primary"
                style={{ display: 'flex', alignItems: 'center', gap: 7 }}>
                <Copy size={14} /> Copiar enlace
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}