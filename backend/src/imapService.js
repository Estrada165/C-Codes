const { ImapFlow }     = require('imapflow')
const { simpleParser } = require('mailparser')
const POP3 = require('poplib')

// ── Remitentes oficiales por plataforma ─────────────────
const DEFAULT_SENDER_DOMAINS = {
  'netflix':      ['netflix.com'],
  'disney+':      ['disneyplus.com', 'disney.com'],
  'hbo max':      ['hbomax.com', 'max.com', 'hbo.com'],
  'crunchyroll':  ['crunchyroll.com', 'info.crunchyroll.com', 'mail.crunchyroll.com'],
  'amazon prime': ['amazon.com', 'primevideo.com'],
  'spotify':      ['spotify.com'],
  'youtube':      ['google.com', 'youtube.com'],
  'apple tv':     ['apple.com'],
  'paramount+':   ['paramount.com', 'paramountplus.com'],
  'chatgpt':      ['openai.com', 'tm1.openai.com'],
  'openai':       ['openai.com', 'tm1.openai.com'],
  'universal plus': ['universalplus.com', 'nbcuniversal.com', 'peacocktv.com'],
  'universal':    ['universalplus.com', 'nbcuniversal.com'],
  'star+':        ['starplus.com', 'disneyplus.com'],
  'spotify':      ['spotify.com'],
}

const DEFAULT_SENDERS = {
  'netflix': [
    'info@account.netflix.com', 'info@mailer.netflix.com',
    'netflix@mailer.netflix.com', 'no-reply@netflix.com',
    'noreply@netflix.com', 'info@netflix.com',
  ],
  'disney+': [
    'disneyplus@trx.mail2.disneyplus.com', 'disneyplus@mail2.disneyplus.com',
    'no-reply@disneyplus.com', 'noreply@disneyplus.com',
    'disney@mail.disneyplus.com', 'disneyplus@e.disneyplus.com',
    'account@disneyplus.com',
  ],
  'hbo max': [
    'no-reply@hbomax.com', 'noreply@hbomax.com', 'info@hbomax.com',
    'no-reply@max.com', 'noreply@max.com', 'account@max.com', 'no-reply@hbo.com',
  ],
  'crunchyroll': [
    'no-reply@crunchyroll.com', 'noreply@crunchyroll.com',
    'support@crunchyroll.com', 'account@crunchyroll.com',
    'info@crunchyroll.com', 'no-reply@mail.crunchyroll.com',
    'hello@info.crunchyroll.com', 'hello@crunchyroll.com',
    'do-not-reply@crunchyroll.com', 'notifications@crunchyroll.com',
  ],
  'amazon prime': [
    'account-update@amazon.com', 'no-reply@amazon.com', 'noreply@amazon.com',
    'primevideo@amazon.com', 'no-reply@primevideo.com',
    'account-update@primevideo.com', 'do-not-reply@amazon.com',
  ],
  'chatgpt': [
    'noreply@tm1.openai.com', 'no-reply@tm1.openai.com',
    'noreply@openai.com', 'no-reply@openai.com',
    'support@openai.com', 'accounts@openai.com',
  ],
  'openai': [
    'noreply@tm1.openai.com', 'no-reply@tm1.openai.com',
    'noreply@openai.com', 'no-reply@openai.com',
    'support@openai.com', 'accounts@openai.com',
  ],
  'universal plus': [
    'noreply@universalplus.com', 'no-reply@universalplus.com',
    'account@universalplus.com', 'info@universalplus.com',
    'noreply@nbcuniversal.com', 'no-reply@nbcuniversal.com',
    'accounts@universalplus.com', 'support@universalplus.com',
  ],
  'universal': [
    'noreply@universalplus.com', 'no-reply@universalplus.com',
    'account@universalplus.com', 'noreply@nbcuniversal.com',
    'no-reply@nbcuniversal.com', 'accounts@universalplus.com',
  ],
  'spotify': [
  'no-reply@alerts.spotify.com',
  'no-reply@spotify.com',
  'noreply@spotify.com',
  'account@spotify.com',
],
'paramount+': [
    'noreply@paramountplus.com',
    'no-reply@paramountplus.com',
    'account@paramountplus.com',
    'noreply@paramount.com',
  ],
}

