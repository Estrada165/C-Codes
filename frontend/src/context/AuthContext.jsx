import { createContext, useState, useEffect, useCallback } from 'react'

export const AuthContext = createContext(null)

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function headers(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
}

const THEME_BG = { dark: '#07070a', light: '#f4f5f9' }

// Aplicar tema al DOM de forma segura — sin causar re-renders de React
function applyTheme(theme) {
  try {
    document.documentElement.setAttribute('data-theme', theme)
    document.documentElement.style.background = THEME_BG[theme] || THEME_BG.dark
    document.documentElement.style.colorScheme = theme === 'dark' ? 'dark' : 'light'
    const meta = document.querySelector('meta[name="theme-color"]')
    if (meta) meta.setAttribute('content', THEME_BG[theme] || THEME_BG.dark)
  } catch { /* ignore */ }
}

// v2 · Acento de marca del proveedor: sobrescribe --brand en <html>.
// null → vuelve a la paleta por defecto (violeta → cian) de index.css
function applyBrand(accent) {
  try {
    const root = document.documentElement
    if (accent && /^#[0-9a-f]{6}$/i.test(accent)) root.style.setProperty('--brand', accent)
    else root.style.removeProperty('--brand')
  } catch { /* ignore */ }
}

function readJSON(key) {
  try { return JSON.parse(localStorage.getItem(key) || 'null') } catch { return null }
}

const EMPTY_BRAND = { panel_name: null, panel_logo_url: null, panel_accent: null, owner: null }

export function AuthProvider({ children }) {
  const [user,    setUser]    = useState(null)
  const [users,   setUsers]   = useState([])
  const [theme,   setTheme]   = useState(() => {
    const saved = localStorage.getItem('sp_theme') || 'dark'
    applyTheme(saved)
    return saved
  })
  // Branding cacheado → se aplica antes del primer render (sin parpadeo de color)
  const [brand,   setBrand]   = useState(() => {
    const saved = readJSON('sp_brand')
    applyBrand(saved?.panel_accent)
    return saved || EMPTY_BRAND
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

  const saveBrand = useCallback((b) => {
    const next = { ...EMPTY_BRAND, ...(b || {}) }
    setBrand(next)
    applyBrand(next.panel_accent)
    try { localStorage.setItem('sp_brand', JSON.stringify(next)) } catch { /* ignore */ }
  }, [])

  const fetchBrand = useCallback(async () => {
    const token = localStorage.getItem('sp_token')
    if (!token) return
    try {
      const res = await fetch(`${API}/users/me/branding`, { headers: headers(token) })
      if (!res.ok) return            // backend antiguo sin endpoint → se queda la paleta por defecto
      saveBrand(await res.json())
    } catch { /* ignore */ }
  }, [saveBrand])

  // Cada vez que hay sesión, refresca el branding
  useEffect(() => {
    if (user?.id) fetchBrand()
  }, [user?.id, fetchBrand])

  // Proveedor: actualiza su branding (fields = { panel_name?, panel_logo_url?, panel_accent? })
  const updateBrand = async (fields) => {
    const token = localStorage.getItem('sp_token')
    try {
      const res  = await fetch(`${API}/users/me/branding`, {
        method: 'PATCH', headers: headers(token), body: JSON.stringify(fields),
      })
      const data = await res.json()
      if (!res.ok) return { error: data.message || 'Error al guardar' }
      saveBrand(data)
      return { ok: true }
    } catch {
      return { error: 'No se pudo conectar al servidor.' }
    }
  }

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
    localStorage.removeItem('sp_brand')
    applyBrand(null)
    setBrand(EMPTY_BRAND)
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

  // Nombre visible del panel: admin siempre "StreamPanel"
  const panelName = user?.role === 'admin' ? 'StreamPanel' : (brand.panel_name || 'StreamPanel')

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-base)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ width: 36, height: 36, borderRadius: '50%', border: '3px solid var(--brand-soft)', borderTopColor: 'var(--brand)', animation: 'spin 0.8s linear infinite' }} />
      </div>
    )
  }

  return (
    <AuthContext.Provider value={{
      user, users, theme,
      login, register, logout, updateUser,
      fetchUsers, approveUser, toggleUserActive, deleteUser, updateUserLimit,
      toggleTheme,
      // v2
      brand, panelName, fetchBrand, updateBrand,
    }}>
      {children}
    </AuthContext.Provider>
  )
}