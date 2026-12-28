import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Mail, Trash2, Check, Clock, Calendar, Settings, PauseCircle, PlayCircle, X, Layers, UserRound, CheckCircle2, Server, Pencil, KeyRound, Eye, EyeOff, Share2, WifiOff } from 'lucide-react'
import EmailSetupGuide, { isGmail } from '../components/EmailSetupGuide'
import { useAuth } from '../context/useAuth'
import PlatformIcon from '../components/PlatformIcon'
import ExpiryActionModal from '../components/ExpiryActionModal'
import { toast } from '../components/Toaster'
import { PageHeader, Tiles, Notice, Modal, ConfirmDialog, Chip, ExpiryBadge, IconBtn, SearchInput, EmptyState, PageLoader } from '../components/ui'
import { daysLeft, fDay, fDate, addDaysFromNow } from '../lib/dates'
import { useApiVersion } from '../lib/apiCache'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const KNOWN_DOMAINS = ['gmail.com', 'googlemail.com', 'outlook.com', 'hotmail.com', 'live.com',
  'msn.com', 'outlook.es', 'hotmail.es', 'live.es', 'outlook.pe', 'hotmail.pe',
  'yahoo.com', 'yahoo.es', 'ymail.com', 'yahoo.com.pe', 'icloud.com', 'me.com', 'mac.com']

