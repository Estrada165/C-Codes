// StreamPanel · Ventas StreamVault
// Accesos que crean las tiendas StreamVault al vender una cuenta (y los manuales, para comparar).
// Proveedor: los suyos. Admin: todos, con filtro por proveedor.
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Store, Copy, Check, Link2, Clock, CalendarClock, Power, Trash2, Phone, Mail, ShieldCheck, RefreshCw,
  KeyRound, Activity, ListChecks, Plug, Hand, AlertTriangle, InfinityIcon, Sparkles, MoreHorizontal,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { toast } from '../components/Toaster'
import {
  PageHeader, Tiles, Notice, Modal, ConfirmDialog, Chip, CheckRow, SearchInput, EmptyState,
  PageLoader, WhatsAppIcon, PhoneInput,
} from '../components/ui'
import { TourButton, useAutoTour } from '../components/Tour'
import { daysLeft, fDate, timeAgo } from '../lib/dates'
import { typesFor, TYPE_LABELS } from '../lib/platformTypes'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'
const headers = () => ({ 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` })
async function api(method, path, body) {
  const r = await fetch(`${API}${path}`, { method, headers: headers(), body: body ? JSON.stringify(body) : undefined })
  const d = await r.json().catch(() => ({}))
  if (!r.ok) throw new Error(d.message || 'Error del servidor')
  return d
}

// WhatsApp sin wa.me (wa.me rompe los emojis de 4 bytes)
const wa = (phone, text) => `https://api.whatsapp.com/send?${[phone && `phone=${String(phone).replace(/\D/g, '')}`, text && `text=${encodeURIComponent(text.normalize('NFC'))}`].filter(Boolean).join('&')}`
function buyerMessage(a) {
  const plat = a.assignments[0]?.platform?.name || a.meta?.platform || 'tu cuenta'
  return `¡Hola${a.label ? ` ${a.label}` : ''}! 👋\n\nAquí tienes tu acceso para obtener los códigos de *${plat}*:\n\n🔗 ${a.link}\n\nÁbrelo y entras solo, sin contraseña.` +
    (a.expiresAt ? `\n📅 Válido hasta el ${fDate(a.expiresAt)}.` : '') + `\n\nCualquier duda, escríbeme 🙌`
}

const stateOf = (a) => {
  if (!a.active) return { key: 'off', label: 'Pausado', badge: 'badge-gray' }
  const dl = daysLeft(a.expiresAt)
  if (dl !== null && dl <= 0) return { key: 'expired', label: 'Vencido', badge: 'badge-red' }
  if (dl !== null && dl <= 7) return { key: 'soon', label: `Vence en ${dl}d`, badge: 'badge-yellow' }
  return { key: 'on', label: 'Activo', badge: 'badge-green' }
}

/* ── Modal: vigencia ─────────────────────────────────── */
function ExpiryModal({ access, onDone, onClose }) {
  const [days, setDays] = useState('')
  const [mode, setMode] = useState(access.expiresAt && daysLeft(access.expiresAt) > 0 ? 'add' : 'set')
  const [noExpiry, setNoExpiry] = useState(false)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const dl = daysLeft(access.expiresAt)

  const preview = (() => {
    if (noExpiry || !(Number(days) > 0)) return null
    const base = mode === 'add' && access.expiresAt && dl > 0 ? new Date(access.expiresAt) : new Date()
    base.setDate(base.getDate() + Number(days)); return fDate(base.toISOString())
  })()

  const save = async () => {
    setSaving(true); setError('')
    try {
      if (noExpiry) await api('PATCH', `/integration/accesses/${access.id}/expiry`, { action: 'clear' })
      else if (mode === 'add') await api('PATCH', `/integration/accesses/${access.id}/expiry`, { action: 'add', days: Number(days) })
      else { const d = new Date(); d.setDate(d.getDate() + Number(days)); await api('PATCH', `/integration/accesses/${access.id}/expiry`, { action: 'set', expiresAt: d.toISOString() }) }
      onDone()
    } catch (e) { setError(e.message); setSaving(false) }
  }

  return (
    <Modal title="Vigencia del acceso" subtitle={<span className="mono">{access.code}</span>} icon={CalendarClock} width={440} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={save} disabled={saving || (!noExpiry && !(Number(days) > 0))}>
          {saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Guardar</>}
        </button>
      </>}>
      <Notice tone={!access.expiresAt ? 'success' : dl <= 0 ? 'danger' : 'warn'} icon={!access.expiresAt ? InfinityIcon : Clock}>
        {!access.expiresAt ? 'Sin fecha de vencimiento' : dl <= 0 ? `Venció el ${fDate(access.expiresAt)}` : `Vence el ${fDate(access.expiresAt)} · ${dl} día${dl !== 1 ? 's' : ''}`}
      </Notice>
      {access.source === 'streamvault' && (
        <Notice tone="info" icon={Store}>Este acceso viene de StreamVault: cuando renueven o anulen el pedido allá, la fecha se actualiza sola.</Notice>
      )}
      {!noExpiry && (<>
        {access.expiresAt && dl > 0 && (
          <div className="grid-2">
            {[{ id: 'add', label: 'Sumar días', sub: 'A la fecha actual' }, { id: 'set', label: 'Fijar desde hoy', sub: 'Reemplaza la fecha' }].map(m => (
              <button key={m.id} type="button" onClick={() => setMode(m.id)} className={`select-row col${mode === m.id ? ' on' : ''}`}>
                <span style={{ fontWeight: 700 }}>{m.label}</span><span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>{m.sub}</span>
              </button>
            ))}
          </div>
        )}
        <div>
          <label className="label">{mode === 'add' && dl > 0 ? 'Días a agregar' : 'Días desde hoy'}</label>
          <div className="grid-4" style={{ marginBottom: 10 }}>
            {[7, 15, 30, 60].map(d => <Chip key={d} active={Number(days) === d} onClick={() => setDays(d)} className="chip-block">{d} días</Chip>)}
          </div>
          <input type="number" min="1" max="3650" value={days} onChange={e => setDays(e.target.value)} placeholder="Días personalizados" className="input-field" />
        </div>
        {preview && <div className="preview-row"><span>Nueva fecha</span><strong>{preview}</strong></div>}
      </>)}
      <CheckRow on={noExpiry} onClick={() => setNoExpiry(v => !v)}>Sin vencimiento</CheckRow>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal: tipos de código ──────────────────────────── */
function TypesModal({ access, onDone, onClose }) {
  const plat = access.assignments[0]?.platform?.name
  const all = typesFor(plat)
  const [sel, setSel] = useState(access.assignments[0]?.allowedTypes?.length ? access.assignments[0].allowedTypes : all.filter(t => !t.sensitive).map(t => t.id))
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const toggle = (id) => setSel(s => (s.includes(id) ? s.filter(x => x !== id) : [...s, id]))

  const save = async () => {
    setSaving(true); setError('')
    try { await api('PATCH', `/integration/accesses/${access.id}/types`, { allowedTypes: sel }); onDone() }
    catch (e) { setError(e.message); setSaving(false) }
  }
  return (
    <Modal title="Tipos de código" subtitle={plat || access.code} icon={ListChecks} width={420} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={save} disabled={saving || !sel.length}>{saving ? <><span className="spinner" /> Guardando...</> : <><Check size={15} /> Guardar</>}</button>
      </>}>
      <p style={{ margin: 0, fontSize: '0.8rem', color: 'var(--text-muted)' }}>El comprador solo podrá pedir estos tipos de código.</p>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        {all.map(t => (
          <CheckRow key={t.id} on={sel.includes(t.id)} onClick={() => toggle(t.id)}>
            {t.label}{t.sensitive && <span className="badge badge-yellow" style={{ marginLeft: 8 }}><AlertTriangle size={10} /> sensible</span>}
          </CheckRow>
        ))}
      </div>
      {sel.some(id => all.find(t => t.id === id)?.sensitive) && (
        <Notice tone="warn">Los códigos sensibles permiten cambiar datos de la cuenta. Actívalos solo si confías en el comprador.</Notice>
      )}
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Modal: WhatsApp del comprador ───────────────────── */
function PhoneModal({ access, onDone, onClose }) {
  const [phone, setPhone] = useState(access.phone || '')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const save = async () => {
    setSaving(true); setError('')
    try { await api('PATCH', `/invite-codes/${access.id}/phone`, { phone: phone.trim() }); onDone() }
    catch (e) { setError(e.message); setSaving(false) }
  }
  return (
    <Modal title="WhatsApp del comprador" subtitle={access.label || access.code} icon={Phone} iconTone="wa" width={400} onClose={onClose}
      footer={<>
        <button className="btn-ghost" onClick={onClose}>Cancelar</button>
        <button className="btn-primary" onClick={save} disabled={saving}>{saving ? <><span className="spinner" /> Guardando...</> : <><Check size={14} /> Guardar</>}</button>
      </>}>
      <div>
        <label className="label">Número de WhatsApp</label>
        <PhoneInput value={phone} onChange={e => setPhone(e.target.value)} autoFocus />
        <p className="hint">Con código de país. Vacío para quitarlo.</p>
      </div>
      {error && <Notice tone="danger">{error}</Notice>}
    </Modal>
  )
}

/* ── Menú «Más» (acciones secundarias) ───────────────── */
function MoreMenu({ items }) {
  const [open, setOpen] = useState(false)
  const ref = useRef(null)
  useEffect(() => {
    if (!open) return
    const close = (e) => { if (!ref.current?.contains(e.target)) setOpen(false) }
    const esc = (e) => { if (e.key === 'Escape') setOpen(false) }
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', esc)
    return () => { document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', esc) }
  }, [open])
  return (
    <div className="svm" ref={ref}>
      <button type="button" className={`btn-ghost btn-sm svm-btn${open ? ' on' : ''}`} onClick={() => setOpen(o => !o)} aria-haspopup="menu" aria-expanded={open}>
        <MoreHorizontal size={16} /> <span className="svm-lbl">Más</span>
      </button>
      {open && (
        <div className="svm-pop" role="menu">
          {items.filter(Boolean).map(it => (
            <button key={it.label} type="button" role="menuitem" disabled={it.disabled} className={`svm-item${it.tone ? ` t-${it.tone}` : ''}`}
              onClick={() => { setOpen(false); it.onClick() }}>
              <it.icon size={15} /> {it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

/* ── Tarjeta de un acceso ─────────────────────────────── */
function AccessCard({ a, first, isAdmin, copied, testing, onCopy, onModal, onTest, onConfirm }) {
  const st = stateOf(a)
  const as = a.assignments[0]
  const plat = as?.platform
  const isSV = a.source === 'streamvault'
  const types = as?.allowedTypes?.length ? as.allowedTypes : []
  const dl = daysLeft(a.expiresAt)
  const total = a.meta?.days || 30
  const pct = a.expiresAt ? Math.max(0, Math.min(100, (dl / total) * 100)) : 100
  return (
    <article className={`sv-card st-${st.key}`} data-tour={first ? 'sv-row' : undefined} style={{ '--pc': plat?.color || 'var(--brand)' }}>
      {/* Cabecera: correo y estado */}
      <header className="sv-head">
        <div className="sv-plat">{(plat?.name || '?').slice(0, 1).toUpperCase()}</div>
        <div className="sv-head-main">
          <p className="sv-email mono" title={as?.email?.email}>{as?.email?.email || a.meta?.email || 'Sin correo'}</p>
          <p className="sv-sub">
            {plat?.name || a.meta?.platform || 'Plataforma'}
            {a.meta?.productName && <> · {a.meta.productName}</>}
          </p>
        </div>
        <div className="sv-pills">
          <span className={`sv-pill p-${st.key}`}><span className="sv-dot" />{st.label}</span>
          <span className={`sv-pill ${isSV ? 'p-sv' : 'p-man'}`} title={isSV ? 'Llegó por una venta de StreamVault' : 'Creado a mano en StreamPanel'}>
            {isSV ? <Store size={11} /> : <Hand size={11} />}<span className="sv-pill-t">{isSV ? 'StreamVault' : 'Manual'}</span>
          </span>
        </div>
      </header>

      {/* Datos agrupados */}
      <div className="sv-grid">
        <div className="sv-cell">
          <p className="sv-k">Cliente</p>
          <p className="sv-v">{a.label || 'Sin nombre'}</p>
          <p className="sv-s mono">{a.phone || 'Sin WhatsApp'}</p>
        </div>
        <div className="sv-cell">
          <p className="sv-k">{isSV ? 'Venta' : 'Código'}</p>
          <p className="sv-v">{isSV ? (a.meta?.store || 'Distribuidor') : <span className="mono">{a.code}</span>}</p>
          <p className="sv-s mono">{isSV ? (a.meta?.orderCode || '—') : (isAdmin && a.provider ? a.provider.name : '')}</p>
          {isAdmin && isSV && a.provider && <p className="sv-s">{a.provider.name}</p>}
        </div>
        <div className="sv-cell">
          <p className="sv-k">Vigencia</p>
          <p className="sv-v">{a.expiresAt ? fDate(a.expiresAt) : 'Sin vencimiento'}</p>
          {a.expiresAt && (<>
            <div className="sv-bar"><span style={{ width: `${pct}%` }} /></div>
            <p className="sv-s">{dl > 0 ? `${dl} día${dl !== 1 ? 's' : ''} restante${dl !== 1 ? 's' : ''}` : 'Vencido'}</p>
          </>)}
        </div>
        <div className="sv-cell">
          <p className="sv-k">Uso</p>
          <p className="sv-v">{a.requests} código{a.requests !== 1 ? 's' : ''}</p>
          <p className="sv-s">{a.lastRequestAt ? `Último ${timeAgo(a.lastRequestAt, true)}` : a.firstLoginAt ? 'Entró, aún no pide' : 'Aún no entra'}</p>
        </div>
      </div>

      {(types.length > 0 || as?.email?.ok === false) && (
        <div className="sv-tags">
          {as?.email?.ok === false && <span className="sv-warn"><AlertTriangle size={11} /> El correo no conecta</span>}
          {types.map(t => <span key={t} className="sv-tag">{TYPE_LABELS[t] || t}</span>)}
        </div>
      )}

      {/* Acciones */}
      <footer className="sv-foot" data-tour={first ? 'sv-actions' : undefined}>
        <button type="button" className={`btn-ghost btn-sm sv-act${copied ? ' ok' : ''}`} onClick={onCopy}>
          {copied ? <Check size={14} /> : <Link2 size={14} />} {copied ? 'Copiado' : 'Copiar enlace'}
        </button>
        <a className={`btn-ghost btn-sm sv-act wa${a.phone ? '' : ' off'}`} href={wa(a.phone, buyerMessage(a))} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon size={14} /> WhatsApp
        </a>
        <button type="button" className="btn-ghost btn-sm sv-act" onClick={() => onModal('expiry')}><CalendarClock size={14} /> Vigencia</button>
        <MoreMenu items={[
          { label: 'Tipos de código', icon: ShieldCheck, onClick: () => onModal('types'), disabled: !as },
          { label: 'Editar WhatsApp', icon: Phone, onClick: () => onModal('phone') },
          { label: testing ? 'Probando…' : 'Probar el correo', icon: Mail, onClick: onTest, disabled: !as?.email || testing },
          { label: a.active ? 'Pausar acceso' : 'Reactivar acceso', icon: Power, onClick: () => onConfirm('toggle'), tone: a.active ? 'warn' : 'ok' },
          !isSV && { label: 'Eliminar', icon: Trash2, onClick: () => onConfirm('delete'), tone: 'danger' },
        ]} />
      </footer>
    </article>
  )
}

/* ══ Página ═════════════════════════════════════════════ */
const STATUS_TABS = [
  { id: 'all', label: 'Todos' },
  { id: 'active', label: 'Activos' },
  { id: 'soon', label: 'Por vencer' },
  { id: 'expired', label: 'Vencidos' },
  { id: 'off', label: 'Pausados' },
]
const matchStatus = (a, status) => {
  const k = stateOf(a).key
  if (status === 'all') return true
  if (status === 'active') return k === 'on' || k === 'soon'
  if (status === 'soon') return k === 'soon'
  return k === status
}

export default function StreamVault() {
  const { user } = useAuth()
  const isAdmin = user?.role === 'admin'
  const [list, setList] = useState(null)
  const [error, setError] = useState('')
  const [connected, setConnected] = useState(null)
  const [source, setSource] = useState('streamvault')
  const [status, setStatus] = useState('all')
  const [provider, setProvider] = useState('')
  const [search, setSearch] = useState('')
  const [copied, setCopied] = useState(null)
  const [modal, setModal] = useState(null)      // { type, access }
  const [confirm, setConfirm] = useState(null)  // { action: 'toggle'|'delete', access }
  const [busy, setBusy] = useState(false)
  const [testing, setTesting] = useState(null)
  useAutoTour(isAdmin ? 'sv-sales-admin' : 'sv-sales', user, { ready: list !== null && list.length > 0 })

  const load = async () => {
    try { setList(await api('GET', '/integration/accesses')); setError('') }
    catch (e) { setError(e.message); setList([]) }
  }
  useEffect(() => {
    load()
    if (!isAdmin) api('GET', '/integration/token').then(d => setConnected(!!d.connected)).catch(() => setConnected(false))
  }, [])

  const providers = useMemo(() => {
    const m = new Map(); (list || []).forEach(a => a.provider && m.set(a.provider.id, a.provider.name)); return [...m]
  }, [list])

  const q = search.trim().toLowerCase()
  const bySource = (list || []).filter(a => (source === 'all' || a.source === source) && (!provider || a.provider?.id === provider))
  const filtered = bySource.filter(a => matchStatus(a, status) && (!q ||
    [a.code, a.label, a.phone, a.meta?.orderCode, a.meta?.store, a.meta?.productName, a.provider?.name, ...a.assignments.map(x => x.email?.email)]
      .some(v => (v || '').toLowerCase().includes(q))))
  const count = (id) => bySource.filter(a => matchStatus(a, id)).length

  const svAll = (list || []).filter(a => a.source === 'streamvault')
  const live = svAll.filter(a => ['on', 'soon'].includes(stateOf(a).key)).length
  const soon = svAll.filter(a => stateOf(a).key === 'soon').length
  const used = svAll.filter(a => a.requests > 0).length

  const copyLink = (a) => {
    navigator.clipboard.writeText(a.link).catch(() => {})
    setCopied(a.id); setTimeout(() => setCopied(null), 2000); toast('Enlace copiado')
  }
  const testEmail = async (a) => {
    const emailId = a.assignments[0]?.email?.id
    if (!emailId) return
    setTesting(a.id)
    try {
      const d = await api('POST', '/emails/test-connection', { emailId })
      toast(d.ok ? 'El correo conecta bien' : (d.message || 'El correo no conecta'), d.ok ? 'success' : 'error')
      load()
    } catch (e) { toast(e.message, 'error') }
    setTesting(null)
  }
  const runConfirm = async () => {
    const { action, access } = confirm
    setBusy(true)
    try {
      if (action === 'delete') await api('DELETE', `/invite-codes/${access.id}`)
      else await api('PATCH', `/invite-codes/${access.id}/toggle`)
      toast(action === 'delete' ? 'Acceso eliminado' : access.active ? 'Acceso pausado' : 'Acceso reactivado', action === 'delete' || access.active ? 'warn' : 'success')
    } catch (e) { toast(e.message, 'error') }
    await load(); setBusy(false); setConfirm(null)
  }
  const done = (msg) => { setModal(null); toast(msg); load() }

  return (
    <div style={{ maxWidth: 1040 }}>
      <PageHeader
        eyebrow={[isAdmin ? 'Admin' : 'Proveedor', 'StreamVault']}
        title={isAdmin ? 'Accesos StreamVault' : 'Ventas StreamVault'}
        subtitle="Accesos al bot que se crean solos al vender una cuenta en StreamVault"
        actions={<>
          {isAdmin && <TourButton id="sv-sales-admin" user={user} />}
          <button className="btn-ghost" onClick={() => { setList(null); load() }}><RefreshCw size={15} /> <span className="hide-xs">Actualizar</span></button>
        </>}
      />

      {!isAdmin && connected === false && (
        <div className="card anim-fade-up-1 sv-connect-cta">
          <div className="icon-box" style={{ width: 44, height: 44 }}><Plug size={19} /></div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ margin: 0, fontWeight: 800, color: 'var(--text-primary)', fontSize: '0.92rem' }}>Conecta tu tienda StreamVault</p>
            <p style={{ margin: '2px 0 0', fontSize: '0.78rem', color: 'var(--text-muted)' }}>Genera tu clave en Configuración y pégala en tu tienda. Tarda un minuto.</p>
          </div>
          <Link to="/app/settings" className="btn-primary" style={{ textDecoration: 'none' }}><Sparkles size={15} /> Conectar</Link>
        </div>
      )}

      {error && <Notice tone="warn" style={{ marginBottom: 16 }}>{error}</Notice>}

      {list === null ? <PageLoader /> : (<>
        <div data-tour="sv-tiles">
          <Tiles items={[
            { label: 'Accesos activos', value: live, icon: KeyRound, tone: 'brand' },
            { label: 'Vencen en 7 días', value: soon, icon: Clock, tone: soon ? 'warn' : 'muted' },
            { label: 'Ya pidieron códigos', value: used, icon: Activity, tone: 'cyan' },
          ]} />
        </div>

        <div className="sv-filters anim-fade-up-2">
          <div className="sv-filters-row">
            <SearchInput value={search} onChange={setSearch} className="" style={{ flex: 1, minWidth: 0, marginBottom: 0 }} placeholder="Correo, cliente, WhatsApp, pedido…" />
            {isAdmin && providers.length > 1 && (
              <select data-tour="sv-provider" className="input-field sv-prov" value={provider} onChange={e => setProvider(e.target.value)} aria-label="Proveedor">
                <option value="">Todos los proveedores</option>
                {providers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
              </select>
            )}
          </div>
          <div className="sv-filters-row">
            <div className="seg sv-src" data-tour="sv-filter">
              <button className={source === 'streamvault' ? 'active' : ''} onClick={() => setSource('streamvault')}><Store size={13} /> StreamVault <span className="count">{svAll.length}</span></button>
              <button className={source === 'manual' ? 'active' : ''} onClick={() => setSource('manual')}><Hand size={13} /> Manual <span className="count">{(list || []).length - svAll.length}</span></button>
              <button className={source === 'all' ? 'active' : ''} onClick={() => setSource('all')}>Todos</button>
            </div>
            <div className="sv-status no-scrollbar" role="tablist" aria-label="Estado">
              {STATUS_TABS.map(t => (
                <button key={t.id} role="tab" aria-selected={status === t.id} className={`sv-chip c-${t.id}${status === t.id ? ' on' : ''}`} onClick={() => setStatus(t.id)}>
                  {t.id !== 'all' && <span className="sv-dot" />}{t.label}<span className="sv-chip-n">{count(t.id)}</span>
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Store}
            title={bySource.length ? 'Sin resultados' : source === 'manual' ? 'Sin accesos manuales' : 'Aún no hay ventas por StreamVault'}
            text={bySource.length ? 'Prueba con otra búsqueda o filtro.' : source === 'manual'
              ? 'Los códigos que creas en «Códigos acceso» aparecen aquí.'
              : 'Cuando vendas en tu tienda una cuenta con el bot activado, el acceso del comprador aparecerá aquí al instante.'} />
        ) : (
          <div className="sv-list anim-fade-up-2">
            {filtered.map((a, i) => (
              <AccessCard key={a.id} a={a} first={i === 0} isAdmin={isAdmin}
                copied={copied === a.id} testing={testing === a.id}
                onCopy={() => copyLink(a)} onTest={() => testEmail(a)}
                onModal={(type) => setModal({ type, access: a })}
                onConfirm={(action) => setConfirm({ action, access: a })} />
            ))}
          </div>
        )}
      </>)}

      {modal?.type === 'expiry' && <ExpiryModal access={modal.access} onClose={() => setModal(null)} onDone={() => done('Vigencia actualizada')} />}
      {modal?.type === 'types'  && <TypesModal access={modal.access} onClose={() => setModal(null)} onDone={() => done('Tipos actualizados')} />}
      {modal?.type === 'phone'  && <PhoneModal access={modal.access} onClose={() => setModal(null)} onDone={() => done('WhatsApp actualizado')} />}
      {confirm && (
        <ConfirmDialog loading={busy} onCancel={() => setConfirm(null)} onConfirm={runConfirm}
          tone={confirm.action === 'delete' ? 'danger' : confirm.access.active ? 'brand' : 'success'}
          icon={confirm.action === 'delete' ? Trash2 : Power}
          title={confirm.action === 'delete' ? 'Eliminar acceso' : confirm.access.active ? 'Pausar acceso' : 'Reactivar acceso'}
          confirmLabel={confirm.action === 'delete' ? 'Eliminar' : confirm.access.active ? 'Pausar' : 'Reactivar'}
          message={confirm.action === 'delete'
            ? <>Se eliminará <strong className="mono">{confirm.access.code}</strong> y su usuario.</>
            : confirm.access.active
              ? <>{confirm.access.label || 'El comprador'} no podrá pedir códigos hasta que lo reactives.{confirm.access.source === 'streamvault' ? ' Si renuevan el pedido en StreamVault, se reactiva solo.' : ''}</>
              : <>{confirm.access.label || 'El comprador'} podrá volver a pedir códigos.</>} />
      )}

      <style>{SV_CSS}</style>
    </div>
  )
}

const SV_CSS = `
.sv-connect-cta { display: flex; align-items: center; gap: 14px; padding: 16px 18px; margin-bottom: 16px; flex-wrap: wrap; border-color: var(--brand-line); }

/* Filtros */
.sv-filters { display: flex; flex-direction: column; gap: 10px; margin-bottom: 16px; }
.sv-filters-row { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
.sv-prov { width: auto !important; min-width: 190px; }
.sv-src { flex-shrink: 0; }
.sv-status { display: flex; gap: 6px; overflow-x: auto; flex: 1; min-width: 0; padding: 2px 0; }
.sv-chip {
  display: inline-flex; align-items: center; gap: 7px; padding: 7px 12px; border-radius: 99px; white-space: nowrap; cursor: pointer;
  font: inherit; font-size: .76rem; font-weight: 700; color: var(--text-secondary);
  background: var(--bg-key, var(--bg-card)); border: 1px solid var(--border);
  box-shadow: inset 0 1px 0 rgba(255,255,255,.04), 0 2px 0 rgba(0,0,0,.28); transition: color .15s, border-color .15s, background .15s;
}
[data-theme="light"] .sv-chip { background: #fff; box-shadow: inset 0 1px 0 #fff, 0 2px 0 rgba(15,15,40,.08); }
.sv-chip:hover { color: var(--text-primary); }
.sv-chip:active { transform: translateY(1px); }
.sv-chip-n { font-family: 'JetBrains Mono Variable', 'JetBrains Mono', monospace; font-size: .66rem; padding: 1px 6px; border-radius: 99px; background: var(--border-subtle, rgba(255,255,255,.06)); color: var(--text-muted); }
.sv-chip .sv-dot { width: 7px; height: 7px; border-radius: 99px; background: var(--c); box-shadow: 0 0 8px var(--c); }
.sv-chip.c-active  { --c: var(--color-success, #22c55e); }
.sv-chip.c-soon    { --c: var(--color-warn, #f59e0b); }
.sv-chip.c-expired { --c: var(--color-danger, #ef4444); }
.sv-chip.c-off     { --c: var(--text-muted); }
.sv-chip.on { color: var(--text-primary); border-color: var(--brand-line); background: var(--brand-soft); box-shadow: inset 0 0 0 1px var(--brand-line); }
.sv-chip.c-all.on { background: var(--brand-soft); }
.sv-chip.on .sv-chip-n { background: var(--brand); color: var(--brand-ink, #fff); }

/* Lista y tarjetas */
.sv-list { display: flex; flex-direction: column; gap: 14px; }
.sv-card {
  --st: var(--color-success, #22c55e);
  position: relative; border-radius: 18px; overflow: hidden;
  background: var(--bg-card); border: 1px solid var(--border);
  box-shadow: 0 1px 0 rgba(255,255,255,.03) inset, 0 10px 26px -18px rgba(0,0,0,.8);
  transition: border-color .2s, transform .2s;
}
[data-theme="light"] .sv-card { background: #fff; box-shadow: 0 1px 2px rgba(15,15,40,.05), 0 10px 26px -20px rgba(15,15,40,.35); }
.sv-card::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 3px; background: var(--st); opacity: .9; }
.sv-card:hover { border-color: var(--border-hover, var(--brand-line)); }
.sv-card.st-soon    { --st: var(--color-warn, #f59e0b); }
.sv-card.st-expired { --st: var(--color-danger, #ef4444); }
.sv-card.st-off     { --st: var(--text-muted); }
.sv-card.st-expired .sv-head, .sv-card.st-off .sv-head, .sv-card.st-expired .sv-grid, .sv-card.st-off .sv-grid { opacity: .72; }

.sv-head { display: flex; align-items: center; gap: 12px; padding: 14px 16px 12px 18px; }
.sv-plat {
  width: 40px; height: 40px; border-radius: 12px; flex-shrink: 0; display: grid; place-items: center; font-weight: 800; color: #fff;
  background: linear-gradient(135deg, var(--pc), color-mix(in srgb, var(--pc) 55%, #000)); box-shadow: 0 3px 0 color-mix(in srgb, var(--pc) 40%, #000);
}
.sv-head-main { flex: 1; min-width: 0; }
.sv-email { margin: 0; font-size: .9rem; font-weight: 700; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sv-sub { margin: 2px 0 0; font-size: .74rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sv-pills { display: flex; gap: 6px; flex-shrink: 0; }
.sv-pill { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border-radius: 99px; font-size: .7rem; font-weight: 700; border: 1px solid; white-space: nowrap; }
.sv-pill .sv-dot { width: 6px; height: 6px; border-radius: 99px; background: currentColor; }
.sv-pill.p-on      { color: var(--color-success, #22c55e); border-color: color-mix(in srgb, currentColor 35%, transparent); background: color-mix(in srgb, currentColor 10%, transparent); }
.sv-pill.p-soon    { color: var(--color-warn, #f59e0b);    border-color: color-mix(in srgb, currentColor 35%, transparent); background: color-mix(in srgb, currentColor 10%, transparent); }
.sv-pill.p-expired { color: var(--color-danger, #ef4444);  border-color: color-mix(in srgb, currentColor 35%, transparent); background: color-mix(in srgb, currentColor 10%, transparent); }
.sv-pill.p-off     { color: var(--text-muted); border-color: var(--border); background: transparent; }
.sv-pill.p-sv  { color: var(--cyan, #22d3ee); border-color: var(--cyan-line, rgba(34,211,238,.35)); background: var(--cyan-soft, rgba(34,211,238,.08)); }
.sv-pill.p-man { color: var(--text-secondary); border-color: var(--border); background: transparent; }

.sv-grid { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); margin: 0 16px 0 18px; border-top: 1px solid var(--border-subtle, var(--border)); }
.sv-cell { padding: 12px 12px 12px 0; min-width: 0; }
.sv-cell + .sv-cell { padding-left: 14px; border-left: 1px solid var(--border-subtle, var(--border)); }
.sv-k { margin: 0 0 4px; font-family: 'JetBrains Mono Variable', 'JetBrains Mono', monospace; font-size: .58rem; font-weight: 700; letter-spacing: .1em; text-transform: uppercase; color: var(--text-muted); }
.sv-v { margin: 0; font-size: .84rem; font-weight: 650; color: var(--text-primary); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sv-s { margin: 2px 0 0; font-size: .72rem; color: var(--text-muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.sv-bar { height: 4px; border-radius: 99px; margin: 6px 0 2px; background: var(--border-subtle, rgba(255,255,255,.06)); overflow: hidden; }
.sv-bar span { display: block; height: 100%; border-radius: inherit; background: var(--st); }

.sv-tags { display: flex; flex-wrap: wrap; gap: 6px; padding: 0 16px 12px 18px; }
.sv-tag { font-size: .66rem; font-weight: 700; padding: 3px 9px; border-radius: 99px; color: var(--text-secondary); background: var(--bg-elevated, transparent); border: 1px solid var(--border); }
.sv-warn { display: inline-flex; align-items: center; gap: 4px; font-size: .66rem; font-weight: 700; padding: 3px 9px; border-radius: 99px; color: var(--color-danger, #ef4444); border: 1px solid color-mix(in srgb, currentColor 35%, transparent); }

.sv-foot { display: flex; align-items: center; gap: 6px; padding: 10px 12px 10px 14px; border-top: 1px solid var(--border-subtle, var(--border)); background: color-mix(in srgb, var(--bg-elevated, transparent) 60%, transparent); }
[data-theme="light"] .sv-foot { background: #fafafc; }
.sv-act { display: inline-flex; align-items: center; gap: 6px; text-decoration: none; }
.sv-act.ok { color: var(--color-success, #22c55e); }
.sv-act.wa { color: #25d366; }
.sv-act.wa.off { opacity: .55; }

/* Menú «Más» */
.svm { position: relative; margin-left: auto; }
.svm-btn.on { color: var(--text-primary); border-color: var(--brand-line); }
.svm-pop {
  position: absolute; right: 0; bottom: calc(100% + 6px); z-index: 30; min-width: 210px; padding: 6px; border-radius: 14px;
  background: #17151f; border: 1px solid var(--border); box-shadow: 0 18px 40px rgba(0,0,0,.55); animation: svmIn .14s ease both;
}
[data-theme="light"] .svm-pop { background: #fff; box-shadow: 0 18px 40px rgba(15,15,40,.18); }
@keyframes svmIn { from { opacity: 0; transform: translateY(4px) } to { opacity: 1; transform: none } }
.svm-item { width: 100%; display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 10px; border: none; background: none; cursor: pointer; font: inherit; font-size: .8rem; font-weight: 600; color: var(--text-secondary); text-align: left; }
.svm-item:hover:not(:disabled) { background: var(--brand-soft); color: var(--text-primary); }
.svm-item:disabled { opacity: .45; cursor: default; }
.svm-item.t-warn { color: var(--color-warn, #f59e0b); }
.svm-item.t-ok { color: var(--color-success, #22c55e); }
.svm-item.t-danger { color: var(--color-danger, #ef4444); }

/* Tablet y móvil */
@media (max-width: 860px) {
  .sv-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .sv-cell:nth-child(3) { padding-left: 0; border-left: none; }
  .sv-cell:nth-child(n+3) { border-top: 1px solid var(--border-subtle, var(--border)); }
}
@media (max-width: 560px) {
  .sv-head { flex-wrap: wrap; padding: 14px 14px 10px 16px; }
  .sv-head-main { flex-basis: calc(100% - 56px); }
  .sv-pills { width: 100%; padding-left: 52px; }
  .sv-grid { margin: 0 14px 0 16px; }
  .sv-tags { padding: 0 14px 12px 16px; }
  .sv-foot { padding: 8px 10px; gap: 4px; }
  .sv-act { padding-left: 9px !important; padding-right: 9px !important; font-size: .74rem !important; }
  .svm-lbl { display: none; }
  .sv-prov { width: 100% !important; }
  .sv-src { width: 100%; }
  .sv-src > button { flex: 1; justify-content: center; }
  .hide-xs { display: none; }
}
@media (max-width: 380px) {
  .sv-act.wa span, .sv-act .lbl { display: none; }
}
`
