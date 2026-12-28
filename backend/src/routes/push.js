// StreamPanel v3 · Suscripción a notificaciones push
const router   = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')
const push = require('../push')

router.use(authMiddleware)

// GET /api/push/key → clave pública para suscribirse
router.get('/key', (req, res) => res.json({ enabled: push.enabled, key: push.PUBLIC || null }))

// POST /api/push/subscribe  body: { subscription }
router.post('/subscribe', async (req, res) => {
  try {
    if (!push.enabled) return res.status(503).json({ message: 'Las notificaciones aún no están activadas en el servidor.' })
    const sub = req.body?.subscription
    if (!sub?.endpoint || !sub?.keys?.p256dh || !sub?.keys?.auth) return res.status(400).json({ message: 'Suscripción inválida' })
    const row = {
      user_id: req.user.id, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth,
      user_agent: String(req.headers['user-agent'] || '').slice(0, 200),
    }
    const { error } = await supabase.from('push_subscriptions').upsert(row, { onConflict: 'endpoint' })
    if (error) throw error
    res.json({ ok: true })
  } catch (err) { res.status(500).json({ message: err.message }) }
})

// DELETE /api/push/subscribe  body: { endpoint }
router.delete('/subscribe', async (req, res) => {
  try {
    const endpoint = req.body?.endpoint
    if (endpoint) await supabase.from('push_subscriptions').delete().match({ user_id: req.user.id, endpoint })
    res.json({ ok: true })
  } catch (err) { res.status(500).json({ message: err.message }) }
})

// POST /api/push/test → notificación de prueba a los dispositivos del usuario
router.post('/test', async (req, res) => {
  try {
    const n = await push.sendToUser(req.user.id, {
      title: '¡Listo! Notificaciones activadas 🎉',
      body: 'Así te avisaremos cuando algo esté por vencer.',
      url: '/app/settings#notificaciones', tag: 'sp-test',
    })
    if (!n) return res.status(404).json({ message: 'No encontramos este dispositivo. Desactiva y vuelve a activar las notificaciones.' })
    res.json({ ok: true, sent: n })
  } catch (err) { res.status(500).json({ message: err.message }) }
})

module.exports = router