function authHeaders() { return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` } }

/* ── Prueba de conexión: avisa, nunca bloquea ──────────────
   Devuelve { ok, message } o null si el servidor no tiene la función. */
async function testConnection(body) {
  try {
    const res = await fetch(`${API}/emails/test-connection`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
    if (!res.ok) return null
    return await res.json()
  } catch { return null }
}

/* ── Salud del correo (solo proveedor/admin) ───────────── */
const HEALTH_FRESH_MS = 3 * 24 * 60 * 60 * 1000
function healthOf(email) {
  if (!('last_check_ok' in email)) return null   // migración aún no aplicada
  if (email.last_check_ok === false)
    return { color: 'var(--color-danger)', label: 'Sin conexión', title: email.last_error || 'La última conexión falló' }
  if (email.last_check_ok === true && Date.now() - new Date(email.last_check_at).getTime() < HEALTH_FRESH_MS)
    return { color: 'var(--color-success)', label: 'Conectado', title: `Funcionó el ${fDate(email.last_check_at)}` }
  return { color: 'var(--color-warn)', label: 'Sin revisar', title: 'Sin uso reciente. Toca para probar.' }
}

function HealthPill({ email, testing, onTest }) {
  const h = healthOf(email)
  if (!h) return null
  return (
    <button type="button" onClick={onTest} disabled={testing} title={`${h.title} · Toca para probar`}
      style={{
        display: 'inline-flex', alignItems: 'center', gap: 5, padding: '2px 8px', borderRadius: 99, cursor: 'pointer',
        fontFamily: 'inherit', fontSize: '0.62rem', fontWeight: 700, color: h.color, lineHeight: 1.6,
        background: `color-mix(in srgb, ${h.color} 12%, transparent)`, border: `1px solid color-mix(in srgb, ${h.color} 30%, transparent)`,
      }}>
      {testing
        ? <span className="spinner" style={{ width: 8, height: 8, borderWidth: 1.5 }} />
        : <span style={{ width: 6, height: 6, borderRadius: 99, background: h.color, boxShadow: `0 0 6px ${h.color}` }} />}
      {testing ? 'Probando…' : h.label}
    </button>
  )
}

function ConnWarning({ message }) {
  return (
    <Notice tone="warn" title="No se pudo conectar">
      {message}<br /><span style={{ opacity: 0.8 }}>Revisa los datos o guarda igual; puedes corregirlo después.</span>
    </Notice>
  )
}

/* ── Plataformas + vigencia (dentro del modal Agregar correo) ── */
function PlatformVigencia({ platforms, selPlatforms, toggle, duration, setDuration, customDate, setCustomDate, getExpiry }) {
  return (
    <>
      <div>
        <label className="label">Plataformas vinculadas</label>
        <div className="chip-row">
          {platforms.map(({ id, name, color }) => {
            const active = selPlatforms.includes(id)
            return (
              <Chip key={id} active={active} onClick={() => toggle(id)} className="chip-plat">
                <PlatformIcon name={name} color={color} size={18} radius={5} /> {name} {active && <Check size={12} />}
              </Chip>
            )
          })}
        </div>
        <p className="hint">Vigencia inicial compartida — puedes ajustarla por plataforma después.</p>
      </div>
      <div>
        <label className="label">Vigencia de la cuenta</label>
        <div className="grid-5">
          {[{ label: '7d', days: 7 }, { label: '15d', days: 15 }, { label: '30d', days: 30 }, { label: '6m', days: 180 }, { label: 'Fecha', days: 0 }].map(({ label, days }) => (
            <Chip key={label} active={duration === days} onClick={() => setDuration(days)} className="chip-block">
              <Calendar size={11} /> {label}
            </Chip>
          ))}
        </div>
        {duration === 0
          ? <input type="date" value={customDate} onChange={e => setCustomDate(e.target.value)} className="input-field" style={{ marginTop: 8 }} required />
          : <p className="hint mono">Vence el <strong>{fDay(getExpiry())}</strong></p>}
      </div>
    </>
  )
}

/* ── Modal agregar correo ─────────────────────────────── */
function AddModal({ platforms, onDone, onClose }) {
  const [emailVal,     setEmailVal]     = useState('')
  const [passVal,      setPassVal]      = useState('')
  const [selPlatforms, setSelPlatforms] = useState([])
  const [duration,     setDuration]     = useState(30)
  const [customDate,   setCustomDate]   = useState('')
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState('')
  const [imapHost,     setImapHost]     = useState('')
  const [imapPort,     setImapPort]     = useState('993')
  const [imapSsl,      setImapSsl]      = useState(true)
  const [imapProtocol, setImapProtocol] = useState('imap')
  const [testing,      setTesting]      = useState(false)
  const [connWarn,     setConnWarn]     = useState(null)   // mensaje si la prueba falló

  // Si cambian los datos, la advertencia anterior ya no aplica
  useEffect(() => { setConnWarn(null) }, [emailVal, passVal, imapHost, imapPort, imapSsl, imapProtocol])

  const domain      = emailVal.split('@')[1]?.toLowerCase() || ''
  const isKnown     = KNOWN_DOMAINS.includes(domain)
  const needsManual = domain && !isKnown
  const showPlatVig = domain && passVal.trim().length > 0

  const toggle    = (id) => setSelPlatforms(p => p.includes(id) ? p.filter(x => x !== id) : [...p, id])
  const getExpiry = () => duration === 0 ? customDate : addDaysFromNow(duration)
  const handleProtocol = (proto) => { setImapProtocol(proto); setImapPort(proto === 'pop3' ? '995' : '993'); setImapSsl(true) }

  const handleSubmit = async (e) => {
    e.preventDefault(); setError('')
    const body = { email: emailVal.trim(), password: passVal.trim(), platforms: selPlatforms, expiresAt: getExpiry() }
    if (needsManual && imapHost) {
      body.imapHost = imapHost.trim(); body.imapPort = parseInt(imapPort) || 993
      body.imapSsl = imapSsl; body.imapProtocol = imapProtocol
    }

    // 1) Probar conexión (si ya avisamos y el usuario pulsa «Guardar igual», se salta)
    if (connWarn === null) {
      setTesting(true)
      const t = await testConnection({ email: body.email, password: body.password, imapHost: body.imapHost, imapPort: body.imapPort, imapSsl: body.imapSsl, imapProtocol: body.imapProtocol })
      setTesting(false)
      if (t && !t.ok) { setConnWarn(t.message); return }
      if (t) body.connectionOk = true
    } else {
      body.connectionOk = false; body.connectionError = connWarn
    }

    // 2) Guardar
    setSaving(true)
    try {
      const res  = await fetch(`${API}/emails`, { method: 'POST', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error'); setSaving(false); return }
      onDone(emailVal.trim())
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  const sub = !domain ? 'Ingresa las credenciales del correo'
    : isKnown ? <span style={{ color: 'var(--color-success)', display: 'inline-flex', alignItems: 'center', gap: 5 }}><CheckCircle2 size={12} /> Dominio reconocido — configuración automática</span>
    : <span style={{ color: 'var(--color-warn)', display: 'inline-flex', alignItems: 'center', gap: 5 }}><Server size={12} /> Dominio personalizado — configura el servidor</span>

  return (
    <Modal title="Agregar correo" subtitle={sub} icon={Mail} onClose={onClose} width={500}
      footer={<>
        <button type="button" className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button type="submit" form="add-email-form" className="btn-primary" disabled={saving || testing || !emailVal.trim() || !passVal.trim()}>
          {testing ? <><span className="spinner" /> Probando conexión...</>
            : saving ? <><span className="spinner" /> Guardando...</>
            : connWarn ? <><Mail size={15} /> Guardar igual</>
            : <><Mail size={15} /> Guardar correo</>}
        </button>
      </>}>
      <form id="add-email-form" onSubmit={handleSubmit} onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }}
        style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div className="stepper">
          {[
            { n: 1, l: 'Correo',      done: !!domain },
            { n: 2, l: 'Clave',       done: passVal.trim().length > 0 },
            { n: 3, l: 'Plataformas', done: selPlatforms.length > 0 },
          ].map((st, i, arr) => {
            const current = !st.done && arr.slice(0, i).every(x => x.done)
            return (
              <div key={st.n} className={`step${st.done ? ' done' : ''}${current ? ' current' : ''}`}>
                <span className="step-dot">{st.done ? <Check size={11} strokeWidth={3} /> : st.n}</span>
                <span className="step-l">{st.l}</span>
              </div>
            )
          })}
        </div>
        <div>
          <label className="label">Correo electrónico</label>
          <input type="text" value={emailVal} onChange={e => setEmailVal(e.target.value)} placeholder="correo@dominio.com" className="input-field" required autoComplete="off" />
        </div>
        <div>
          <label className="label">Contraseña / clave de aplicación</label>
          <input type="password" value={passVal} placeholder={isGmail(domain) ? 'Clave de 16 letras' : 'Contraseña IMAP o clave de app'} className="input-field" required autoComplete="new-password"
            onChange={e => setPassVal(isGmail(domain) ? e.target.value.replace(/\s+/g, '') : e.target.value)} />
        </div>

        {domain && <EmailSetupGuide domain={domain} defaultOpen={isGmail(domain) && !passVal} />}

        {needsManual && (
          <div className="sub-panel anim-slide-down">
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
              <Settings size={14} style={{ color: 'var(--violet-light)' }} />
              <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Configuración del servidor</span>
              <span className="mono" style={{ fontSize: '0.62rem', color: 'var(--text-muted)', marginLeft: 'auto' }}>{domain}</span>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="label">Protocolo</label>
              <div className="grid-2">
                {['imap', 'pop3'].map(proto => (
                  <Chip key={proto} active={imapProtocol === proto} onClick={() => handleProtocol(proto)} className="chip-block mono">{proto.toUpperCase()}</Chip>
                ))}
              </div>
            </div>
            <div style={{ marginBottom: 12 }}>
              <label className="label">Servidor {imapProtocol.toUpperCase()}</label>
              <input type="text" value={imapHost} onChange={e => setImapHost(e.target.value)}
                placeholder={imapProtocol === 'pop3' ? `pop3.${domain}` : `imap.${domain}`} className="input-field" />
            </div>
            <div className="grid-2" style={{ alignItems: 'start' }}>
              <div>
                <label className="label">Puerto</label>
                <input type="number" value={imapPort} onChange={e => setImapPort(e.target.value)} className="input-field" />
                <p className="hint mono">IMAP 993 · POP3 995</p>
              </div>
              <div>
                <label className="label">Encriptación</label>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                  {[{ label: 'SSL/TLS', val: true }, { label: 'Sin SSL', val: false }].map(opt => (
                    <Chip key={String(opt.val)} active={imapSsl === opt.val} onClick={() => setImapSsl(opt.val)} className="chip-block">{opt.label}</Chip>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {showPlatVig && (
          <div className="anim-slide-down" style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <PlatformVigencia platforms={platforms} selPlatforms={selPlatforms} toggle={toggle}
              duration={duration} setDuration={setDuration} customDate={customDate} setCustomDate={setCustomDate} getExpiry={getExpiry} />
          </div>
        )}

        {connWarn && <ConnWarning message={connWarn} />}
        {error && <Notice tone="danger">{error}</Notice>}
      </form>
    </Modal>
  )
}

/* ── Modal editar correo (sin tocar plataformas ni asignaciones) ── */
function EditEmailModal({ email, onDone, onClose }) {
  const [emailVal,     setEmailVal]     = useState(email.email)
  const [passVal,      setPassVal]      = useState('')
  const [showPass,     setShowPass]     = useState(false)
  const [imapHost,     setImapHost]     = useState(email.imap_host || '')
  const [imapPort,     setImapPort]     = useState(String(email.imap_port || (email.imap_protocol === 'pop3' ? 995 : 993)))
  const [imapSsl,      setImapSsl]      = useState(email.imap_ssl !== false)
  const [imapProtocol, setImapProtocol] = useState(email.imap_protocol || 'imap')
  const [saving,       setSaving]       = useState(false)
  const [error,        setError]        = useState('')
  const [testing,      setTesting]      = useState(false)
  const [connWarn,     setConnWarn]     = useState(null)

  useEffect(() => { setConnWarn(null) }, [emailVal, passVal, imapHost, imapPort, imapSsl, imapProtocol])

  const domain      = emailVal.split('@')[1]?.toLowerCase() || ''
  const needsManual = domain && !KNOWN_DOMAINS.includes(domain)
  const changed     = emailVal.trim() !== email.email || passVal.trim() || (needsManual && (
    imapHost !== (email.imap_host || '') || imapPort !== String(email.imap_port || '') || imapSsl !== (email.imap_ssl !== false) || imapProtocol !== (email.imap_protocol || 'imap')))

  const handleSave = async () => {
    setError('')
    const body = {}
    if (emailVal.trim() !== email.email) body.email = emailVal.trim()
    if (passVal.trim()) body.password = passVal.trim()
    if (needsManual) {
      body.imapHost = imapHost.trim() || null; body.imapPort = parseInt(imapPort) || 993
      body.imapSsl = imapSsl; body.imapProtocol = imapProtocol
    }

    // Probar con los datos nuevos (lo que no cambió se toma de lo guardado)
    if (connWarn === null) {
      setTesting(true)
      const t = await testConnection({ emailId: email.id, ...body })
      setTesting(false)
      if (t && !t.ok) { setConnWarn(t.message); return }
      if (t) body.connectionOk = true
    } else {
      body.connectionOk = false; body.connectionError = connWarn
    }

    setSaving(true)
    try {
      const res  = await fetch(`${API}/emails/${email.id}`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json().catch(() => ({}))
      if (!res.ok) {
        setError(res.status === 404 ? 'El servidor todavía no tiene la función de editar correos (falta la ruta PATCH /emails/:id).' : (data.message || 'No se pudo guardar'))
        setSaving(false); return
      }
      onDone()
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Editar correo" icon={Pencil} width={480} onClose={onClose}
      subtitle="Las plataformas y asignaciones se mantienen tal cual"
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={handleSave} disabled={saving || testing || !changed || !emailVal.includes('@')}>
          {testing ? <><span className="spinner" /> Probando conexión...</>
            : saving ? <><span className="spinner" /> Guardando...</>
            : connWarn ? <><Check size={14} /> Guardar igual</>
            : <><Check size={14} /> Guardar cambios</>}
        </button>
      </>}>
      <div>
        <label className="label">Correo electrónico</label>
        <input type="text" value={emailVal} onChange={e => setEmailVal(e.target.value)} className="input-field" autoComplete="off" />
      </div>
      <div>
        <label className="label">Nueva clave de aplicación <span className="opt">opcional</span></label>
        <div style={{ position: 'relative' }}>
          <input type={showPass ? 'text' : 'password'} value={passVal} placeholder="Déjalo vacío para mantener la actual" className="input-field" style={{ paddingRight: 46 }} autoComplete="new-password"
            onChange={e => setPassVal(isGmail(domain) ? e.target.value.replace(/\s+/g, '') : e.target.value)} />
          <button type="button" onClick={() => setShowPass(s => !s)} className="input-eye" aria-label="Mostrar">{showPass ? <EyeOff size={16} /> : <Eye size={16} />}</button>
        </div>
        <p className="hint">Úsalo cuando el correo deja de traer códigos porque la clave cambió o fue revocada.</p>
      </div>
      {domain && <EmailSetupGuide domain={domain} />}

      {needsManual && (
        <div className="sub-panel">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
            <Settings size={14} style={{ color: 'var(--violet-light)' }} />
            <span style={{ fontSize: '0.8rem', fontWeight: 700, color: 'var(--text-primary)' }}>Configuración del servidor</span>
          </div>
          <div className="grid-2" style={{ marginBottom: 12 }}>
            {['imap', 'pop3'].map(proto => (
              <Chip key={proto} active={imapProtocol === proto} onClick={() => { setImapProtocol(proto); setImapPort(proto === 'pop3' ? '995' : '993') }} className="chip-block mono">{proto.toUpperCase()}</Chip>
            ))}
          </div>
          <div style={{ marginBottom: 12 }}>
            <label className="label">Servidor {imapProtocol.toUpperCase()}</label>
            <input type="text" value={imapHost} onChange={e => setImapHost(e.target.value)} placeholder={`${imapProtocol === 'pop3' ? 'pop3' : 'imap'}.${domain}`} className="input-field" />
          </div>
          <div className="grid-2">
            <div>
              <label className="label">Puerto</label>
              <input type="number" value={imapPort} onChange={e => setImapPort(e.target.value)} className="input-field" />
            </div>
            <div>
              <label className="label">Encriptación</label>
              <div className="grid-2">
                <Chip active={imapSsl} onClick={() => setImapSsl(true)} className="chip-block">SSL</Chip>
                <Chip active={!imapSsl} onClick={() => setImapSsl(false)} className="chip-block">Sin SSL</Chip>
              </div>
            </div>
          </div>
        </div>
      )}

      {connWarn && <ConnWarning message={connWarn} />}
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal gestionar plataformas del correo ───────────── */
function ManagePlatformsModal({ email, allPlatforms, onDone, onClose }) {
  const currentVinPlatIds = new Set((email.vinculations || []).map(v => v.platform_id || v.platforms?.id))
  const available = allPlatforms.filter(p => !currentVinPlatIds.has(p.id))

  const [selected, setSelected] = useState([])
  const [duration, setDuration] = useState(30)
  const [saving,   setSaving]   = useState(false)
  const [error,    setError]    = useState('')

  const toggle    = (id) => setSelected(s => s.includes(id) ? s.filter(x => x !== id) : [...s, id])
  const getExpiry = () => duration === null ? null : addDaysFromNow(duration)

  const handleSave = async () => {
    if (selected.length === 0) return
    setSaving(true); setError('')
    try {
      const results = await Promise.all(selected.map(platId =>
        fetch(`${API}/emails/${email.id}/vinculations`, {
          method: 'POST', headers: authHeaders(),
          body: JSON.stringify({ platform_id: platId, expires_at: getExpiry(), active: true })
        })
      ))
      if (results.some(r => !r.ok)) { setError('Algunas plataformas no se pudieron agregar'); setSaving(false); return }
      onDone(selected.length)
    } catch { setError('Error de conexión'); setSaving(false) }
  }

  return (
    <Modal title="Gestionar plataformas" subtitle={<span className="mono">{email.email}</span>} icon={Layers} onClose={onClose} width={480}
      footer={<>
        <button type="button" className="btn-ghost" onClick={onClose}>Cerrar</button>
        {selected.length > 0 && (
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving}>
            {saving ? <><span className="spinner" /> Guardando...</> : <><Plus size={15} /> Agregar {selected.length} plataforma{selected.length > 1 ? 's' : ''}</>}
          </button>
        )}
      </>}>

      <div>
        <label className="label">Vinculadas actualmente</label>
        {(email.vinculations || []).length === 0 ? (
          <p className="hint" style={{ margin: 0 }}>Ninguna</p>
        ) : (
          <div className="chip-row">
            {(email.vinculations || []).map(v => {
              const p = allPlatforms.find(p => p.id === (v.platform_id || v.platforms?.id)) || v.platforms
              if (!p) return null
              return (
                <span key={v.id} className="chip static chip-plat">
                  <PlatformIcon name={p.name} color={p.color} size={18} radius={5} /> {p.name}
                  {!v.active && <span style={{ fontSize: '0.62rem', color: 'var(--color-warn)' }}>· suspendida</span>}
                </span>
              )
            })}
          </div>
        )}
      </div>

      {available.length > 0 ? (
        <>
          <div>
            <label className="label">Agregar plataformas</label>
            <div className="chip-row">
              {available.map(p => {
                const active = selected.includes(p.id)
                return (
                  <Chip key={p.id} active={active} onClick={() => toggle(p.id)} className="chip-plat">
                    <PlatformIcon name={p.name} color={p.color} size={18} radius={5} /> {p.name} {active && <Check size={12} />}
                  </Chip>
                )
              })}
            </div>
          </div>
          {selected.length > 0 && (
            <div>
              <label className="label">Vigencia para las nuevas</label>
              <div className="grid-5">
                {[{ l: '7d', d: 7 }, { l: '15d', d: 15 }, { l: '30d', d: 30 }, { l: '6m', d: 180 }, { l: 'Sin límite', d: null }].map(({ l, d }) => (
                  <Chip key={l} active={duration === d} onClick={() => setDuration(d)} className="chip-block">{l}</Chip>
                ))}
              </div>
              {duration > 0 && <p className="hint mono">Vence el <strong>{fDay(addDaysFromNow(duration))}</strong></p>}
            </div>
          )}
        </>
      ) : (
        <div className="well-msg">Este correo ya tiene todas las plataformas disponibles vinculadas.</div>
      )}

      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ══ Página ════════════════════════════════════════════ */
export default function Emails() {
  const { user } = useAuth()
  const isAdmin  = user?.role === 'admin'
  const navigate = useNavigate()

  const [emails,     setEmails]     = useState([])
  const [platforms,  setPlatforms]  = useState([])
  const [loading,    setLoading]    = useState(true)
  const [showAdd,    setShowAdd]    = useState(false)
  const [confirmDel, setConfirmDel] = useState(null)   // { id, email }
  const [confirmVin, setConfirmVin] = useState(null)   // { emailId, vinId, platName }
  const [busy,       setBusy]       = useState(false)
  const [editVin,    setEditVin]    = useState(null)   // { emailId, vin, platformName, platformColor }
  const [toggling,   setToggling]   = useState(null)
  const [managePlat, setManagePlat] = useState(null)
  const [editEmail,  setEditEmail]  = useState(null)
  const [search,     setSearch]     = useState('')
  const [status,     setStatus]     = useState('all')   // filtro por estado: all | live | soon | fail
  const [checking,   setChecking]   = useState(null)   // id del correo que se está probando

  const checkHealth = async (email) => {
    setChecking(email.id)
    const t = await testConnection({ emailId: email.id })
    setChecking(null)
    if (!t) return toast('El servidor aún no tiene la prueba de conexión', 'error')
    toast(t.ok ? 'Conexión correcta' : t.message, t.ok ? 'success' : 'error')
    load()
  }

  const load = async () => {
    try {
      const [eRes, pRes] = await Promise.all([
        fetch(`${API}/emails`,    { headers: authHeaders() }),
        fetch(`${API}/platforms`, { headers: authHeaders() }),
      ])
      const [eData, pData] = await Promise.all([eRes.json(), pRes.json()])
      if (Array.isArray(eData)) setEmails(eData)
      if (Array.isArray(pData)) setPlatforms(pData)
    } catch { /* ignore */ }
    setLoading(false)
  }

  const apiV = useApiVersion()
  useEffect(() => { load() }, [apiV])

  const handleDelete = async () => {
    setBusy(true)
    try {
      const res = await fetch(`${API}/emails/${confirmDel.id}`, { method: 'DELETE', headers: authHeaders() })
      if (res.ok) { toast('Correo eliminado'); load() }
      else toast('No se pudo eliminar el correo', 'error')
    } catch { toast('Error de conexión', 'error') }
    setBusy(false); setConfirmDel(null)
  }

  const handleToggle = async (emailId, vinId) => {
    setToggling(vinId)
    try {
      const res  = await fetch(`${API}/emails/${emailId}/vinculations/${vinId}/toggle`, { method: 'PATCH', headers: authHeaders() })
      const data = await res.json()
      if (res.ok) { toast(`Plataforma ${data.active ? 'activada' : 'suspendida'}`, data.active ? 'success' : 'warn'); load() }
      else toast(data.message || 'Error', 'error')
    } catch { toast('Error de conexión', 'error') }
    setToggling(null)
  }

  const handleRemoveVin = async () => {
    const { emailId, vinId, platName } = confirmVin
    setBusy(true)
    try {
      const res = await fetch(`${API}/emails/${emailId}/vinculations/${vinId}`, { method: 'DELETE', headers: authHeaders() })
      if (res.ok) { toast(`${platName} eliminada del correo`); load() }
      else { const d = await res.json(); toast(d.message || 'Error', 'error') }
    } catch { toast('Error de conexión', 'error') }
    setBusy(false); setConfirmVin(null)
  }

  const saveVinExpiry = async (body) => {
    try {
      const res  = await fetch(`${API}/emails/${editVin.emailId}/vinculations/${editVin.vin.id}/expiry`, { method: 'PATCH', headers: authHeaders(), body: JSON.stringify(body) })
      const data = await res.json()
      if (!res.ok) return { error: data.message || 'Error' }
      setEditVin(null); toast('Vigencia actualizada'); load()
      return { ok: true }
    } catch { return { error: 'Error de conexión' } }
  }

  // Admin solo puede editar/eliminar sus propios correos
  const canEdit  = (email) => isAdmin ? email.user_id === user.id : true
  const isSoon   = (e) => (e.vinculations || []).some(v => { const dl = daysLeft(v.expires_at); return dl !== null && dl >= 0 && dl <= 7 })
  const isFail   = (e) => e.last_check_ok === false
  const isLive   = (e) => (e.vinculations || []).some(v => v.active !== false && (!v.expires_at || daysLeft(v.expires_at) >= 0))
  const byStatus = { all: () => true, live: isLive, soon: isSoon, fail: isFail }
  const filtered = emails.filter(e => e.email.toLowerCase().includes(search.toLowerCase()) && (byStatus[status] || byStatus.all)(e))
  const failCount = emails.filter(isFail).length
  const pickStatus = (k) => setStatus(s => (s === k ? 'all' : k))

  const activeVins   = emails.reduce((s, e) => s + (e.vinculations || []).filter(v => v.active).length, 0)
  const expiringVins = emails.reduce((s, e) => s + (e.vinculations || []).filter(v => { const dl = daysLeft(v.expires_at); return dl !== null && dl >= 0 && dl <= 7 }).length, 0)

  return (
    <div style={{ maxWidth: 920 }}>
      <PageHeader
        help="emails"
        eyebrow={['Gestión', 'Correos']}
        title={isAdmin ? 'Todos los correos' : 'Mis correos'}
        subtitle={isAdmin ? 'Vista de administrador — solo puedes editar tus propios correos' : undefined}
        actions={<button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={17} strokeWidth={2.5} /> Agregar correo</button>}
      />

      {!loading && emails.length > 0 && (
        <>
          <Tiles className="anim-fade-up-1 tiles-4" items={[
            { label: 'Todos los correos',   value: emails.length, icon: Mail,         tone: 'brand',   active: status === 'all',  onClick: () => setStatus('all') },
            { label: 'Plataformas activas', value: activeVins,    icon: CheckCircle2, tone: 'success', active: status === 'live', onClick: () => pickStatus('live') },
            { label: 'Por vencer (7 días)', value: expiringVins,  icon: Clock,        tone: expiringVins ? 'warn' : 'muted', active: status === 'soon', onClick: () => pickStatus('soon') },
            { label: 'Sin conexión',        value: failCount,     icon: WifiOff,      tone: failCount ? 'danger' : 'muted',  active: status === 'fail', onClick: () => pickStatus('fail') },
          ]} />
          <SearchInput value={search} onChange={setSearch} className="anim-fade-up-2" placeholder="Buscar por correo..." />
        </>
      )}

      {loading ? <PageLoader /> : filtered.length === 0 ? (
        <EmptyState icon={Mail}
          title={search || status !== 'all' ? 'Sin resultados' : 'Sin correos registrados'}
          text={search || status !== 'all' ? 'Ningún correo coincide con este filtro.' : 'Agrega tu primer correo para empezar.'}
          action={!search && status === 'all' && <button className="btn-primary" onClick={() => setShowAdd(true)}><Plus size={16} /> Agregar correo</button>} />
      ) : (
        <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
          {filtered.map(email => {
            const vins     = email.vinculations || []
            const editable = canEdit(email)
            const protocol = email.imap_protocol?.toUpperCase() || (email.imap_host ? 'CUSTOM' : null)

            return (
              <div key={email.id} className="card group-card">
                <div className="group-head email-head" style={{ marginBottom: vins.length ? 12 : 0 }}>
                  <div className="icon-box"><Mail size={17} /></div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 }}>
                      <p className="ellipsis group-title">{email.email}</p>
                      {protocol && <span className="badge badge-violet mono" style={{ fontSize: '0.58rem', flexShrink: 0 }}>{protocol}</span>}
                    </div>
                    <div className="group-meta" style={{ marginTop: 5 }}>
                      <HealthPill email={email} testing={checking === email.id} onTest={() => checkHealth(email)} />
                      {isAdmin && email.users && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          <UserRound size={11} /> {email.users?.name || email.users?.email}
                          {!editable && <span style={{ color: 'var(--color-warn)' }}>· solo lectura</span>}
                        </span>
                      )}
                      {vins.length === 0 && <span>Sin plataformas vinculadas</span>}
                      {vins.length > 0 && <span className="group-count">{vins.length} plataforma{vins.length !== 1 ? 's' : ''}</span>}
                    </div>
                  </div>
                  {editable && (
                    <div className="row-actions">
                      <button className="btn-ghost btn-sm" onClick={() => setManagePlat({ email })}>
                        <Plus size={13} /> <span className="hide-xs">Plataforma</span>
                      </button>
                      {!isAdmin && vins.length > 0 && (
                        <IconBtn title="Asignar este correo a un distribuidor" size={34} onClick={() => navigate('/app/assignments', { state: { emailId: email.id } })}><Share2 size={14} /></IconBtn>
                      )}
                      <IconBtn title="Editar correo o clave" size={34} onClick={() => setEditEmail(email)}><Pencil size={14} /></IconBtn>
                      <IconBtn title="Eliminar correo" tone="danger" size={34} onClick={() => setConfirmDel({ id: email.id, email: email.email })}><Trash2 size={15} /></IconBtn>
                    </div>
                  )}
                </div>

                {vins.length > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
                    {vins.map(v => {
                      const platName  = v.platforms?.name || 'Plataforma'
                      const suspended = !v.active
                      const dl        = daysLeft(v.expires_at)
                      const expired   = v.expires_at && dl < 0
                      return (
                        <div key={v.id} className={`item-row${suspended ? ' is-suspended' : expired ? ' is-expired' : ''}`}>
                          <PlatformIcon name={platName} color={v.platforms?.color} size={30} />
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <p className="ellipsis item-title" style={{ textDecoration: suspended ? 'line-through' : 'none' }}>{platName}</p>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 3 }}>
                              <ExpiryBadge expiresAt={v.expires_at} small />
                              {suspended && <span style={{ fontSize: '0.62rem', color: 'var(--color-warn)', fontWeight: 700 }}>Suspendida</span>}
                            </div>
                          </div>
                          {editable && (
                            <div className="row-actions">
                              <IconBtn title="Editar vigencia" onClick={() => setEditVin({ emailId: email.id, vin: v, platformName: platName, platformColor: v.platforms?.color })}><Clock size={14} /></IconBtn>
                              <IconBtn title={suspended ? 'Activar' : 'Suspender'} tone={suspended ? 'success' : 'warn'} onClick={() => handleToggle(email.id, v.id)} disabled={toggling === v.id}>
                                {toggling === v.id ? <span className="spinner" style={{ width: 12, height: 12, borderWidth: 2 }} /> : suspended ? <PlayCircle size={14} /> : <PauseCircle size={14} />}
                              </IconBtn>
                              <IconBtn title="Quitar plataforma" tone="danger" onClick={() => setConfirmVin({ emailId: email.id, vinId: v.id, platName })}><X size={14} /></IconBtn>
                            </div>
                          )}
                        </div>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}
        </div>
      )}

      {showAdd && <AddModal platforms={platforms} onDone={(addr) => { setShowAdd(false); toast(`Correo ${addr} registrado`); load() }} onClose={() => setShowAdd(false)} />}

      {confirmDel && <ConfirmDialog title="Eliminar correo" confirmLabel="Eliminar" loading={busy}
        message={<>Se eliminará <strong className="mono">{confirmDel.email}</strong> junto con sus vinculaciones. No se puede deshacer.</>}
        onConfirm={handleDelete} onCancel={() => setConfirmDel(null)} />}

      {confirmVin && <ConfirmDialog title="Quitar plataforma" confirmLabel="Quitar" loading={busy}
        message={<>¿Quitar <strong>{confirmVin.platName}</strong> de este correo?</>}
        onConfirm={handleRemoveVin} onCancel={() => setConfirmVin(null)} />}

      {editVin && <ExpiryActionModal expiresAt={editVin.vin.expires_at} onSubmit={saveVinExpiry} onClose={() => setEditVin(null)}
        subtitle={<span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><PlatformIcon name={editVin.platformName} color={editVin.platformColor} size={16} /> {editVin.platformName}</span>} />}

      {editEmail && <EditEmailModal email={editEmail} onDone={() => { setEditEmail(null); toast('Correo actualizado'); load() }} onClose={() => setEditEmail(null)} />}

      {managePlat && <ManagePlatformsModal email={managePlat.email} allPlatforms={platforms}
        onDone={(n) => { setManagePlat(null); toast(`${n} plataforma${n > 1 ? 's' : ''} agregada${n > 1 ? 's' : ''}`); load() }} onClose={() => setManagePlat(null)} />}
    </div>
  )
}
