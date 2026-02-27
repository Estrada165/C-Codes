import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Eye, EyeOff, KeyRound, LogIn } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import StreamLogo from '../components/StreamLogo'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export default function Login() {
  const [tab,     setTab]     = useState('normal')
  const [show,    setShow]    = useState(false)
  const [form,    setForm]    = useState({ email: '', password: '' })
  const [code,    setCode]    = useState('')
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const { login } = useAuth()
  const navigate  = useNavigate()

  const handleNormal = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    await new Promise(r => setTimeout(r, 600))
    const result = await login(form.email, form.password)
    if (result.ok) {
      navigate('/app')
    } else {
      setError(result.error)
      setLoading(false)
    }
  }

  const handleDistribuidor = async (e) => {
    e.preventDefault()
    if (!code.trim()) return
    setError('')
    setLoading(true)
    try {
      const res  = await fetch(`${API}/auth/distribuidor`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ code: code.trim().toUpperCase() }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Código inválido'); setLoading(false); return }
      localStorage.setItem('sp_token', data.token)
      localStorage.setItem('sp_user',  JSON.stringify(data.user))
      window.location.href = '/app'
    } catch {
      setError('Error de conexión')
      setLoading(false)
    }
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', position: 'relative', overflow: 'hidden' }}>
      <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', top: '-80px', left: '50%', transform: 'translateX(-50%)', width: '700px', height: '400px', background: 'radial-gradient(ellipse, rgba(124,58,237,0.18) 0%, transparent 65%)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 10 }}>

        {/* Logo */}
        <div className="anim-fade-up" style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ display: 'inline-block', position: 'relative', marginBottom: '20px' }}>
            <div style={{ position: 'absolute', inset: '-8px', borderRadius: '20px', background: 'rgba(124,58,237,0.25)', filter: 'blur(16px)' }} />
            <StreamLogo size={60} style={{ position: 'relative', zIndex: 1 }} />
          </div>
          <h1 style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.04em', margin: '0 0 6px' }}>
            Stream<span style={{ color: '#a855f7' }}>Panel</span>
          </h1>
          <p className="mono" style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>gestión inteligente de cuentas</p>
        </div>

        {/* Tabs */}
        <div className="anim-fade-up-1" style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, marginBottom: 16 }}>
          {[
            { id: 'normal',       label: 'Acceso normal',      icon: <LogIn    size={14} /> },
            { id: 'distribuidor', label: 'Código distribuidor', icon: <KeyRound size={14} /> },
          ].map(t => (
            <button key={t.id} onClick={() => { setTab(t.id); setError('') }}
              style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7, padding: '11px 8px', borderRadius: 14, border: `1px solid ${tab === t.id ? 'rgba(124,58,237,0.5)' : 'var(--border)'}`, background: tab === t.id ? 'rgba(124,58,237,0.15)' : 'rgba(255,255,255,0.02)', color: tab === t.id ? '#c4b5fd' : 'var(--text-muted)', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', fontFamily: 'Outfit, sans-serif', transition: 'all 0.2s' }}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>

        {/* Card */}
        <div className="anim-fade-up-1" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '24px', padding: '36px', backdropFilter: 'blur(20px)' }}>

          {/* Normal login */}
          {tab === 'normal' && (
            <form onSubmit={handleNormal}>
              <div style={{ marginBottom: 18 }}>
                <label className="label">Correo electrónico</label>
                <input type="email" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })}
                  placeholder="tu@correo.com" className="input-field" required />
              </div>
              <div style={{ marginBottom: 24 }}>
                <label className="label">Contraseña</label>
                <div style={{ position: 'relative' }}>
                  <input type={show ? 'text' : 'password'} value={form.password} onChange={e => setForm({ ...form, password: e.target.value })}
                    placeholder="••••••••••" className="input-field" style={{ paddingRight: 48 }} required />
                  <button type="button" onClick={() => setShow(!show)}
                    style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 4 }}>
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
              </div>

              {error && <ErrorBox msg={error} />}

              <button type="submit" className="btn-primary" style={{ width: '100%', padding: 15 }} disabled={loading}>
                {loading ? <><span className="spinner" /> Verificando...</> : 'Iniciar sesión'}
              </button>

              <div style={{ marginTop: 20, paddingTop: 20, borderTop: '1px solid var(--border)', textAlign: 'center' }}>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                  ¿No tienes cuenta?{' '}
                  <Link to="/register" style={{ color: '#a78bfa', fontWeight: 600, textDecoration: 'none' }}
                    onMouseEnter={e => e.target.style.color = '#c4b5fd'}
                    onMouseLeave={e => e.target.style.color = '#a78bfa'}>
                    Regístrate aquí
                  </Link>
                </p>
              </div>
            </form>
          )}

          {/* Distribuidor login */}
          {tab === 'distribuidor' && (
            <form onSubmit={handleDistribuidor}>
              <div style={{ textAlign: 'center', marginBottom: 28 }}>
                <div style={{ width: 56, height: 56, borderRadius: 16, background: 'rgba(124,58,237,0.1)', border: '1px solid rgba(124,58,237,0.2)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
                  <KeyRound size={24} color="#a78bfa" />
                </div>
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', margin: 0, lineHeight: 1.6 }}>
                  Ingresa el código que te proporcionó tu proveedor para acceder a tus correos asignados
                </p>
              </div>

              <div style={{ marginBottom: 24 }}>
                <label className="label">Código de acceso</label>
                <input
                  type="text"
                  value={code}
                  onChange={e => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9-]/g, ''))}
                  placeholder="Ej: DIST-X7K2AB"
                  className="input-field mono"
                  style={{ textAlign: 'center', fontSize: '1.2rem', fontWeight: 700, letterSpacing: '0.15em' }}
                  maxLength={20}
                  autoFocus
                  required
                />
              </div>

              {error && <ErrorBox msg={error} />}

              <button type="submit" className="btn-primary" style={{ width: '100%', padding: 15 }} disabled={loading || !code.trim()}>
                {loading ? <><span className="spinner" /> Verificando código...</> : <><KeyRound size={16} /> Acceder</>}
              </button>
            </form>
          )}
        </div>

        <p className="mono" style={{ textAlign: 'center', marginTop: 20, fontSize: '0.62rem', color: 'var(--text-muted)', opacity: 0.5 }}>
          acceso restringido · solo usuarios autorizados
        </p>
      </div>
    </div>
  )
}

function ErrorBox({ msg }) {
  return (
    <div className="anim-slide-down" style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '12px 16px', marginBottom: 18, fontSize: '0.82rem', color: '#fca5a5', display: 'flex', gap: 8, alignItems: 'flex-start' }}>
      <svg width="16" height="16" viewBox="0 0 16 16" fill="none" style={{ flexShrink: 0, marginTop: 1 }}>
        <circle cx="8" cy="8" r="7" stroke="#f87171" strokeWidth="1.5"/>
        <path d="M8 5v3.5M8 11v.5" stroke="#f87171" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
      {msg}
    </div>
  )
}