const { createClient } = require('@supabase/supabase-js')
const { timedFetch } = require('./metrics')

// Cada llamada a Supabase se mide (Estado del sistema) y se corta si tarda más de 25 s
const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_KEY,
  { global: { fetch: timedFetch } }
)

module.exports = supabase
