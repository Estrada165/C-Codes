// StreamPanel v2 · Rutas públicas (sin sesión)
// GET /api/public/brand?ref=DIST-XXXX
//   Devuelve SOLO nombre, logo y color del proveedor dueño de ese código,
//   para pintar el login del distribuidor. Nada de correos ni datos personales.
const router   = require('express').Router()
const supabase = require('../supabase')

const EMPTY = { panel_name: null, panel_logo_url: null, panel_accent: null }

router.get('/brand', async (req, res) => {
  try {
    const ref = String(req.query.ref || '').toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20)
    if (!ref) return res.json(EMPTY)

    const { data: ic } = await supabase
      .from('invite_codes').select('provider_id, active').eq('code', ref).maybeSingle()
    if (!ic || ic.active === false || !ic.provider_id) return res.json(EMPTY)

    const { data: p } = await supabase
      .from('users').select('panel_name, panel_logo_url, panel_accent').eq('id', ic.provider_id).maybeSingle()

    res.set('Cache-Control', 'public, max-age=300')
    res.json({
      panel_name:     p?.panel_name     || null,
      panel_logo_url: p?.panel_logo_url || null,
      panel_accent:   p?.panel_accent   || null,
    })
  } catch {
    res.json(EMPTY)   // nunca romper el login
  }
})

module.exports = router
