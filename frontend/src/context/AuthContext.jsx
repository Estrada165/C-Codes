import { createContext, useState, useEffect, useCallback } from 'react'
import { flushSync } from 'react-dom'
import { applyBrandToDom, companionOf, isLight } from '../lib/brand'
import { installSuspensionGuard } from '../lib/suspension'
import { darkBg } from '../lib/darkLevel'

// v2 · Proveedor/cuenta suspendida → cierra sesión y muestra el aviso en el inicio
installSuspensionGuard()

export const AuthContext = createContext(null)

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

function headers(token) {
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }
}

const THEME_BG = { get dark() { return darkBg() }, light: '#f4f5f9' }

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
    let pref = null
    try { pref = localStorage.getItem(`sp_accent_pref:${readJSON('sp_user')?.id}`) } catch { /* ignore */ }
    applyBrandToDom(pref || saved?.panel_accent)
    return saved || EMPTY_BRAND
  })
  const [loading, setLoading] = useState(true)
  // v2 · Color personal (distribuidor/admin): se guarda por usuario en este dispositivo
  const [accentPref, setAccentPref] = useState(null)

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
    setBrand(next)   // el color se aplica en el efecto de abajo (respeta el color personal)
    try {
      // _pair y _tone los usa index.html para pintar el color antes de que cargue React
      const cache = next.panel_accent
        ? { ...next, _pair: companionOf(next.panel_accent), _tone: isLight(next.panel_accent) ? 'light' : 'dark' }
        : next
      localStorage.setItem('sp_brand', JSON.stringify(cache))
    } catch { /* ignore */ }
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

  // Color personal: se lee al iniciar sesión (clave por usuario)
  useEffect(() => {
    if (!user?.id) { setAccentPref(null); return }
    try { setAccentPref(localStorage.getItem(`sp_accent_pref:${user.id}`) || null) } catch { setAccentPref(null) }
  }, [user?.id])

  // Color efectivo: el personal si existe; si no, el del proveedor
  useEffect(() => {
    applyBrandToDom(accentPref || brand.panel_accent)
  }, [accentPref, brand.panel_accent])

  // hex o null (null = volver al color del proveedor / por defecto)
  const setPersonalAccent = (hex) => {
    if (!user?.id) return
    try {
      if (hex) localStorage.setItem(`sp_accent_pref:${user.id}`, hex)
      else localStorage.removeItem(`sp_accent_pref:${user.id}`)
    } catch { /* ignore */ }
    setAccentPref(hex || null)
  }

  // Proveedor: actualiza su branding (fields = { panel_name?, panel_logo_url?, panel_accent? })
  const updateBrand = async (fields) => {
    const token = localStorage.getItem('sp_token')
    try {
      const res  = await fetch(`${API}/users/me/branding`, {
        method: 'PATCH', headers: headers(token), body: JSON.stringify(fields),
      })
      const data = await res.json().catch(() => ({}))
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
    applyBrandToDom(null)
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

  // v2 · Cambio de tema fluido.
  // Se apagan las transiciones CSS durante el cambio (por eso antes se veía "por partes")
  // y, si el navegador lo soporta, se hace un revelado circular desde el botón pulsado.
  const toggleTheme = (e) => {
    const next = theme === 'dark' ? 'light' : 'dark'
    const root = document.documentElement
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

    const commit = () => {
      applyTheme(next)
      flushSync(() => setTheme(next))
      try { localStorage.setItem('sp_theme', next) } catch { /* ignore */ }
    }

    root.classList.add('theme-switching')
    const done = () => root.classList.remove('theme-switching', 'vt-reveal')

    if (!document.startViewTransition || reduce) {
      commit()
      requestAnimationFrame(() => requestAnimationFrame(done))
      return
    }

    // Origen del círculo: centro del botón pulsado (o centro de la pantalla)
    const rect = e?.currentTarget?.getBoundingClientRect?.()
    const x = rect ? rect.left + rect.width / 2  : window.innerWidth / 2
    const y = rect ? rect.top  + rect.height / 2 : window.innerHeight / 2
    const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y))

    root.classList.add('vt-reveal')
    const vt = document.startViewTransition(commit)
    vt.ready.then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 560, easing: 'cubic-bezier(.65,0,.35,1)', pseudoElement: '::view-transition-new(root)' },
      )
    }).catch(() => {})
    vt.finished.finally(done)
  }

  // Nombre visible del panel: admin siempre "StreamPanel"
  const panelName = user?.role === 'admin' ? 'StreamPanel' : (brand.panel_name || 'StreamPanel')

  // Título de la pestaña con el nombre del panel
  useEffect(() => { document.title = panelName }, [panelName])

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
      accentPref, setPersonalAccent,
    }}>
      {children}
    </AuthContext.Provider>
  )
}