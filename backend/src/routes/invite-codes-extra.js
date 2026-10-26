// StreamPanel v2 · Rutas extra de códigos de distribuidor.
// Se montan en el mismo prefijo que invite-codes.js (ver index.js), así no
// hace falta tocar ese archivo. Antes PATCH /:id/phone daba 404.
const router   = require('express').Router()
const supabase = require('../supabase')
const { authMiddleware } = require('../authMiddleware')

router.use(authMiddleware)

// Devuelve el código si el usuario puede gestionarlo (admin o su proveedor)
async function getOwnedCode(req, res) {
  if (!['admin', 'proveedor'].includes(req.user.role)) {
    res.status(403).json({ message: 'Sin permisos' }); return null
  }
  const { data: ic } = await supabase
    .from('invite_codes').select('id, code, provider_id').eq('id', req.params.id).single()
  if (!ic) { res.status(404).json({ message: 'Código no encontrado' }); return null }
  if (req.user.role === 'proveedor' && ic.provider_id !== req.user.id) {
    res.status(403).json({ message: 'No es tuyo' }); return null
  }
  return ic
}

// ── PATCH /api/invite-codes/:id/phone ────────────────────
// Cambia el WhatsApp del distribuidor (código + su usuario)
router.patch('/:id/phone', async (req, res) => {
  const ic = await getOwnedCode(req, res); if (!ic) return
  const phone = typeof req.body.phone === 'string' && req.body.phone.trim() ? req.body.phone.trim() : null
  if (phone && phone.replace(/\D/g, '').length < 7) return res.status(400).json({ message: 'Número inválido' })

  const { error } = await supabase.from('invite_codes').update({ phone }).eq('id', ic.id)
  if (error) return res.status(500).json({ message: error.message })
  await supabase.from('users').update({ phone }).eq('invite_code', ic.code)
  res.json({ message: 'Número actualizado', phone })
})

// ── PATCH /api/invite-codes/:id/label ────────────────────
// Renombra al distribuidor (código + nombre de su usuario)
router.patch('/:id/label', async (req, res) => {
  const ic = await getOwnedCode(req, res); if (!ic) return
  const label = typeof req.body.label === 'string' ? req.body.label.trim() : ''
  if (label.length > 60) return res.status(400).json({ message: 'Máximo 60 caracteres' })

  const { error } = await supabase.from('invite_codes').update({ label: label || null }).eq('id', ic.id)
  if (error) return res.status(500).json({ message: error.message })
  if (label) await supabase.from('users').update({ name: label }).eq('invite_code', ic.code)
  res.json({ message: 'Nombre actualizado', label: label || null })
})

module.exports = router
