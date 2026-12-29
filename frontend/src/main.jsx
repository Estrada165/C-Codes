import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Fuentes alojadas en el propio panel (sin depender de Google Fonts)
import '@fontsource-variable/plus-jakarta-sans/wght.css'
import '@fontsource-variable/jetbrains-mono/wght.css'
import './index.css'
import App from './App.jsx'
import { installApiCache } from './lib/apiCache'
import { installNetActivity } from './lib/netActivity'

installNetActivity()   // primero: así la barra de carga solo cuenta pedidos reales (no los de caché)
installApiCache()
import { AuthProvider } from './context/AuthContext.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthProvider>
      <App />
    </AuthProvider>
  </StrictMode>,
)