// ── Config IMAP automática por dominio conocido ──────────
function getAutoImapConfig(emailAddress) {
  const domain = emailAddress.split('@')[1]?.toLowerCase() || ''
  if (['gmail.com','googlemail.com'].includes(domain))
    return { host: 'imap.gmail.com', port: 993, secure: true, protocol: 'imap' }
  if (['outlook.com','hotmail.com','live.com','msn.com','outlook.es','hotmail.es','live.es','outlook.pe','hotmail.pe'].includes(domain))
    return { host: 'outlook.office365.com', port: 993, secure: true, protocol: 'imap' }
  if (['yahoo.com','yahoo.es','ymail.com','yahoo.com.pe'].includes(domain))
    return { host: 'imap.mail.yahoo.com', port: 993, secure: true, protocol: 'imap' }
  if (['icloud.com','me.com','mac.com'].includes(domain))
    return { host: 'imap.mail.me.com', port: 993, secure: true, protocol: 'imap' }
  return null
}

// ── Tipos de correo ──────────────────────────────────────
const EMAIL_TYPE_KEYWORDS = {
  'login':   ['código','codigo','code','inicio de sesión','sign in','verificación','verificacion','otp','acceso único','one-time'],
  'reset':   ['restablecer','reset','contraseña','password','recuperar','recovery','cambiar clave'],
  'travel':  ['viaje','travel','ubicación','ubicacion','location','estoy de viaje','fuera de casa'],
  'home':    ['hogar','home','actualizar hogar','update home','hogar netflix'],
  // 'account' = cambios sensibles de cuenta (cambio de email, verificar dispositivos, etc.)
  // NUNCA se muestra a distribuidores — solo admin/proveedor
  'account': ['confirma el cambio','cambio de cuenta','cambio en la información','verificar dispositivo','verify device','account change','información de tu cuenta','cambiar correo','change email'],
  'spotify_login': ['código de inicio de sesión', 'login code', 'sign in code', 'iniciar sesión sin contraseña'],
  'any':     [],
}

function extractCode(text = '') {
  const matches = [...text.matchAll(/\b([0-9]{4,8})\b/g)]
  for (const m of matches) {
    const num = parseInt(m[1])
    if (num >= 2000 && num <= 2099) continue
    if ([3001, 5173, 993, 995, 143, 110, 587, 465].includes(num)) continue
    return m[1]
  }
  return null
}

function isTrackingLink(url) {
  const TRACKING = ['links.mail.crunchyroll.com','click.email.netflix.com','email.disneyplus.com','links.email.hbomax.com','click.amazonmail.com','sendgrid.net','mailgun.org']
  try { const h = new URL(url).hostname; return TRACKING.some(d => h === d || h.endsWith('.' + d)) } catch { return false }
}

async function resolveTrackingLink(url) {
  if (!isTrackingLink(url)) return url
  console.log(`🔍 Resolviendo tracking link: ${url.substring(0, 80)}...`)
  try {
    const https = require('https')
    const http  = require('http')
    return await new Promise((resolve) => {
      const lib = url.startsWith('https') ? https : http
      const req = lib.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        }
      }, (res) => {
        console.log(`  📡 Status: ${res.statusCode} | Location: ${res.headers.location || 'ninguno'}`)
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          resolve(res.headers.location)
        } else {
          resolve(url)
        }
        res.resume(); req.destroy()
      })
      req.on('error', (err) => { console.log(`  ❌ Error redirect: ${err.message}`); resolve(url) })
      req.setTimeout(8000, () => { console.log('  ⏱ Timeout redirect'); req.destroy(); resolve(url) })
    })
  } catch (err) { console.log(`  ❌ Exception: ${err.message}`); return url }
}

