require('dotenv').config()
const express = require('express')
const cors    = require('cors')
const compression = require('compression')

const app  = express()
const PORT = process.env.PORT || 3001

app.use(cors({ origin: process.env.FRONTEND_URL || 'http://localhost:5173', credentials: true }))
app.set('trust proxy', 1)   // Railway: la IP real viene en X-Forwarded-For (límite de intentos)
app.get('/api/events', require('./realtime').stream)   // actualización al instante (antes de comprimir: SSE no se puede comprimir)
app.use(compression())   // respuestas comprimidas: listas más livianas y rápidas en el celular
app.use(express.json())
app.use(require('./metrics').middleware)   // mide cada petición (Estado del sistema)
app.use(require('./realtime').changeHook)  // avisa a las pantallas abiertas cuando algo cambia
app.use(require('./audit').hook)           // registro de actividad (solo lo ve el admin)

app.use('/api/system',      require('./routes/system'))   // solo admin
app.use('/api/auth',       require('./routes/auth'))
app.use('/api/push',        require('./routes/push'))
app.use('/api/users',       require('./routes/users'))
app.use('/api/emails',      require('./routes/emails'))
app.use('/api/codes',       require('./routes/codes'))
app.use('/api/platforms',   require('./routes/platforms'))
app.use('/api/dashboard',   require('./routes/dashboard'))
app.use('/api/assignments',  require('./routes/assignments'))
app.use('/api/invite-codes', require('./routes/invite-codes'))
app.use('/api/invite-codes', require('./routes/invite-codes-extra'))   // v2: /:id/phone y /:id/label

app.use('/api/public',       require('./routes/public'))   // v2: marca del login con ?ref=

// Integración con StreamVault: primero la API de la tienda (clave spk_), luego las pantallas
app.use('/api/integration/v1', require('./routes/integration-v1'))
app.use('/api/integration',    require('./routes/integration'))

app.get('/api/health', (req, res) => res.json({ status: 'ok' }))

app.use((err, req, res, _next) => {
  console.error(err.message)
  res.status(500).json({ message: err.message || 'Error interno' })
})

app.listen(PORT, () => {
  console.log(`✅ Backend en http://localhost:${PORT}`)
  require('./push').startReminders()
  require('./monitor').start()
})
