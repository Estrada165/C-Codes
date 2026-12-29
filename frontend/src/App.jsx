import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/useAuth'
import { lazy, useEffect, Suspense } from 'react'
import Login       from './pages/Login'
import Layout      from './components/Layout'

// Cada sección se descarga solo cuando se abre (la app inicial pesa mucho menos)
const pages = {
  Register:    () => import('./pages/Register'),
  Dashboard:   () => import('./pages/Dashboard'),
  Emails:      () => import('./pages/Emails'),
  Codes:       () => import('./pages/Codes'),
  Users:       () => import('./pages/Users'),
  Assignments: () => import('./pages/Assignments'),
  InviteCodes: () => import('./pages/InviteCodes'),
  Settings:    () => import('./pages/Settings'),
  MyEmails:    () => import('./pages/MyEmails'),
  StreamVault: () => import('./pages/StreamVault'),
  System:      () => import('./pages/System'),
  Activity:    () => import('./pages/Activity'),
}
const Register    = lazy(pages.Register)
const Dashboard   = lazy(pages.Dashboard)
const Emails      = lazy(pages.Emails)
const Codes       = lazy(pages.Codes)
const Users       = lazy(pages.Users)
const Assignments = lazy(pages.Assignments)
const InviteCodes = lazy(pages.InviteCodes)
const Settings    = lazy(pages.Settings)
const MyEmails    = lazy(pages.MyEmails)
const StreamVault = lazy(pages.StreamVault)
const System      = lazy(pages.System)
const Activity    = lazy(pages.Activity)

// Con sesión abierta, se precargan en segundo plano las secciones más usadas
function usePrefetch(user) {
  useEffect(() => {
    if (!user) return
    const run = () => { pages.Dashboard(); pages.Codes(); if (user.role === 'distribuidor') pages.MyEmails(); else pages.Emails() }
    const id = 'requestIdleCallback' in window ? window.requestIdleCallback(run) : setTimeout(run, 1200)
    return () => ('cancelIdleCallback' in window ? window.cancelIdleCallback(id) : clearTimeout(id))
  }, [user?.id, user?.role])
}

function PrivateRoute({ children, roles = [] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/" />
  if (roles.length > 0 && !roles.includes(user.role)) return <Navigate to="/app/codes" />
  return children
}

export default function App() {
  const { user } = useAuth()
  usePrefetch(user)
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"         element={<Login />} />
        <Route path="/register" element={<Suspense fallback={null}><Register /></Suspense>} />
        <Route path="/app" element={<PrivateRoute><Layout /></PrivateRoute>}>

          {/* Inicio — todos los roles (el distribuidor ve su propia vista) */}
          <Route index element={<Dashboard />} />

          {/* Correos — admin y proveedor */}
          <Route path="emails" element={
            <PrivateRoute roles={['admin', 'proveedor']}>
              <Emails />
            </PrivateRoute>
          } />

          {/* Mis correos asignados — solo distribuidor */}
          <Route path="my-emails" element={
            <PrivateRoute roles={['distribuidor']}>
              <MyEmails />
            </PrivateRoute>
          } />

          {/* Códigos — todos los roles */}
          <Route path="codes" element={<Codes />} />

          {/* Asignaciones — admin y proveedor */}
          <Route path="assignments" element={
            <PrivateRoute roles={['admin', 'proveedor']}>
              <Assignments />
            </PrivateRoute>
          } />

          {/* Códigos de invitación — admin y proveedor */}
          <Route path="invite-codes" element={
            <PrivateRoute roles={['admin', 'proveedor']}>
              <InviteCodes />
            </PrivateRoute>
          } />

          {/* Ventas StreamVault — admin y proveedor */}
          <Route path="streamvault" element={
            <PrivateRoute roles={['admin', 'proveedor']}>
              <StreamVault />
            </PrivateRoute>
          } />

          {/* Usuarios — solo admin */}
          <Route path="users" element={
            <PrivateRoute roles={['admin']}>
              <Users />
            </PrivateRoute>
          } />

          {/* Registro de actividad — solo admin */}
          <Route path="actividad" element={
            <PrivateRoute roles={['admin']}>
              <Activity />
            </PrivateRoute>
          } />

          {/* Estado del sistema — solo admin */}
          <Route path="sistema" element={
            <PrivateRoute roles={['admin']}>
              <System />
            </PrivateRoute>
          } />

          {/* Configuración — todos (el distribuidor solo ve Apariencia) */}
          <Route path="settings" element={
            <PrivateRoute roles={['admin', 'proveedor', 'user', 'distribuidor']}>
              <Settings />
            </PrivateRoute>
          } />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </BrowserRouter>
  )
}
