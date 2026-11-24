import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuth } from './context/useAuth'
import Login       from './pages/Login'
import Register    from './pages/Register'
import Dashboard   from './pages/Dashboard'
import Emails      from './pages/Emails'
import Codes       from './pages/Codes'
import Users       from './pages/Users'
import Assignments from './pages/Assignments'
import InviteCodes from './pages/InviteCodes'
import Settings    from './pages/Settings'
import MyEmails    from './pages/MyEmails'
import Layout      from './components/Layout'
import StreamVault from './pages/StreamVault'

function PrivateRoute({ children, roles = [] }) {
  const { user } = useAuth()
  if (!user) return <Navigate to="/" />
  if (roles.length > 0 && !roles.includes(user.role)) return <Navigate to="/app/codes" />
  return children
}

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/"         element={<Login />} />
        <Route path="/register" element={<Register />} />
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