function extractMainLink(html = '', text = '', platformName = '', emailType = '') {
  if (!html && !text) return null

  const decode = (url) => url
    .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")

  const excluded = [/unsub/i, /optout/i, /opt-out/i, /pixel/i, /\.png/i, /\.jpg/i, /\.gif/i]
  const bad = (u) => excluded.some(p => p.test(u))

  // Para home y travel: excluir links de /password — son el "cambiar contraseña" de seguridad
  const isPasswordReset = (u) => /\/password[?&]/i.test(u) || /lkid=URL_PASSWORD/i.test(u)
  const isActionLink    = (u, type) => {
    if (type === 'home'   && isPasswordReset(u)) return false
    if (type === 'travel' && isPasswordReset(u)) return false
    return true
  }

  let m

  // Crunchyroll: tracking links — tomar el 2do href
  if (platformName.toLowerCase().includes('crunchyroll')) {
    const allHrefs = [...html.matchAll(/href="(https?:\/\/[^"]+)"/gi)]
      .map(m => decode(m[1]))
      .filter(u => !bad(u))
    if (allHrefs.length >= 2) return allHrefs[1]
    if (allHrefs.length === 1) return allHrefs[0]
    return null
  }

  // Para home/travel: el link real es el 3ro — después del logo y del "cambiar contraseña"
  // Orden en el correo: 1=logo, 2=cambiar contraseña, 3=Sí la envié yo ← este queremos
  if (emailType === 'home' || emailType === 'travel') {
    // Extraer todos los links de Netflix del correo
    const netflixLinks = []
    const netPat = /href="(https?:\/\/(?:www\.)?(?:netflix\.com|click\.email\.netflix\.com)[^"]+)"/gi
    while ((m = netPat.exec(html)) !== null) {
      const u = decode(m[1])
      if (!bad(u)) netflixLinks.push(u)
    }

    // Filtrar: excluir links que son logo (solo netflix.com o /browse) y links de /password
    const isLogoLink     = (u) => /^https?:\/\/(www\.)?netflix\.com\/?(\?|$)/i.test(u) || /\/browse/i.test(u)
    const isHelpLink     = (u) => /help|centro|support|signin|session/i.test(u)
    const isSignOutLink  = (u) => /signout|logout|cerrar/i.test(u)

    const actionLinks = netflixLinks.filter(u =>
      !isPasswordReset(u) && !isLogoLink(u) && !isHelpLink(u) && !isSignOutLink(u)
    )

    // El primero que queda después de filtrar es el "Sí, la envié yo"
    if (actionLinks.length > 0) return actionLinks[0]
    return null
  }

  // 1. Links de acción directos con texto reconocible
  const ap = /href="(https?:\/\/[^"]+)"[^>]*>[^<]*(?:verif|confirm|reset|restabl|nueva|new.pass|cambiar|accede|sign.?in|actualiz|click|abr)[^<]*/gi
  while ((m = ap.exec(html)) !== null) {
    const u = decode(m[1]); if (!bad(u)) return u
  }

  // 2. Links directos de plataformas conocidas
  const pp = /href="(https?:\/\/(?:www\.)?(?:sso\.crunchyroll\.com|crunchyroll\.com|netflix\.com|disneyplus\.com|max\.com|hbomax\.com|amazon\.com|primevideo\.com|openai\.com|chatgpt\.com|accounts\.spotify\.com|spotify\.com|paramountplus\.com|paramount\.com)[^"]+)"/gi
  while ((m = pp.exec(html)) !== null) {
    const u = decode(m[1]); if (!bad(u)) return u
  }

  // 3. Links de tracking conocidos
  const tp = /href="(https?:\/\/[^"]{20,})"/gi
  while ((m = tp.exec(html)) !== null) {
    const u = decode(m[1]); if (!bad(u) && isTrackingLink(u)) return u
  }

  // 4. Texto plano
  const plain = text.match(/https?:\/\/\S+/g) || []
  for (const l of plain) { if (!bad(l) && l.length > 30) return decode(l) }
  return null
}


