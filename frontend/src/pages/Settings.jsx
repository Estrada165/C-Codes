import { useState, useEffect } from 'react'
import { useAuth } from '../context/useAuth'
import { PageHeader } from '../components/ui'
import { resetAllGuides } from '../components/SectionHelp'
import StreamVaultConnect from '../components/StreamVaultConnect'
import NotificationsCard from '../components/NotificationsCard'
import { DARK_LEVELS, getDarkLevel, setDarkLevel } from '../lib/darkLevel'
import { PALETTE, HEX_RE, companionOf, isLight, splitBrandName } from '../lib/brand'
import { Moon, Sun, User, Lock, Check, Eye, EyeOff, AlertTriangle, Palette, Image as ImageIcon, RotateCcw, HelpCircle, Bell, Store } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
}

const PRESETS = PALETTE.map(p => p.hex)

const h2Style = { fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: 8 }

function Notice({ type, children }) {
  const ok = type === 'success'
  return (
    <div className="anim-pop" style={{
      background: ok ? 'var(--color-success-bg)' : 'var(--color-danger-bg)',
      border: `1px solid ${ok ? 'var(--color-success-border)' : 'var(--color-danger-border)'}`,
      color: ok ? 'var(--color-success)' : 'var(--color-danger)',
      borderRadius: 12, padding: '10px 14px', fontSize: '0.8rem', display: 'flex', alignItems: 'center', gap: 8,
    }}>
      {ok ? <Check size={14} /> : <AlertTriangle size={14} />} {children}
    </div>
  )
}

