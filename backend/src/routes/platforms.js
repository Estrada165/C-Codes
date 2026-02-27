const router   = require('express').Router()
const supabase  = require('../supabase')
const { authMiddleware, adminOnly } = require('../authMiddleware')

router.use(authMiddleware)

// ── GET /api/platforms (all users) ──────────────────────
router.get('/', async (req, res) => {
  const { data, error } = await supabase
    .from('platforms')
    .select('*')
    .eq('active', true)
    .order('name')

  if (error) return res.status(500).json({ message: error.message })
  res.json(data)
})

// ── POST /api/platforms (admin only) ────────────────────
router.post('/', adminOnly, async (req, res) => {
  const { name, color, allowedSenders } = req.body
  const { data, error } = await supabase
    .from('platforms')
    .insert({ name, color, allowed_senders: allowedSenders, active: true })
    .select()
    .single()

  if (error) return res.status(500).json({ message: error.message })
  res.status(201).json(data)
})

// ── DELETE /api/platforms/:id (admin only) ──────────────
router.delete('/:id', adminOnly, async (req, res) => {
  const { error } = await supabase
    .from('platforms')
    .update({ active: false })
    .eq('id', req.params.id)

  if (error) return res.status(500).json({ message: error.message })
  res.json({ message: 'Plataforma desactivada' })
})

module.exports = router