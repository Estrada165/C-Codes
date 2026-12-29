// StreamPanel · Estado del sistema (solo administradores)
const router = require('express').Router()
const { authMiddleware, adminOnly } = require('../authMiddleware')
const metrics = require('../metrics')
const monitor = require('../monitor')

router.use(authMiddleware, adminOnly)

const WINDOWS = { '1h': 3600000, '24h': 24 * 3600000 }

// Todo lo que muestra la página: tiempos por sección, Supabase, pruebas y reinicios
router.get('/status', (req, res) => {
  const windowMs = WINDOWS[req.query.window] || WINDOWS['1h']
  res.set('Cache-Control', 'no-store')
  res.json({ at: Date.now(), live: require('../realtime').connected(), ...metrics.summary(windowMs), ...monitor.info() })
})

// Medir la base de datos ahora mismo
router.post('/probe', async (req, res) => {
  res.json(await monitor.probe())
})

// Guardar el horario del reinicio automático
router.put('/config', async (req, res) => {
  try { res.json({ config: await monitor.saveConfig(req.body || {}) }) }
  catch (err) { res.status(500).json({ message: err.message }) }
})

// Limpieza del historial: modo ('previous' | 'current') y limpiar ahora
router.put('/retention', async (req, res) => {
  try { res.json({ retention: await monitor.saveRetention({ mode: req.body?.mode }) }) }
  catch (err) { res.status(500).json({ message: err.message }) }
})
router.post('/cleanup', async (req, res) => {
  try { res.json(await monitor.runCleanup()) }
  catch (err) { res.status(500).json({ message: err.message }) }
})

// Registro de actividad (auditoría)
router.get('/audit', async (req, res) => {
  res.set('Cache-Control', 'no-store')
  try { res.json(await require('../audit').list(req.query)) }
  catch (err) { res.status(500).json({ message: err.message }) }
})

// Reiniciar Supabase ahora
router.post('/restart', async (req, res) => {
  try { res.json(await monitor.restartProject('manual')) }
  catch (err) { res.status(400).json({ message: err.message }) }
})

module.exports = router
