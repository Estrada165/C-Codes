import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { Eye, EyeOff, CheckCircle } from 'lucide-react'
import StreamLogo from '../components/StreamLogo'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function WhatsAppIcon() {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" style={{ color: '#25d366' }}>
      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
    </svg>
  )
}

export default function Register() {
  const [show,    setShow]    = useState(false)
  const [form,    setForm]    = useState({ name: '', email: '', phone: '', password: '', confirm: '' })
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')
  const [success, setSuccess] = useState(false)
  const navigate = useNavigate()

  const set = (key) => (e) => setForm(f => ({ ...f, [key]: e.target.value }))

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    if (form.password !== form.confirm) return setError('Las contraseñas no coinciden.')
    if (form.password.length < 6) return setError('La contraseña debe tener al menos 6 caracteres.')
    setLoading(true)
    await new Promise(r => setTimeout(r, 700))
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({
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

  // ── Pantalla de éxito ─────────────────────────────────
  if (success) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
        <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
        <div className="anim-scale-in" style={{ textAlign: 'center', maxWidth: '400px', position: 'relative', zIndex: 10 }}>
          <div style={{ width: 72, height: 72, borderRadius: '50%', background: 'rgba(34,197,94,0.12)', border: '1px solid rgba(34,197,94,0.25)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 24px' }}>
            <CheckCircle size={34} color="#86efac" />
          </div>
          <h2 style={{ fontSize: '1.5rem', fontWeight: 800, color: 'var(--text-primary)', margin: '0 0 12px', letterSpacing: '-0.03em' }}>
            ¡Registro exitoso!
          </h2>
          <p style={{ fontSize: '0.88rem', color: 'var(--text-muted)', lineHeight: 1.6, margin: '0 0 28px' }}>
            Tu cuenta fue creada y está <strong style={{ color: '#fbbf24' }}>pendiente de aprobación</strong>.
            Contacta al administrador para que active tu acceso.
          </p>
          <button className="btn-primary" onClick={() => navigate('/')} style={{ padding: '13px 28px' }}>
            Volver al login
          </button>
        </div>
      </div>
    )
  }

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px', position: 'relative', overflow: 'hidden' }}>
      <div className="grid-bg" style={{ position: 'absolute', inset: 0 }} />
      <div style={{ position: 'absolute', top: '-80px', left: '50%', transform: 'translateX(-50%)', width: '600px', height: '350px', background: 'radial-gradient(ellipse, rgba(124,58,237,0.15) 0%, transparent 65%)', pointerEvents: 'none' }} />

      <div style={{ width: '100%', maxWidth: '420px', position: 'relative', zIndex: 10 }}>
        <div className="anim-fade-up" style={{ textAlign: 'center', marginBottom: '28px' }}>
          <StreamLogo size={48} style={{ marginBottom: '16px' }} />
          <h1 style={{ fontSize: '1.7rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.04em', margin: '0 0 4px' }}>
            Crear cuenta
          </h1>
          <p style={{ fontSize: '0.8rem', color: 'var(--text-muted)', margin: 0 }}>
            El acceso requiere aprobación del administrador
          </p>
        </div>

        <div className="anim-fade-up-1" style={{ background: 'rgba(255,255,255,0.025)', border: '1px solid rgba(255,255,255,0.07)', borderRadius: '24px', padding: '32px', backdropFilter: 'blur(20px)' }}>
          <form onSubmit={handleSubmit}>

            {/* Nombre */}
            <div style={{ marginBottom: 16 }}>
              <label className="label">Nombre completo</label>
              <input type="text" value={form.name} onChange={set('name')}
                placeholder="Tu nombre" className="input-field" required autoFocus />
            </div>

            {/* Email */}
            <div style={{ marginBottom: 16 }}>
              <label className="label">Correo electrónico</label>
              <input type="email" value={form.email} onChange={set('email')}
                placeholder="tu@correo.com" className="input-field" required />
            </div>

            {/* WhatsApp */}
            <div style={{ marginBottom: 16 }}>
              <label className="label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                WhatsApp
                <span style={{ fontWeight: 400, fontSize: '0.7rem', color: 'var(--text-muted)', background: 'rgba(255,255,255,0.06)', padding: '1px 7px', borderRadius: 10 }}>
                  opcional
                </span>
              </label>
              <div style={{ position: 'relative' }}>
                <div style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none', display: 'flex' }}>
                  <WhatsAppIcon />
                </div>
                <input type="tel" value={form.phone} onChange={set('phone')}
                  placeholder="+51 999 999 999" className="input-field" style={{ paddingLeft: 40 }} />
              </div>
              <p className="mono" style={{ margin: '5px 0 0', fontSize: '0.6rem', color: 'var(--text-muted)' }}>
                Con código de país · Solo visible para el administrador
              </p>
            </div>

            {/* Contraseña */}
            <div style={{ marginBottom: 16 }}>
              <label className="label">Contraseña</label>
              <div style={{ position: 'relative' }}>
                <input type={show ? 'text' : 'password'} value={form.password} onChange={set('password')}
                  placeholder="Mínimo 6 caracteres" className="input-field" style={{ paddingRight: 48 }} required />
                <button type="button" onClick={() => setShow(s => !s)}
                  style={{ position: 'absolute', right: 14, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer', display: 'flex', padding: 4 }}>
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
            </div>

            {/* Confirmar */}
            <div style={{ marginBottom: 22 }}>
              <label className="label">Confirmar contraseña</label>
              <input type="password" value={form.confirm} onChange={set('confirm')}
                placeholder="Repite tu contraseña" className="input-field" required />
            </div>

            {error && (
              <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '11px 14px', marginBottom: 16, fontSize: '0.8rem', color: '#fca5a5' }}>
                {error}
              </div>
            )}

            <button type="submit" className="btn-primary" style={{ width: '100%', padding: 14 }} disabled={loading}>
              {loading ? <><span className="spinner" /> Registrando...</> : 'Crear cuenta'}
            </button>
          </form>

          <div style={{ marginTop: 18, paddingTop: 18, borderTop: '1px solid var(--border)', textAlign: 'center' }}>
            <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
              ¿Ya tienes cuenta?{' '}
              <Link to="/" style={{ color: '#a78bfa', fontWeight: 600, textDecoration: 'none' }}>
                Iniciar sesión
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}