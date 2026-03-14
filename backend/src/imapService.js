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
  'star+':        ['starplus.com', 'disneyplus.com'],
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
  'login':  ['código','codigo','code','inicio de sesión','sign in','verificación','verificacion','otp','acceso único','one-time'],
  'reset':  ['restablecer','reset','contraseña','password','recuperar','recovery','cambiar clave'],
  'travel': ['viaje','travel','ubicación','ubicacion','location','estoy de viaje','fuera de casa'],
  'home':   ['hogar','home','actualizar hogar','update home','hogar netflix'],
  'any':    [],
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

function extractMainLink(html = '', text = '') {
  if (!html && !text) return null
  const actionPatterns = [
    /href="(https?:\/\/[^"]+)"[^>]*>[^<]*(?:verif|confirm|accede|access|sign.?in|reset|restabl|actualiz|update|click|continú|continu|open|abr)[^<]*/gi,
    /href="(https?:\/\/(?:www\.)?(?:netflix|disney|max\.com|hbomax|crunchyroll|amazon|primevideo)[^"]+)"/gi,
    /href="(https?:\/\/[^"]{20,})"(?![^>]*(?:track|pixel|unsub|optout|img))/gi,
  ]
  const excludePatterns = [
    /unsub/i, /optout/i, /opt-out/i, /tracking/i, /pixel/i,
    /\.png/i, /\.jpg/i, /\.gif/i, /mailer/i, /sendgrid/i,
    /\?utm_/i, /click\.email/i,
  ]
  const isExcluded = (url) => excludePatterns.some(p => p.test(url))
  const decodeHtmlEntities = (url) => url
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")

  for (const pattern of actionPatterns) {
    const match = pattern.exec(html)
    if (match && match[1] && !isExcluded(match[1])) return decodeHtmlEntities(match[1])
  }
  const plainLinks = text.match(/https?:\/\/[^\s]+/g) || []
  for (const link of plainLinks) {
    if (!isExcluded(link) && link.length > 30) return decodeHtmlEntities(link)
  }
  return null
}

function isFromPlatform(fromEmail, platform) {
  const from         = (fromEmail || '').toLowerCase().trim()
  const fromDomain   = from.split('@')[1] || ''
  const platformName = platform.name.toLowerCase().trim()

  if (platform.allowed_senders && platform.allowed_senders.length > 0) {
    if (platform.allowed_senders.some(s => from === s.toLowerCase().trim())) return true
  }

  const specialKeywords = {
    'hbo max':      ['hbo', 'max'],
    'amazon prime': ['amazon', 'primevideo'],
    'disney+':      ['disney', 'disneyplus'],
    'apple tv':     ['apple'],
    'star+':        ['star', 'disney'],
    'paramount+':   ['paramount'],
  }
  const keywords = specialKeywords[platformName]
    || platformName.replace(/[+]+/g, '').split(/\s+/).filter(w => w.length >= 3)

  if (keywords.some(kw => fromDomain.includes(kw))) return true

  const knownDomains = DEFAULT_SENDER_DOMAINS[platformName] || []
  if (knownDomains.some(d => fromDomain === d || fromDomain.endsWith('.' + d))) return true

  const hasConfig = (platform.allowed_senders && platform.allowed_senders.length > 0) || knownDomains.length > 0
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
  if (emailType === 'any') return true
  const keywords = EMAIL_TYPE_KEYWORDS[emailType] || []
  if (!keywords.length) return true
  const haystack = (subject + ' ' + body).toLowerCase()
  return keywords.some(kw => haystack.includes(kw))
}

function buildResult(parsed, platform, date) {
  const from     = parsed.from?.value?.[0]?.address?.toLowerCase() || ''
  const subject  = parsed.subject || ''
  const text     = parsed.text || ''
  const html     = parsed.html || `<pre style="padding:20px;font-family:sans-serif;white-space:pre-wrap">${text}</pre>`
  const code     = extractCode(text)
  const mainLink = extractMainLink(parsed.html || '', text)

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

          const fromAllowed = allowedSenders.length === 0 ||
            allowedSenders.some(s => from.includes(s.toLowerCase()))

          if (!fromAllowed || !isSafeEmail(subject) || !matchesType(subject, body, emailType))
            return tryNext()

          results.push(buildResult(parsed, platform, date))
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
    connectionTimeout: 15000,
    socketTimeout:     30000,
  })

  console.log(`📡 Conectando IMAP a ${config.host}:${config.port}`)
  await client.connect()
  const lock = await client.getMailboxLock('INBOX')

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

      const fromOk    = isFromPlatform(from, platform)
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

      const date = msgData.envelope?.date || new Date()
      results.push(buildResult(parsed, platform, date))
      console.log(`✅ Correo ${results.length}/${maxResults}`)
    }

    return results
  } finally {
    lock.release()
    await client.logout()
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