// Dominios de proveedores comunes — para estos siempre filtramos estrictamente
const COMMON_PROVIDERS = [
  'gmail.com', 'googlemail.com',
  'outlook.com', 'hotmail.com', 'live.com', 'msn.com',
  'outlook.es', 'hotmail.es', 'live.es', 'outlook.pe', 'hotmail.pe',
  'yahoo.com', 'yahoo.es', 'ymail.com', 'yahoo.com.pe',
  'icloud.com', 'me.com', 'mac.com',
]

function isFromPlatform(fromEmail, platform) {
  const from         = (fromEmail || '').toLowerCase().trim()
  const fromDomain   = from.split('@')[1] || ''
  const platformName = platform.name.toLowerCase().trim()

  // Dominio del buzón registrado (pasado como _emailDomain desde fetch)
  const buzzonDomain = (platform._emailDomain || '').toLowerCase()
  const isCustomDomain = buzzonDomain && !COMMON_PROVIDERS.includes(buzzonDomain)

  // 1. Remitente exacto en lista permitida por el proveedor — siempre válido
  if (platform.allowed_senders && platform.allowed_senders.length > 0) {
    if (platform.allowed_senders.some(s => from === s.toLowerCase().trim())) return true
  }

  // 2. Dominio conocido de la plataforma, incluyendo subdominios
  // Cubre: netflix.com, em9028.universalplus.com, trx.mail2.disneyplus.com, etc.
  const knownDomains = DEFAULT_SENDER_DOMAINS[platformName] || []
  if (knownDomains.some(d => fromDomain === d || fromDomain.endsWith('.' + d))) return true

  // 3. Palabra clave de la plataforma en el dominio del remitente
  // Cubre subdominios de SendGrid/Mailgun que incluyen el nombre de la plataforma
  const specialKeywords = {
    'hbo max':        ['hbo', 'max'],
    'amazon prime':   ['amazon', 'primevideo'],
    'disney+':        ['disney', 'disneyplus'],
    'apple tv':       ['apple'],
    'star+':          ['star', 'disney'],
    'paramount+':     ['paramount'],
    'chatgpt':        ['openai'],
    'openai':         ['openai'],
    'universal plus': ['universal', 'nbcuniversal', 'peacock'],
    'universal':      ['universal', 'nbcuniversal'],
    'spotify':        ['spotify'],
    'crunchyroll':    ['crunchyroll'],
    'netflix':        ['netflix'],
  }
  const keywords = specialKeywords[platformName]
    || platformName.replace(/[+]+/g, '').split(/\s+/).filter(w => w.length >= 3)
  if (keywords.some(kw => fromDomain.includes(kw))) return true

  // 4. Buzón de dominio propio — confiar en el contenido en vez de bloquear
  // Para Gmail/Outlook/Yahoo NO aplicamos esto porque mezclan correos de muchos remitentes
  // Para dominio propio (szcuenta.com, multistream.shop, etc.) el buzón solo recibe
  // correos de las plataformas registradas, así que el matchesType() es suficiente filtro
  if (isCustomDomain) {
    console.log(`  🌐 Dominio propio (${buzzonDomain}) — confiando en contenido`)
    return true
  }

  // 5. Sin configuración conocida — pasar (matchesType lo filtra por contenido)
  const hasConfig = (platform.allowed_senders && platform.allowed_senders.length > 0)
    || knownDomains.length > 0
  return !hasConfig
}

function isSafeEmail(subject = '') {
  const dangerKeywords = [
    'cancel your account', 'unauthorized access',
    'your account has been compromised', 'suspicious activity detected',
  ]
  return !dangerKeywords.some(kw => subject.toLowerCase().includes(kw))
}

function matchesType(subject = '', body = '', emailType = 'any') {
  const haystack = (subject + ' ' + body).toLowerCase()

  // Si el correo ES de tipo account (cambio de cuenta), solo mostrarlo si se pidió explícitamente
  const accountKws = EMAIL_TYPE_KEYWORDS['account'] || []
  const isAccountEmail = accountKws.some(kw => haystack.includes(kw))
  if (isAccountEmail && emailType !== 'account' && emailType !== 'any') return false

  if (emailType === 'any') return true
  if (emailType === 'account') return isAccountEmail

  const keywords = EMAIL_TYPE_KEYWORDS[emailType] || []
  if (!keywords.length) return true
  return keywords.some(kw => haystack.includes(kw))
}

