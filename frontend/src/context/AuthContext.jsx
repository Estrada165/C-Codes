import { createContext, useState, useEffect } from 'react'

export const AuthContext = createContext(null)

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function headers(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
}

// Aplicar tema al DOM de forma segura — sin causar re-renders de React
function applyTheme(theme) {
  try {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.style.background = theme === 'dark' ? '#09090b' : '#f8f8fc'
    document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light'
  } catch { /* ignore */ }
}

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null)
  const [users,   setUsers]   = useState([])
  const [theme,   setTheme]   = useState(() => {
    const saved = localStorage.getItem('sp_theme') || 'dark'
    applyTheme(saved)
    return saved
  })
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('sp_token')
    const saved = localStorage.getItem('sp_user')
    if (token && saved) {
      try {
        const parsed = JSON.parse(saved)
        setUser(parsed)
      } catch {
        localStorage.removeItem('sp_user')
      }
    }
    setLoading(false)
  }, [])

  const login = async (email, password) => {
    try {
      const res  = await fetch(`${API}/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      })
      const data = await res.json()
      if (!res.ok) return { error: data.message }
      localStorage.setItem('sp_token', data.token)
      localStorage.setItem('sp_user', JSON.stringify(data.user))
      setUser(data.user)
      return { ok: true }
    } catch {
      return { error: 'No se pudo conectar al servidor.' }
    }
  }

  const register = async (name, email, password) => {
    try {
      const res  = await fetch(`${API}/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password }),
      })
      const data = await res.json()
      if (!res.ok) return { error: data.message }
      return { ok: true }
    } catch {
      return { error: 'No se pudo conectar al servidor.' }
    }
  }

  const logout = () => {
    localStorage.removeItem('sp_token')
    localStorage.removeItem('sp_user')
    setUser(null)
    setUsers([])
  }

  const updateUser = (fields) => {
    setUser(prev => {
      const updated = { ...prev, ...fields }
      localStorage.setItem('sp_user', JSON.stringify(updated))
      return updated
    })
  }

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('sp_token')
      const res   = await fetch(`${API}/users`, { headers: headers(token) })
      const data  = await res.json()
      if (res.ok) setUsers(data)
    } catch { /* ignore */ }
  }

  const approveUser = async (id) => {
    const token = localStorage.getItem('sp_token')
    await fetch(`${API}/users/${id}/approve`, { method: 'PATCH', headers: headers(token) })
    await fetchUsers()
  }

  const toggleUserActive = async (id) => {
    const token = localStorage.getItem('sp_token')
    await fetch(`${API}/users/${id}/toggle`, { method: 'PATCH', headers: headers(token) })
    await fetchUsers()
  }

  const deleteUser = async (id) => {
    const token = localStorage.getItem('sp_token')
    await fetch(`${API}/users/${id}`, { method: 'DELETE', headers: headers(token) })
    await fetchUsers()
  }

  const updateUserLimit = async (id, limit) => {
    const token = localStorage.getItem('sp_token')
    await fetch(`${API}/users/${id}/limit`, {
      method: 'PATCH',
      headers: headers(token),
      body: JSON.stringify({ limit }),
    })
    await fetchUsers()
  }

  const toggleTheme = () => {
    setTheme(prev => {
      const next = prev === 'dark' ? 'light' : 'dark'
      localStorage.setItem('sp_theme', next)
      applyTheme(next)
      return next
    })
  }

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: '#09090b', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid rgba(147,51,234,0.2)', borderTopColor: '#9333ea', animation: 'spin 0.8s linear infinite' }} />
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{
      user, users, theme,
      login, register, logout, updateUser,
      fetchUsers, approveUser, toggleUserActive, deleteUser, updateUserLimit,
      toggleTheme,
    }}>
      {children}
    </AuthContext.Provider>
  )
}