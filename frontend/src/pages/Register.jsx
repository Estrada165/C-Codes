import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Eye, EyeOff, Clock, Moon, Sun } from 'lucide-react'
import { useAuth } from '../context/useAuth'
import StreamLogo from '../components/StreamLogo'
import { Notice, PhoneInput } from '../components/ui'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

export default function Register() {
  const [show,    setShow]    = useState(false)
  const [form,    setForm]    = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState(false)
  const { theme, toggleTheme } = useAuth()
  const navigate = useNavigate()

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden.')
    if (form.password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    setLoading(true)
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name:     form.name.trim(),
          email:    form.email.trim(),
          password: form.password,
          phone:    form.phone.trim() || undefined,
        }),
      })
      const data = await res.json()
      if (!res.ok) { setError(data.message || 'Error al registrarse'); setLoading(false); return }
      setSuccess(true)
    } catch {
      setError('Error de conexión con el servidor')
    }
    setLoading(false)
  }

  const themeBtn = (
    <button onClick={toggleTheme} className="btn-ghost btn-icon auth-theme" aria-label="Cambiar tema">
      {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )

  if (success) {
    return (
      <div className="auth-page">
        <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
        {themeBtn}
        <div className="auth-box anim-scale-in" style={{ textAlign: 'center', maxWidth: 400 }}>
          <div className="confirm-icon success" style={{ width: 72, height: 72, borderRadius: 22 }}>
            <svg className="check-draw" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
          </div>
          <h2 className="auth-title" style={{ fontSize: '1.5rem' }}>¡Registro exitoso!</h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.6, margin: '0 0 24px' }}>
            Tu cuenta está <strong style={{ color: 'var(--color-warn)' }}>pendiente de aprobación</strong>.
            Te avisaremos cuando el administrador active tu acceso.
          </p>
          <button className="btn-primary" onClick={() => navigate('/')} style={{ padding: '13px 28px' }}>Volver al inicio</button>
        </div>
      </div>
    )
  }

  return (
    <div className="auth-page">
      <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
      <div className="auth-glow" />
      {themeBtn}

      <div className="auth-box">
        <div className="anim-fade-up" style={{ textAlign: 'center', marginBottom: 24 }}>
          <div className="auth-logo"><StreamLogo size={52} /></div>
          <h1 className="auth-title" style={{ fontSize: '1.7rem' }}>Crear cuenta</h1>
          <p className="auth-sub" style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}><Clock size={12} /> El acceso requiere aprobación del administrador</p>
        </div>

        <div className="card auth-card anim-fade-up-1">
          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 15 }}>
            <div>
              <label className="label">Nombre completo</label>
              <input type="text" value={form.name} onChange={set('name')} placeholder="Tu nombre" className="input-field" required autoFocus autoComplete="name" />
            </div>
            <div>
              <label className="label">Correo electrónico</label>
              <input type="email" value={form.email} onChange={set('email')} placeholder="tu@correo.com" className="input-field" required autoComplete="email" />
            </div>
            <div>
              <label className="label">WhatsApp <span className="opt">opcional</span></label>
              <PhoneInput value={form.phone} onChange={set('phone')} />
              <p className="hint">Con código de país · solo lo ve el administrador</p>
            </div>
            <div>
              <label className="label">Contraseña</label>
              <div style={{ position: 'relative' }}>
                <input type={show ? 'text' : 'password'} value={form.password} onChange={set('password')}
                  placeholder="Mínimo 6 caracteres" className="input-field" style={{ paddingRight: 48 }} required autoComplete="new-password" />
                <button type="button" onClick={() => setShow(s => !s)} className="input-eye" aria-label={show ? 'Ocultar' : 'Mostrar'}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>
            <div>
              <label className="label">Confirmar contraseña</label>
              <input type="password" value={form.confirm} onChange={set('confirm')} placeholder="Repite tu contraseña" className="input-field" required autoComplete="new-password" />
            </div>

            {error && <Notice tone="danger">{error}</Notice>}

            <button type="submit" className="btn-primary" style={{ width: '100%', padding: 14, marginTop: 4 }} disabled={loading}>
              {loading ? <><span className="spinner" /> Registrando...</> : 'Crear cuenta'}
            </button>
          </form>

          <p className="auth-foot">
            ¿Ya tienes cuenta? <Link to="/" className="link">Iniciar sesión</Link>
          </p>
        </div>
      </div>
    </div>
  )
}