function buildResult(parsed, platform, date, emailType = '') {
  const from     = parsed.from?.value?.[0]?.address?.toLowerCase() || ''
  const subject  = parsed.subject || ''
  const text     = parsed.text || ''
  const html     = parsed.html || `<pre style="padding:20px;font-family:sans-serif;white-space:pre-wrap">${text}</pre>`
  const code     = extractCode(text)
  const mainLink = extractMainLink(parsed.html || '', text, platform.name, emailType)

  return {
    code,
    mainLink,
    type:       code ? 'OTP' : mainLink ? 'LINK' : 'INFO',
    platform:   platform.name,
    from:       parsed.from?.text || from,
    subject,
    html,
    receivedAt: date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
    dateIso:    date.toISOString(),
  }
}

// ── POP3: retorna hasta maxResults correos ───────────────
async function fetchWithPOP3(emailRecord, config, platform, emailType, maxResults = 3) {
  console.log(`📡 Conectando POP3 a ${config.host}:${config.port}`)

  const platformName   = platform.name.toLowerCase()
  const allowedSenders = platform.allowed_senders || DEFAULT_SENDERS[platformName] || []
  // 48h para no perder correos recientes
  const since          = new Date(Date.now() - 48 * 60 * 60 * 1000)
  const results        = []

  return new Promise((resolve, reject) => {
    const client = new POP3(config.port, config.host, { tlserrs: false, enabletls: config.secure, debug: false })

    client.on('error', err => reject(new Error(`Error POP3: ${err.message}`)))
    client.on('connect', () => { client.login(emailRecord.email, emailRecord.password) })
    client.on('invalid-state', cmd => reject(new Error(`POP3 estado inválido: ${cmd}`)))

    client.on('login', (status) => {
      if (!status) return reject(new Error('POP3 login fallido'))
      client.list()
    })

    client.on('list', (status, msgcount) => {
      if (!status || msgcount === 0) { client.quit(); return resolve([]) }
      console.log(`📬 Mensajes POP3: ${msgcount}`)

      let current = msgcount

      const tryNext = () => {
        if (current < 1 || results.length >= maxResults) {
          client.quit()
          return resolve(results)
        }
        client.retr(current--)
      }

      client.on('retr', async (status, _msgnumber, data) => {
        if (!status) return tryNext()
        try {
          const parsed = await simpleParser(data)
          const date   = parsed.date ? new Date(parsed.date) : new Date()
          if (date < since) return tryNext()

          const from    = parsed.from?.value?.[0]?.address?.toLowerCase() || ''
          const subject = parsed.subject || ''
          const body    = parsed.text || ''
          console.log('📨 POP3:', from, '|', subject)

// Usar isFromPlatform con dominio del buzón — misma lógica que IMAP
const fromAllowed = isFromPlatform(from, {
  ...platform,
  allowed_senders: allowedSenders,
  _emailDomain: emailRecord.email.split('@')[1] || ''
})
if (!fromAllowed || !isSafeEmail(subject) || !matchesType(subject, body, emailType))
  return tryNext()

          const result = buildResult(parsed, platform, date, emailType)
          if (result.mainLink && isTrackingLink(result.mainLink)) {
            const resolved = await resolveTrackingLink(result.mainLink)
            if (resolved !== result.mainLink) {
              console.log(`🔗 Redirect resuelto: ${resolved}`)
              result.mainLink = resolved
            }
          }
          results.push(result)
          console.log(`✅ Correo ${results.length}/${maxResults}`)
        } catch { /* ignore parse error */ }
        tryNext()
      })

      tryNext()
    })
  })
}