// ── Card "Mi panel" (solo proveedores) ─────────────────────
function BrandingCard() {
  const { brand, updateBrand, user } = useAuth()

  const [name,   setName]   = useState(brand.panel_name || '')
  const [logo,   setLogo]   = useState(brand.panel_logo_url || '')
  const [accent, setAccent] = useState(brand.panel_accent || '')
  const [logoOk, setLogoOk] = useState(true)
  const [saving, setSaving] = useState(false)
  const [done,   setDone]   = useState(false)
  const [error,  setError]  = useState('')

  // Si el branding llega después del primer render, sincroniza el formulario
  useEffect(() => {
    setName(brand.panel_name || '')
    setLogo(brand.panel_logo_url || '')
    setAccent(brand.panel_accent || '')
  }, [brand.panel_name, brand.panel_logo_url, brand.panel_accent])

  useEffect(() => { setLogoOk(true) }, [logo])

  const validAccent   = HEX_RE.test(accent)
  const previewAccent = validAccent ? accent : 'var(--brand)'
  const previewPair   = validAccent ? companionOf(accent) : 'var(--brand-2)'
  const previewInk    = validAccent && isLight(accent) ? '#15120a' : '#fff'
  const previewName   = name.trim() || 'StreamPanel'
  const [nameHead, nameTail] = splitBrandName(previewName)
  const initial       = (previewName[0] || 'S').toUpperCase()

  const handleSave = async (e) => {
    e.preventDefault()
    setError('')
    const logoTrim = logo.trim()
    if (logoTrim && !/^https?:\/\//i.test(logoTrim)) return setError('La URL del logo debe empezar por http:// o https://')
    if (accent && !HEX_RE.test(accent)) return setError('El color debe tener formato #RRGGBB')
    setSaving(true)
    const r = await updateBrand({
      panel_name:     name.trim(),
      panel_logo_url: logoTrim,
      panel_accent:   accent ? accent.toLowerCase() : '',
    })
    setSaving(false)
    if (r.error) return setError(r.error)
    setDone(true)
    setTimeout(() => setDone(false), 2500)
  }

  const handleReset = () => { setName(''); setLogo(''); setAccent('') }

  return (
    <div className="card card-accent anim-fade-up-1" style={{ padding: '24px', marginBottom: '16px' }} data-tour="set-brand">
      <h2 style={h2Style}><Palette size={17} /> Mi panel</h2>
      <p style={{ margin: '-10px 0 20px', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
        Personaliza cómo ven el panel tus distribuidores. El administrador siempre verá StreamPanel.
      </p>

      {/* Preview de la cabecera del sidebar */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '14px 16px', borderRadius: 14, background: 'var(--bg-elevated, var(--bg-card))', border: '1px solid var(--border)', marginBottom: 20 }}>
        {logo.trim() && logoOk ? (
          <img src={logo.trim()} alt="" onError={() => setLogoOk(false)}
            style={{ width: 38, height: 38, borderRadius: 10, objectFit: 'cover', border: '1px solid var(--border)' }} />
        ) : (
          <div style={{ width: 38, height: 38, borderRadius: 10, display: 'grid', placeItems: 'center', fontWeight: 800, color: previewInk,
            background: `linear-gradient(135deg, ${previewAccent}, color-mix(in srgb, ${previewAccent} 45%, ${previewPair}))`, boxShadow: `0 4px 14px -4px ${previewAccent}` }}>
            {logo.trim() ? <ImageIcon size={16} /> : initial}
          </div>
        )}
        <div style={{ minWidth: 0 }}>
          <p style={{ margin: 0, fontWeight: 800, fontSize: '0.95rem', color: 'var(--text-primary)', letterSpacing: '-0.02em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {nameHead}<span style={{ color: validAccent ? accent : 'var(--violet-light)' }}>{nameTail}</span>
          </p>
          <p className="mono" style={{ margin: 0, fontSize: '0.62rem', color: 'var(--text-muted)', letterSpacing: '0.08em' }}>VISTA PREVIA · {user?.name?.toUpperCase()}</p>
        </div>
        <div style={{ marginLeft: 'auto', width: 10, height: 10, borderRadius: '50%', background: previewAccent, boxShadow: `0 0 10px ${previewAccent}` }} />
      </div>

      <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
        <div>
          <label className="label">Nombre del panel</label>
          <input type="text" value={name} maxLength={40} onChange={e => setName(e.target.value)}
            className="input-field" placeholder="StreamPanel" />
        </div>

        <div>
          <label className="label">URL del logo</label>
          <input type="url" value={logo} maxLength={500} onChange={e => setLogo(e.target.value)}
            className="input-field" placeholder="https://i.postimg.cc/…/logo.png" />
          <p className="mono" style={{ margin: '6px 0 0', fontSize: '0.65rem', color: logo.trim() && !logoOk ? 'var(--color-danger)' : 'var(--text-muted)' }}>
            {logo.trim() && !logoOk ? 'No se pudo cargar la imagen. Usa el “enlace directo” de PostImages.' : 'Sube tu logo a postimages.org y pega el enlace directo (cuadrado, PNG o SVG).'}
          </p>
        </div>

        <div>
          <label className="label">Color de acento</label>
          <p style={{ margin: '0 0 10px', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
            Tiñe botones, enlaces y la segunda palabra del nombre. El “+” abre el selector libre.
          </p>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
            {PALETTE.map(({ name: label, hex: c, pair }) => {
              const active = accent.toLowerCase() === c
              return (
                <button key={c} type="button" onClick={() => setAccent(c)} aria-label={label} title={label}
                  style={{ width: 32, height: 32, borderRadius: 10, background: `linear-gradient(135deg, ${c} 40%, ${pair})`, cursor: 'pointer',
                    border: active ? '2px solid var(--text-primary)' : '1px solid var(--border)',
                    boxShadow: active ? `0 0 0 3px var(--bg-base), 0 0 14px ${c}` : 'inset 0 1px 0 rgba(255,255,255,0.25)',
                    display: 'grid', placeItems: 'center', color: isLight(c) ? '#15120a' : '#fff', transition: 'transform .15s' }}>
                  {active && <Check size={14} />}
                </button>
              )
            })}
            <label style={{ position: 'relative', width: 32, height: 32, borderRadius: 10, border: '1px dashed var(--border)', overflow: 'hidden', cursor: 'pointer',
              background: validAccent && !PRESETS.includes(accent.toLowerCase()) ? accent : 'transparent', display: 'grid', placeItems: 'center' }}
              title="Color personalizado">
              <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>+</span>
              <input type="color" value={HEX_RE.test(accent) ? accent : '#8b5cf6'} onChange={e => setAccent(e.target.value)}
                style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
            </label>
            <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{accent || 'por defecto'}</span>
          </div>
        </div>

        {error && <Notice type="error">{error}</Notice>}
        {done  && <Notice type="success">Panel actualizado — tus distribuidores ya lo ven</Notice>}

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <button type="submit" className="btn-primary" style={{ padding: '12px 24px' }} disabled={saving}>
            {saving ? <><span className="spinner" /> Guardando...</> : done ? <><Check size={15} /> Guardado</> : 'Guardar panel'}
          </button>
          <button type="button" className="btn-ghost" onClick={handleReset} disabled={saving}>
            <RotateCcw size={14} /> Restablecer
          </button>
        </div>
      </form>
    </div>
  )
}

// ── Color personal (distribuidor / admin) ──────────────────
function PersonalAccent() {
  const { brand, accentPref, setPersonalAccent, user } = useAuth()
  const providerAccent = user?.role === 'admin' ? null : brand.panel_accent
  const current = accentPref || providerAccent || ''
  return (
    <div style={{ marginTop: 16 }}>
      <p style={{ margin: '0 0 3px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>Color del panel</p>
      <p style={{ margin: '0 0 12px', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
        {accentPref
          ? 'Estás usando tu propio color. Solo cambia cómo lo ves tú, en este dispositivo.'
          : providerAccent ? 'Estás viendo el color de tu proveedor. Puedes elegir otro solo para ti.' : 'Elige el color con el que quieres ver el panel.'}
      </p>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
        {PALETTE.map(({ name, hex, pair }) => {
          const active = current.toLowerCase() === hex
          return (
            <button key={hex} type="button" title={name} aria-label={name} onClick={() => setPersonalAccent(hex)}
              style={{ width: 32, height: 32, borderRadius: 10, cursor: 'pointer', display: 'grid', placeItems: 'center',
                background: `linear-gradient(135deg, ${hex} 40%, ${pair})`, color: isLight(hex) ? '#15120a' : '#fff',
                border: active ? '2px solid var(--text-primary)' : '1px solid var(--border)',
                boxShadow: active ? `0 0 0 3px var(--bg-base), 0 0 14px ${hex}` : 'inset 0 1px 0 rgba(255,255,255,0.25)' }}>
              {active && <Check size={14} />}
            </button>
          )
        })}
        <label title="Color personalizado" style={{ position: 'relative', width: 32, height: 32, borderRadius: 10, border: '1px dashed var(--border)', overflow: 'hidden', cursor: 'pointer', display: 'grid', placeItems: 'center',
          background: HEX_RE.test(current) && !PRESETS.includes(current.toLowerCase()) ? current : 'transparent' }}>
          <span style={{ fontSize: '0.9rem', color: 'var(--text-muted)' }}>+</span>
          <input type="color" value={HEX_RE.test(current) ? current : '#8b5cf6'} onChange={e => setPersonalAccent(e.target.value)}
            style={{ position: 'absolute', inset: 0, opacity: 0, cursor: 'pointer' }} />
        </label>
        {accentPref && (
          <button type="button" className="btn-ghost btn-sm" onClick={() => setPersonalAccent(null)}>
            <RotateCcw size={13} /> {providerAccent ? 'Usar el de mi proveedor' : 'Restablecer'}
          </button>
        )}
      </div>
    </div>
  )
}

export default function Settings() {
  const { user, theme, toggleTheme, updateUser } = useAuth()

  const [nameVal,    setNameVal]    = useState(user?.name || '')
  const [savingName, setSavingName] = useState(false)
  const [nameDone,   setNameDone]   = useState(false)
  const [nameError,  setNameError]  = useState('')

  const [passForm,   setPassForm]   = useState({ current: '', newPass: '', confirm: '' })
  const [showPass,   setShowPass]   = useState(false)
  const [savingPass, setSavingPass] = useState(false)
  const [passDone,   setPassDone]   = useState(false)
  const [passError,  setPassError]  = useState('')

  const handleSaveName = async (e) => {
    e.preventDefault()
    if (!nameVal.trim()) return
    setSavingName(true)
    setNameError('')
    try {
      const res  = await fetch(`${API}/users/me/name`, {
        method:  'PATCH',
        headers: authHeaders(),
        body:    JSON.stringify({ name: nameVal.trim() }),
      })
      const data = await res.json()
      if (!res.ok) { setNameError(data.message || 'Error al guardar'); setSavingName(false); return }

      updateUser({ name: nameVal.trim() })
      setNameDone(true)
      setTimeout(() => setNameDone(false), 2500)
    } catch {
      setNameError('Error de conexión')
    }
    setSavingName(false)
  }

  const handleSavePass = async (e) => {
    e.preventDefault()
    setPassError('')
    if (passForm.newPass !== passForm.confirm) return setPassError('Las contraseñas no coinciden.')
    if (passForm.newPass.length < 6) return setPassError('Mínimo 6 caracteres.')
    setSavingPass(true)
    try {
      const res  = await fetch(`${API}/users/me/password`, {
        method:  'PATCH',
        headers: authHeaders(),
        body:    JSON.stringify({ current: passForm.current, newPass: passForm.newPass }),
      })
      const data = await res.json()
      if (!res.ok) { setPassError(data.message || 'Error al cambiar contraseña'); setSavingPass(false); return }

      setPassDone(true)
      setPassForm({ current: '', newPass: '', confirm: '' })
      setTimeout(() => setPassDone(false), 2500)
    } catch {
      setPassError('Error de conexión')
    }
    setSavingPass(false)
  }

  const isProvider     = user?.role === 'proveedor'
  const isDistribuidor = user?.role === 'distribuidor'

  // Pestañas según el rol (en PC arriba; en móvil se deslizan de lado)
  const tabs = [
    isProvider      && { id: 'panel',          label: 'Mi panel',          icon: Palette,   tour: 'tab-panel' },
    isProvider      && { id: 'tienda',         label: 'StreamVault',  icon: Store,    tour: 'tab-store' },
    { id: 'apariencia',     label: 'Apariencia',     icon: theme === 'dark' ? Moon : Sun, tour: 'tab-look' },
    { id: 'notificaciones', label: 'Notificaciones', icon: Bell,                          tour: 'tab-notif' },
    !isDistribuidor && { id: 'perfil',    label: 'Perfil',    icon: User },
    !isDistribuidor && { id: 'seguridad', label: 'Seguridad', icon: Lock, tour: 'tab-security' },
    { id: 'ayuda', label: 'Guías', icon: HelpCircle },
  ].filter(Boolean)
  const fromHash = () => (typeof window !== 'undefined' ? window.location.hash.replace('#', '') : '')
  const [tab, setTab] = useState(() => {
    const h = fromHash()
    if (tabs.some(t => t.id === h)) return h
    try { const saved = sessionStorage.getItem('sp_settings_tab'); if (tabs.some(t => t.id === saved)) return saved } catch { /* ignore */ }
    return tabs[0].id
  })
  const pick = (id) => {
    setTab(id)
    try { sessionStorage.setItem('sp_settings_tab', id); window.history.replaceState(null, '', `#${id}`) } catch { /* ignore */ }
  }
  useEffect(() => {
    const onHash = () => { const h = fromHash(); if (tabs.some(t => t.id === h)) setTab(h) }
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  })
  const [level, setLevel] = useState(getDarkLevel)
  const chooseLevel = (id) => { setLevel(id); setDarkLevel(id); if (theme !== 'dark') toggleTheme() }

  return (
    <div style={{ maxWidth: '860px' }}>
      <PageHeader eyebrow={['Cuenta', 'Configuración']} title="Configuración" help="settings" />

      <div className="set-tabs anim-fade-up-1" role="tablist">
        {tabs.map(t => {
          const Icon = t.icon
          return (
            <button key={t.id} type="button" role="tab" aria-selected={tab === t.id} data-tour={t.tour}
              className={`set-tab${tab === t.id ? ' on' : ''}`} onClick={() => pick(t.id)}>
              <Icon size={15} /> {t.label}
            </button>
          )
        })}
      </div>

      {tab === 'panel'  && isProvider && <BrandingCard />}
      {tab === 'tienda' && isProvider && <StreamVaultConnect user={user} />}

      {tab === 'apariencia' && (
        <div className="card anim-fade-up-1" style={{ padding: '24px', marginBottom: '16px' }} data-tour="set-look">
          <h2 style={h2Style}>
            {theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />} Apariencia
          </h2>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap', padding: '16px 18px', borderRadius: 14, background: 'var(--brand-softer, transparent)', border: '1px solid var(--border)' }}>
            <div>
              <p style={{ margin: '0 0 3px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
                Modo {theme === 'dark' ? 'oscuro' : 'claro'}
              </p>
              <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                {theme === 'dark' ? 'Interfaz oscura, ideal para trabajar de noche' : 'Interfaz clara, mejor visibilidad de día'}
              </p>
            </div>
            <button type="button" onClick={toggleTheme} className="btn-ghost">
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
              Cambiar a modo {theme === 'dark' ? 'claro' : 'oscuro'}
            </button>
          </div>

          <p className="label" style={{ margin: '20px 0 0' }}>Intensidad del modo oscuro</p>
          <div className="dl-grid" role="radiogroup" aria-label="Intensidad del modo oscuro">
            {DARK_LEVELS.map(l => (
              <button key={l.id} type="button" role="radio" aria-checked={level === l.id}
                className={`dl-opt${level === l.id ? ' on' : ''}`} onClick={() => chooseLevel(l.id)}>
                <span className="dl-swatch" style={{ background: l.bg }} />
                <span className="dl-name">{l.label}</span>
                <span className="dl-hint">{l.hint}</span>
              </button>
            ))}
          </div>

          {!isProvider && <PersonalAccent />}
        </div>
      )}

      {tab === 'notificaciones' && <NotificationsCard user={user} />}

      {tab === 'perfil' && !isDistribuidor && (
        <div className="card anim-fade-up-1" style={{ padding: '24px', marginBottom: '16px' }}>
          <h2 style={h2Style}><User size={17} /> Perfil</h2>
          <form onSubmit={handleSaveName} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="label">Nombre</label>
              <input type="text" value={nameVal} onChange={e => setNameVal(e.target.value)}
                className="input-field" placeholder="Tu nombre" required />
            </div>
            <div>
              <label className="label">Correo electrónico</label>
              <input type="email" value={user?.email || ''} className="input-field" disabled
                style={{ opacity: 0.5, cursor: 'not-allowed' }} />
              <p className="mono" style={{ margin: '6px 0 0', fontSize: '0.65rem', color: 'var(--text-muted)' }}>
                El correo no se puede modificar
              </p>
            </div>

            {nameError && <Notice type="error">{nameError}</Notice>}
            {nameDone  && <Notice type="success">Nombre actualizado correctamente</Notice>}

            <div>
              <button type="submit" className="btn-primary" style={{ padding: '12px 24px' }} disabled={savingName}>
                {savingName ? <><span className="spinner" /> Guardando...</> : nameDone ? <><Check size={15} /> Guardado</> : 'Guardar cambios'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'seguridad' && !isDistribuidor && (
        <div className="card anim-fade-up-1" style={{ padding: '24px' }} data-tour="set-security">
          <h2 style={h2Style}><Lock size={17} /> Seguridad</h2>
          <form onSubmit={handleSavePass} style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
            <div>
              <label className="label">Contraseña actual</label>
              <div style={{ position: 'relative' }}>
                <input type={showPass ? 'text' : 'password'} value={passForm.current}
                  onChange={e => setPassForm({ ...passForm, current: e.target.value })}
                  className="input-field" style={{ paddingRight: 48 }} placeholder="••••••••" required />
                <button type="button" onClick={() => setShowPass(!showPass)}
                  style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 4 }}>
                  {showPass ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>
            <div>
              <label className="label">Nueva contraseña</label>
              <input type="password" value={passForm.newPass}
                onChange={e => setPassForm({ ...passForm, newPass: e.target.value })}
                className="input-field" placeholder="Mínimo 6 caracteres" required />
            </div>
            <div>
              <label className="label">Confirmar nueva contraseña</label>
              <input type="password" value={passForm.confirm}
                onChange={e => setPassForm({ ...passForm, confirm: e.target.value })}
                className="input-field" placeholder="Repite la contraseña" required />
            </div>

            {passError && <Notice type="error">{passError}</Notice>}
            {passDone  && <Notice type="success">Contraseña actualizada correctamente</Notice>}

            <div>
              <button type="submit" className="btn-primary" style={{ padding: '12px 24px' }} disabled={savingPass}>
                {savingPass ? <><span className="spinner" /> Cambiando...</> : 'Cambiar contraseña'}
              </button>
            </div>
          </form>
        </div>
      )}

      {tab === 'ayuda' && (
        <div className="card anim-fade-up-1" style={{ padding: '20px 24px', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
          <div style={{ minWidth: 0 }}>
            <h2 style={{ ...h2Style, marginBottom: 4 }}><HelpCircle size={17} /> Guías y ayudas</h2>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              Vuelve a mostrar la guía de inicio y la ayuda de cada sección.
            </p>
          </div>
          <button type="button" className="btn-ghost" onClick={() => { resetAllGuides(user?.id); window.location.assign('/app') }}>
            <RotateCcw size={15} /> Ver guías otra vez
          </button>
        </div>
      )}
    </div>
  )
}
