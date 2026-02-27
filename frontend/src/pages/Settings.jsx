import { useState } from 'react'
import { useAuth } from '../context/useAuth'
import { Moon, Sun, User, Lock, Check, Eye, EyeOff, AlertTriangle } from 'lucide-react'

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function authHeaders() {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${localStorage.getItem('sp_token')}` }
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

      // Actualiza contexto y sidebar al instante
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

  return (
    <div style={{ maxWidth: '680px' }}>
      <div className="anim-fade-up" style={{ marginBottom: '32px' }}>
        <p className="mono" style={{ fontSize: '0.68rem', color: 'var(--text-muted)', marginBottom: '6px', letterSpacing: '0.1em' }}>CUENTA · CONFIGURACIÓN</p>
        <h1 style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--text-primary)', letterSpacing: '-0.03em', margin: 0 }}>Configuración</h1>
      </div>

      {/* Apariencia */}
      <div className="card anim-fade-up-1" style={{ padding: '24px', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: 8 }}>
          {theme === 'dark' ? <Moon size={17} /> : <Sun size={17} />} Apariencia
        </h2>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 18px', borderRadius: 14, background: 'rgba(255,255,255,0.02)', border: '1px solid var(--border)' }}>
          <div>
            <p style={{ margin: '0 0 3px', fontSize: '0.88rem', fontWeight: 600, color: 'var(--text-primary)' }}>
              Modo {theme === 'dark' ? 'oscuro' : 'claro'}
            </p>
            <p style={{ margin: 0, fontSize: '0.75rem', color: 'var(--text-muted)' }}>
              {theme === 'dark' ? 'Interfaz oscura, ideal para trabajar de noche' : 'Interfaz clara, mejor visibilidad de día'}
            </p>
          </div>
          <button onClick={toggleTheme}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 18px', borderRadius: 12, border: '1px solid var(--border)', background: 'rgba(255,255,255,0.04)', color: 'var(--text-primary)', fontSize: '0.82rem', fontWeight: 600, cursor: 'pointer', fontFamily: 'Outfit, sans-serif' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(124,58,237,0.4)'; e.currentTarget.style.background = 'rgba(124,58,237,0.08)' }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = 'var(--border)'; e.currentTarget.style.background = 'rgba(255,255,255,0.04)' }}>
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            Cambiar a modo {theme === 'dark' ? 'claro' : 'oscuro'}
          </button>
        </div>
      </div>

      {/* Perfil */}
      <div className="card anim-fade-up-2" style={{ padding: '24px', marginBottom: '16px' }}>
        <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <User size={17} /> Perfil
        </h2>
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

          {nameError && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={14} /> {nameError}
            </div>
          )}
          {nameDone && (
            <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 12, padding: '10px 14px', fontSize: '0.8rem', color: '#86efac', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Check size={14} /> Nombre actualizado correctamente
            </div>
          )}

          <div>
            <button type="submit" className="btn-primary" style={{ padding: '12px 24px' }} disabled={savingName}>
              {savingName ? <><span className="spinner" /> Guardando...</> : nameDone ? <><Check size={15} /> Guardado</> : 'Guardar cambios'}
            </button>
          </div>
        </form>
      </div>

      {/* Contraseña */}
      <div className="card anim-fade-up-3" style={{ padding: '24px' }}>
        <h2 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--text-primary)', margin: '0 0 20px', display: 'flex', alignItems: 'center', gap: 8 }}>
          <Lock size={17} /> Seguridad
        </h2>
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

          {passError && (
            <div style={{ background: 'rgba(239,68,68,0.08)', border: '1px solid rgba(239,68,68,0.2)', borderRadius: 12, padding: '10px 14px', fontSize: '0.8rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: 8 }}>
              <AlertTriangle size={14} /> {passError}
            </div>
          )}
          {passDone && (
            <div style={{ background: 'rgba(34,197,94,0.08)', border: '1px solid rgba(34,197,94,0.2)', borderRadius: 12, padding: '10px 14px', fontSize: '0.8rem', color: '#86efac', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Check size={15} /> Contraseña actualizada correctamente
            </div>
          )}

          <div>
            <button type="submit" className="btn-primary" style={{ padding: '12px 24px' }} disabled={savingPass}>
              {savingPass ? <><span className="spinner" /> Cambiando...</> : 'Cambiar contraseña'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}