// ── IMAP: retorna hasta maxResults correos ───────────────
async function fetchWithIMAP(emailRecord, config, platform, emailType, maxResults = 3) {
  const client = new ImapFlow({
    host:              config.host,
    port:              config.port,
    secure:            config.secure,
    auth:              { user: emailRecord.email, pass: emailRecord.password },
    logger:            false,
    connectionTimeout: 8000,
    socketTimeout:     12000,
  })

console.log(`📡 Conectando IMAP a ${config.host}:${config.port} | ${emailRecord.email}`)
await client.connect().catch(err => { throw new Error(`Fallo IMAP: ${err.message}`) })
let lock
try {
  lock = await client.getMailboxLock('INBOX')
  try {
    // 48h — ventana suficiente para no perder correos recientes
    const since   = new Date(Date.now() - 48 * 60 * 60 * 1000)
    const results = []

    console.log('🔍 Plataforma:', platform.name.toLowerCase(), '| Tipo:', emailType, '| Max:', maxResults)

    const uids = await client.search({ since })
    console.log(`📬 Mensajes en 48h: ${uids.length}`)
    if (!uids.length) return []

    for (const uid of [...uids].reverse()) {
      if (results.length >= maxResults) break

      let msgData = null
      // markSeen: false — NO marcar como leído en el servidor IMAP
      for await (const msg of client.fetch([uid], { envelope: true, markSeen: false })) msgData = msg
      if (!msgData) continue

      const from    = msgData.envelope?.from?.[0]?.address?.toLowerCase() || ''
      const subject = msgData.envelope?.subject || ''
      console.log('📨 IMAP:', from, '|', subject)

      // Pasar el dominio del buzón registrado para distinguir dominio propio vs Gmail
const fromOk = isFromPlatform(from, {
  ...platform,
  _emailDomain: emailRecord.email.split('@')[1] || ''
})
      const safeOk    = isSafeEmail(subject)
      if (!fromOk || !safeOk) {
        console.log(`  ⏭ Saltado: fromOk=${fromOk} safeOk=${safeOk}`)
        continue
      }

      let rawSource = ''
      // markSeen: false también al bajar el source completo
      for await (const msg of client.fetch([uid], { source: true, markSeen: false })) rawSource = msg.source

      const parsed   = await simpleParser(rawSource)
      const body     = parsed.text || ''
      const typeOk   = matchesType(subject, body, emailType)
      console.log(`  🔎 matchesType(${emailType})=${typeOk}`)

      if (!typeOk) continue

      const date   = msgData.envelope?.date || new Date()
      const result = buildResult(parsed, platform, date, emailType)
      // Resolver redirect de tracking links (ej: Crunchyroll)
      if (result.mainLink && isTrackingLink(result.mainLink)) {
        const resolved = await resolveTrackingLink(result.mainLink)
        if (resolved !== result.mainLink) {
          console.log(`🔗 Redirect resuelto: ${resolved}`)
          result.mainLink = resolved
        }
      }
      results.push(result)
      console.log(`✅ Correo ${results.length}/${maxResults}`)
    }

    return results
} finally {
      lock.release()
      await client.logout().catch(() => {})
    }
  } catch (err) {
    await client.logout().catch(() => {})
    throw err
  }
}

// ── Función principal ────────────────────────────────────
async function fetchCodeFromEmail(emailRecord, platform, emailType = 'any', maxResults = 3) {
  if (emailRecord.imap_host) {
    const config = {
      host:     emailRecord.imap_host,
      port:     emailRecord.imap_port || 993,
      secure:   emailRecord.imap_ssl !== false,
      protocol: emailRecord.imap_protocol || 'imap',
    }
    if (config.protocol === 'pop3') {
      return fetchWithPOP3(emailRecord, config, platform, emailType, maxResults)
    }
    return fetchWithIMAP(emailRecord, config, platform, emailType, maxResults)
  }

  const autoConfig = getAutoImapConfig(emailRecord.email)
  if (autoConfig) {
    return fetchWithIMAP(emailRecord, autoConfig, platform, emailType, maxResults)
  }

  const domain   = emailRecord.email.split('@')[1] || ''
  const fallback = { host: `imap.${domain}`, port: 993, secure: true }
  return fetchWithIMAP(emailRecord, fallback, platform, emailType, maxResults)
}

module.exports = { fetchCodeFromEmail }