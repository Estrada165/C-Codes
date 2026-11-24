import { useState, useEffect, useRef } from 'react'
import { useNavigate, Link, useSearchParams } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, LogIn, Moon, Sun } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import StreamLogo from '../components/StreamLogo'
import { BrandName } from '../components/BrandMark'
import { Notice } from '../components/ui'
import { PanelLogo } from '../components/BrandMark'
import { applyBrandToDom } from '../lib/brand'
import { readKickNotice, clearKickNotice } from '../lib/suspension'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export default function Login() {
  // ?ref=DIST-XXXX → abre directamente la pestaña de distribuidor con el código puesto.
  // El código se recuerda en el dispositivo: si luego abre la app instalada o la URL
  // normal (sin ?ref), igual ve la marca de su proveedor y su código ya escrito.
  const [params] = useSearchParams()
  const urlRef   = (params.get('ref') || '').toUpperCase().replace(/[^A-Z0-9-]/g, '')
  const [refCode, setRefCode] = useState(() => {
    if (urlRef) { try { localStorage.setItem('sp_last_ref', urlRef) } catch { /* ignore */ } return urlRef }
    try { return localStorage.getItem('sp_last_ref') || '' } catch { return '' }
  })

  // Si lo sacaron por suspensión, se muestra el motivo (una sola vez)
  const [kick] = useState(readKickNotice)
  useEffect(() => { clearKickNotice() }, [])

  const [tab,     setTab]     = useState(kick ? (kick.code === 'ACCOUNT_SUSPENDED' ? 'normal' : 'distribuidor') : refCode ? 'distribuidor' : 'normal')
  const [show,    setShow]    = useState(false)
  const [form,    setForm]    = useState({ email: '', password: '' })
  const [code,    setCode]    = useState(refCode)
  const [refBrand, setRefBrand] = useState(null)   // marca del proveedor del enlace
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState(kick?.message || '')
  const { login, theme, toggleTheme } = useAuth()
  const navigate = useNavigate()

  // Con ?ref= mostramos la marca del proveedor dueño de ese código (solo nombre, logo y color)
  useEffect(() => {
    if (!refCode) return
    fetch(`${API}/public/brand?ref=${encodeURIComponent(refCode)}`)
      .then(r => r.ok ? r.json() : null)
      .then(b => {
        if (!b || (!b.panel_name && !b.panel_logo_url && !b.panel_accent)) return
        setRefBrand(b)
        if (b.panel_accent) applyBrandToDom(b.panel_accent)
        if (b.panel_name) document.title = b.panel_name
      })
      .catch(() => {})
  }, [refCode])

  // "No soy yo": olvida el código recordado y vuelve al login genérico
  const forgetRef = () => {
    try { localStorage.removeItem('sp_last_ref') } catch { /* ignore */ }
    setRefCode(''); setCode(''); setRefBrand(null); applyBrandToDom(null); document.title = 'StreamPanel'
  }

  const handleNormal = async (e) => {
    e.preventDefault()
    setError(''); setLoading(true)
    const result = await login(form.email, form.password)
    if (result.ok) navigate('/app')
    else { setError(result.error); setLoading(false) }
  }

  const handleDistribuidor = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    setError(''); setLoading(true)
    try {
      const res  = await fetch(`${API}/auth/distribuidor`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code: code.trim().toUpperCase() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Código inválido'); setLoading(false); return }
      try { localStorage.setItem('sp_last_ref', code.trim().toUpperCase()) } catch { /* ignore */ }
      localStorage.setItem('sp_token', data.token)
      localStorage.setItem('sp_user',  JSON.stringify(data.user))
      window.location.href = '/app'
    } catch {
      setError('Error de conexión'); setLoading(false)
    }
  }

  // Enlaces de StreamVault (SV-…): el comprador entra solo, sin tocar «Acceder»
  const autoTried = useRef(false)
  useEffect(() => {
    if (autoTried.current || kick || !urlRef.startsWith('SV-')) return
    autoTried.current = true
    handleDistribuidor({ preventDefault() {} })
  }, [])

  return (
    <div className="auth-page">
      <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
      <div className="auth-glow" />

      <button onClick={toggleTheme} className="btn-ghost btn-icon auth-theme" aria-label="Cambiar tema">
        {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
      </button>

      <div className="auth-box">
        <div className="anim-fade-up" style={{ textAlign: 'center', marginBottom: 28 }}>
          <div className="auth-logo">{refBrand?.panel_logo_url ? <PanelLogo size={64} src={refBrand.panel_logo_url} /> : <StreamLogo size={64} />}</div>
          <h1 className="auth-title"><BrandName name={refBrand?.panel_name || undefined} /></h1>
          <p className="auth-sub">{refBrand ? 'Acceso para distribuidores' : 'Gestión inteligente de accesos'}</p>
        </div>

        <div className="seg auth-tabs anim-fade-up-1">
          <button className={tab === 'normal' ? 'active' : ''} onClick={() => { setTab('normal'); setError('') }}>
            <LogIn size={14} /> Acceso normal
          </button>
          <button className={tab === 'distribuidor' ? 'active' : ''} onClick={() => { setTab('distribuidor'); setError('') }}>
            <KeyRound size={14} /> Código distribuidor
          </button>
        </div>

        <div className="card auth-card anim-fade-up-1">
          {tab === 'normal' && (
            <form onSubmit={handleNormal}>
              <div style={{ marginBottom: 16 }}>
                <label className="label">Correo electrónico</label>
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="tu@correo.com" className="input-field" required autoComplete="email" />
              </div>
              <div style={{ marginBottom: 22 }}>
                <label className="label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input type={show ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••••" className="input-field" style={{ paddingRight: 48 }} required autoComplete="current-password" />
                  <button type="button" onClick={() => setShow(!show)} className="input-eye" aria-label={show ? 'Ocultar' : 'Mostrar'}>
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {error && <Notice tone="danger" style={{ marginBottom: 16 }}>{error}</Notice>}

              <button type="submit" className="btn-primary" style={{ width: '100%', padding: 15 }} disabled={loading}>
                {loading ? <><span className="spinner" /> Verificando...</> : 'Iniciar sesión'}
              </button>

              <p className="auth-foot">
                ¿No tienes cuenta? <Link to="/register" className="link">Regístrate aquí</Link>
              </p>
            </form>
          )}

          {tab === 'distribuidor' && (
            <form onSubmit={handleDistribuidor}>
              <div style={{ textAlign: 'center', marginBottom: 22 }}>
                <div className="confirm-icon brand" style={{ width: 52, height: 52 }}><KeyRound size={22} /></div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                  Ingresa el código que te dio tu proveedor para ver tus correos asignados.
                </p>
              </div>

              <div style={{ marginBottom: 22 }}>
                <label className="label">Código de acceso</label>
                <input type="text" value={code} maxLength={20} autoFocus required
                  onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                  placeholder="DIST-X7K2AB" className="input-field mono code-input" />
              </div>

              {error && <Notice tone="danger" style={{ marginBottom: 16 }}>{error}</Notice>}

              <button type="submit" className="btn-primary" style={{ width: '100%', padding: 15 }} disabled={loading || !code.trim()}>
                {loading ? <><span className="spinner" /> Verificando código...</> : <><KeyRound size={16} /> Acceder</>}
              </button>
              {refCode && !urlRef && (
                <p className="auth-foot" style={{ marginTop: 16, paddingTop: 14 }}>
                  ¿No es tu código? <button type="button" onClick={forgetRef} className="link" style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 0, font: 'inherit' }}>Usar otro</button>
                </p>
              )}
            </form>
          )}
        </div>

        <p className="mono auth-legal">Acceso restringido · solo usuarios autorizados</p>
      </div>
    </div>
  )
}