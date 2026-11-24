// StreamPanel · Ventas StreamVault
// Accesos que crean las tiendas StreamVault al vender una cuenta (y los manuales, para comparar).
// Proveedor: los suyos. Admin: todos, con filtro por proveedor.
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Store, Copy, Check, Link2, Clock, CalendarClock, Power, Trash2, Phone, Mail, ShieldCheck, RefreshCw,
  KeyRound, Activity, ListChecks, User, Hash, Plug, Hand, AlertTriangle, InfinityIcon, Sparkles,
} from 'lucide-react'
import { useAuth } from '../context/useAuth'
import { toast } from '../components/Toaster'
import {
  PageHeader, Tiles, Notice, Modal, ConfirmDialog, Chip, CheckRow, IconBtn, SearchInput, EmptyState,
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

/* ══ Página ═════════════════════════════════════════════ */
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
  const bySource = (list || []).filter(a => source === 'all' || a.source === source)
  const filtered = bySource.filter(a => {
    if (provider && a.provider?.id !== provider) return false
    const st = stateOf(a).key
    if (status === 'active' && !(st === 'on' || st === 'soon')) return false
    if (status === 'expired' && st !== 'expired') return false
    if (status === 'off' && st !== 'off') return false
    if (!q) return true
    return [a.code, a.label, a.phone, a.meta?.orderCode, a.meta?.store, a.meta?.productName, a.provider?.name, ...a.assignments.map(x => x.email?.email)]
      .some(v => (v || '').toLowerCase().includes(q))
  })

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
    <div style={{ maxWidth: 980 }}>
      <PageHeader
        eyebrow={[isAdmin ? 'Admin' : 'Proveedor', 'StreamVault']}
        title={isAdmin ? 'Accesos StreamVault' : 'Ventas StreamVault'}
        subtitle="Accesos al bot que se crean solos al vender una cuenta en StreamVault"
        actions={<>
          <TourButton id={isAdmin ? 'sv-sales-admin' : 'sv-sales'} user={user} />
          <button className="btn-ghost" onClick={() => { setList(null); load() }}><RefreshCw size={15} /> Actualizar</button>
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

        <div className="toolbar anim-fade-up-2" style={{ flexWrap: 'wrap' }}>
          <SearchInput value={search} onChange={setSearch} className="" style={{ flex: 1, minWidth: 220, marginBottom: 0 }} placeholder="Correo, cliente, WhatsApp, pedido…" />
          {isAdmin && providers.length > 1 && (
            <select data-tour="sv-provider" className="input-field" value={provider} onChange={e => setProvider(e.target.value)} style={{ width: 'auto', minWidth: 170 }} aria-label="Proveedor">
              <option value="">Todos los proveedores</option>
              {providers.map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
          )}
          <div className="seg" data-tour="sv-filter">
            <button className={source === 'streamvault' ? 'active' : ''} onClick={() => setSource('streamvault')}><Store size={13} /> StreamVault <span className="count">{svAll.length}</span></button>
            <button className={source === 'manual' ? 'active' : ''} onClick={() => setSource('manual')}><Hand size={13} /> Manual <span className="count">{(list || []).length - svAll.length}</span></button>
            <button className={source === 'all' ? 'active' : ''} onClick={() => setSource('all')}>Todos</button>
          </div>
          <select className="input-field" value={status} onChange={e => setStatus(e.target.value)} style={{ width: 'auto', minWidth: 140 }} aria-label="Estado">
            <option value="all">Todos los estados</option>
            <option value="active">Activos</option>
            <option value="expired">Vencidos</option>
            <option value="off">Pausados</option>
          </select>
        </div>

        {filtered.length === 0 ? (
          <EmptyState icon={Store}
            title={bySource.length ? 'Sin resultados' : source === 'manual' ? 'Sin accesos manuales' : 'Aún no hay ventas por StreamVault'}
            text={bySource.length ? 'Prueba con otra búsqueda o filtro.' : source === 'manual'
              ? 'Los códigos que creas en «Códigos acceso» aparecen aquí.'
              : 'Cuando vendas en tu tienda una cuenta con el bot activado, el acceso del comprador aparecerá aquí al instante.'} />
        ) : (
          <div className="anim-fade-up-2" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {filtered.map((a, i) => {
              const st = stateOf(a)
              const as = a.assignments[0]
              const plat = as?.platform
              const isSV = a.source === 'streamvault'
              const types = as?.allowedTypes?.length ? as.allowedTypes : []
              return (
                <div key={a.id} className={`card code-card sv-row${st.key === 'off' || st.key === 'expired' ? ' is-off' : ''}`} data-tour={i === 0 ? 'sv-row' : undefined}>
                  <div className="icon-box sv-plat" style={{ width: 42, height: 42, '--pc': plat?.color || 'var(--brand)' }}>
                    {(plat?.name || '?').slice(0, 1).toUpperCase()}
                  </div>

                  <div className="code-card-info">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                      <span className="mono sv-email">{as?.email?.email || a.meta?.email || 'Sin correo'}</span>
                      {plat && <span className="badge badge-violet">{plat.name}</span>}
                      <span className={`badge ${isSV ? 'badge-cyan' : 'badge-gray'}`}>{isSV ? <><Store size={10} /> StreamVault</> : <><Hand size={10} /> Manual</>}</span>
                      <span className={`badge ${st.badge}`}>{st.label}</span>
                    </div>
                    <div className="group-meta sv-meta" style={{ marginTop: 5 }}>
                      <span><User size={11} /> {a.label || 'Sin nombre'}</span>
                      {a.phone && <span className="mono"><Phone size={10} /> {a.phone}</span>}
                      {isAdmin && a.provider && <span><KeyRound size={10} /> {a.provider.name}</span>}
                      {a.meta?.store && <span title="Distribuidor que lo vendió en la tienda"><Store size={10} /> {a.meta.store}</span>}
                      {a.meta?.orderCode && <span className="mono"><Hash size={10} /> {a.meta.orderCode}</span>}
                      {a.expiresAt && <span><Clock size={10} /> {fDate(a.expiresAt)}</span>}
                      <span title={a.lastRequestAt ? `Último: ${timeAgo(a.lastRequestAt, true)}` : 'Aún no pide códigos'}><Activity size={10} /> {a.requests} código{a.requests !== 1 ? 's' : ''}{a.lastRequestAt ? ` · ${timeAgo(a.lastRequestAt)}` : ''}</span>
                      {as?.email && as.email.ok === false && <span style={{ color: 'var(--color-danger)' }}><AlertTriangle size={10} /> el correo no conecta</span>}
                    </div>
                    {types.length > 0 && (
                      <div className="sv-types">{types.map(t => <span key={t}>{TYPE_LABELS[t] || t}</span>)}</div>
                    )}
                  </div>

                  <div className="code-card-actions" data-tour={i === 0 ? 'sv-actions' : undefined}>
                    <IconBtn title="Copiar enlace de acceso" size={36} tone={copied === a.id ? 'success' : 'brand'} onClick={() => copyLink(a)}>
                      {copied === a.id ? <Check size={15} /> : <Link2 size={15} />}
                    </IconBtn>
                    <IconBtn title="Enviar enlace por WhatsApp" tone="wa" solid={!!a.phone} size={36} href={wa(a.phone, buyerMessage(a))}><WhatsAppIcon size={16} /></IconBtn>
                    <IconBtn title="Editar WhatsApp" tone="wa" size={36} onClick={() => setModal({ type: 'phone', access: a })}><Phone size={14} /></IconBtn>
                    <IconBtn title="Vigencia" size={36} onClick={() => setModal({ type: 'expiry', access: a })}><CalendarClock size={15} /></IconBtn>
                    <IconBtn title="Tipos de código" size={36} onClick={() => setModal({ type: 'types', access: a })} disabled={!as}><ShieldCheck size={15} /></IconBtn>
                    <IconBtn title="Probar el correo" size={36} onClick={() => testEmail(a)} disabled={!as?.email || testing === a.id}>
                      {testing === a.id ? <span className="spinner" style={{ width: 14, height: 14 }} /> : <Mail size={15} />}
                    </IconBtn>
                    <IconBtn title={a.active ? 'Pausar acceso' : 'Reactivar acceso'} tone={a.active ? 'warn' : 'success'} size={36} onClick={() => setConfirm({ action: 'toggle', access: a })}><Power size={15} /></IconBtn>
                    {!isSV && <IconBtn title="Eliminar acceso" tone="danger" size={36} onClick={() => setConfirm({ action: 'delete', access: a })}><Trash2 size={15} /></IconBtn>}
                  </div>
                </div>
              )
            })}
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

      <style>{`
        .sv-connect-cta { display: flex; align-items: center; gap: 14px; padding: 16px 18px; margin-bottom: 16px; flex-wrap: wrap; border-color: var(--brand-line); }
        .sv-plat { font-weight: 800; color: #fff; background: linear-gradient(135deg, var(--pc), color-mix(in srgb, var(--pc) 55%, #000)); border: none; box-shadow: 0 3px 0 color-mix(in srgb, var(--pc) 45%, #000); }
        .sv-email { font-size: .86rem; font-weight: 700; color: var(--text-primary); word-break: break-all; }
        .sv-meta { display: flex; flex-wrap: wrap; gap: 4px 12px; }
        .sv-meta > span { display: inline-flex; align-items: center; gap: 4px; }
        .sv-types { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 8px; }
        .sv-types span { font-size: .64rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; color: var(--text-secondary); background: var(--bg-elevated, transparent); border: 1px solid var(--border); }
        .sv-row .code-card-actions { flex-wrap: wrap; justify-content: flex-end; max-width: 330px; }
        @media (max-width: 768px) { .sv-row .code-card-actions { max-width: none; } }
      `}</style>
    </div>
  )
}
