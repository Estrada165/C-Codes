// StreamPanel · Lectura de correos (IMAP / POP3)
// v2: ordenado + prueba de conexión + mensajes de error claros.
// La lógica de filtrado (remitentes, tipos, links) es la misma de antes.
const https            = require('https')
const http             = require('http')
const { ImapFlow }     = require('imapflow')
const { simpleParser } = require('mailparser')
const POP3             = require('poplib')

/* ══ Configuración ═══════════════════════════════════════ */
const WINDOW_HOURS   = 48      // ventana de búsqueda de correos
const ENVELOPE_BATCH = 25      // cabeceras que se piden al servidor por tanda
const POP3_TIMEOUT   = 45000   // tope para leer por POP3
const TEST_TIMEOUT   = 15000   // tope para la prueba de conexión
const DEBUG          = process.env.IMAP_DEBUG !== '0'   // IMAP_DEBUG=0 apaga los logs

const log = (...args) => { if (DEBUG) console.log(...args) }

// Proveedores con IMAP automático (también se usan para el filtro estricto de remitentes)
const AUTO_IMAP = [
  { host: 'imap.gmail.com',        domains: ['gmail.com', 'googlemail.com'] },
  { host: 'outlook.office365.com', domains: ['outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'outlook.es', 'hotmail.es', 'live.es', 'outlook.pe', 'hotmail.pe'] },
  { host: 'imap.mail.yahoo.com',   domains: ['yahoo.com', 'yahoo.es', 'ymail.com', 'yahoo.com.pe'] },
  { host: 'imap.mail.me.com',      domains: ['icloud.com', 'me.com', 'mac.com'] },
]
const COMMON_PROVIDERS = AUTO_IMAP.flatMap(p => p.domains)

/* ══ Remitentes oficiales por plataforma ═════════════════ */
const DEFAULT_SENDER_DOMAINS = {
  'netflix':        ['netflix.com'],
  'disney+':        ['disneyplus.com', 'disney.com'],
  'hbo max':        ['hbomax.com', 'max.com', 'hbo.com'],
  'crunchyroll':    ['crunchyroll.com', 'info.crunchyroll.com', 'mail.crunchyroll.com'],
  'amazon prime':   ['amazon.com', 'primevideo.com'],
  'spotify':        ['spotify.com'],
  'youtube':        ['google.com', 'youtube.com'],
  'apple tv':       ['apple.com', 'email.apple.com', 'id.apple.com'],
  'apple tv+':      ['apple.com', 'email.apple.com', 'id.apple.com'],
  'apple music':    ['apple.com', 'email.apple.com', 'id.apple.com'],
  'apple':          ['apple.com', 'email.apple.com', 'id.apple.com'],
  'paramount+':     ['paramount.com', 'paramountplus.com'],
  'chatgpt':        ['openai.com', 'tm1.openai.com'],
  'openai':         ['openai.com', 'tm1.openai.com'],
  'universal plus': ['universalplus.com', 'nbcuniversal.com', 'peacocktv.com'],
  'universal':      ['universalplus.com', 'nbcuniversal.com'],
  'star+':          ['starplus.com', 'disneyplus.com'],
}

const OPENAI_SENDERS = [
  'noreply@tm1.openai.com', 'no-reply@tm1.openai.com',
  'noreply@openai.com', 'no-reply@openai.com',
  'support@openai.com', 'accounts@openai.com',
]

const APPLE_SENDERS = ['noreply@apple.com', 'no_reply@email.apple.com', 'appleid@id.apple.com', 'no_reply@apple.com']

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
  'chatgpt': OPENAI_SENDERS,
  'openai':  OPENAI_SENDERS,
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
  'apple tv':    APPLE_SENDERS,
  'apple tv+':   APPLE_SENDERS,
  'apple music': APPLE_SENDERS,
  'apple':       APPLE_SENDERS,
  'spotify': [
    'no-reply@alerts.spotify.com', 'no-reply@spotify.com',
    'noreply@spotify.com', 'account@spotify.com',
  ],
  'paramount+': [
    'noreply@paramountplus.com', 'no-reply@paramountplus.com',
    'account@paramountplus.com', 'noreply@paramount.com',
  ],
}

// Palabras que suelen aparecer en el dominio del remitente (SendGrid/Mailgun, subdominios)
const PLATFORM_DOMAIN_KEYWORDS = {
  'hbo max':        ['hbo', 'max'],
  'amazon prime':   ['amazon', 'primevideo'],
  'disney+':        ['disney', 'disneyplus'],
  'apple tv':       ['apple'],
  'apple tv+':      ['apple'],
  'apple music':    ['apple'],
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

/* ══ Tipos de correo ═════════════════════════════════════ */
const EMAIL_TYPE_KEYWORDS = {
  'login':   ['código', 'codigo', 'code', 'inicio de sesión', 'sign in', 'verificación', 'verificacion', 'otp', 'acceso único', 'one-time'],
  'reset':   ['restablecer', 'reset', 'contraseña', 'password', 'recuperar', 'recovery', 'cambiar clave'],
  'travel':  ['viaje', 'travel', 'ubicación', 'ubicacion', 'location', 'estoy de viaje', 'fuera de casa'],
  'home':    ['hogar', 'home', 'actualizar hogar', 'update home', 'hogar netflix'],
  // 'account' = cambios sensibles (cambio de email, verificar dispositivo…) — solo si se pide explícitamente
  'account': ['confirma el cambio', 'cambio de cuenta', 'cambio en la información', 'verificar dispositivo', 'verify device', 'account change', 'información de tu cuenta', 'cambiar correo', 'change email'],
  'spotify_login': ['código de inicio de sesión', 'login code', 'sign in code', 'iniciar sesión sin contraseña'],
  'any':     [],
}

// Correos que SOLO valen para restablecer contraseña aunque traigan «código»/«verificación».
// Apple: el código para cambiar la contraseña llega como «Verifica tu dirección de correo electrónico».
const RESET_ONLY_PHRASES = ['verifica tu dirección de correo', 'nueva cuenta de apple', 'verify your email address', 'new apple account']

const DANGER_SUBJECTS = [
  'cancel your account', 'unauthorized access',
  'your account has been compromised', 'suspicious activity detected',
]

const IGNORED_NUMBERS = [3001, 5173, 993, 995, 143, 110, 587, 465]

const TRACKING_DOMAINS = [
  'links.mail.crunchyroll.com', 'click.email.netflix.com', 'email.disneyplus.com',
  'links.email.hbomax.com', 'click.amazonmail.com', 'sendgrid.net', 'mailgun.org',
]

const EXCLUDED_LINKS = [/unsub/i, /optout/i, /opt-out/i, /pixel/i, /\.png/i, /\.jpg/i, /\.gif/i]

/* ══ Utilidades ══════════════════════════════════════════ */
const domainOf  = (address = '') => (address.split('@')[1] || '').toLowerCase()
const hoursAgo  = (h) => new Date(Date.now() - h * 60 * 60 * 1000)
const isBadLink = (u) => EXCLUDED_LINKS.some(p => p.test(u))
const decodeUrl = (url) => url
  .replace(/&amp;/gi, '&').replace(/&lt;/gi, '<').replace(/&gt;/gi, '>')
  .replace(/&quot;/gi, '"').replace(/&#39;/gi, "'")
const escapeHtml = (s = '') => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

// Error con el mismo mensaje de antes, pero conservando los datos para traducirlo
function wrapError(prefix, err) {
  const e = new Error(`${prefix}: ${err?.message || err}`)
  e.connectionError      = true   // falló la conexión/login (no la lectura de un correo)
  e.code                 = err?.code
  e.responseText         = err?.responseText
  e.authenticationFailed = err?.authenticationFailed
  return e
}

// Incluye la respuesta del servidor (p. ej. "-ERR invalid password") para saber el motivo real
const pop3LoginMsg = (data) => {
  const reply = String(data || '').replace(/\s+/g, ' ').trim().slice(0, 160)
  return reply ? `POP3 login fallido (servidor: ${reply})` : 'POP3 login fallido'
}
const connErr = (msg) => Object.assign(new Error(msg), { connectionError: true })

/* ══ Servidor a usar para un correo ══════════════════════ */
function getAutoImapConfig(emailAddress) {
  const domain = domainOf(emailAddress)
  const match  = AUTO_IMAP.find(p => p.domains.includes(domain))
  return match ? { host: match.host, port: 993, secure: true, protocol: 'imap' } : null
}

// Acepta el registro de BD (imap_host…) — devuelve { host, port, secure, protocol }
function resolveConfig(record) {
  if (record.imap_host) {
    return {
      host:     record.imap_host,
      port:     record.imap_port || 993,
      secure:   record.imap_ssl !== false,
      protocol: record.imap_protocol || 'imap',
    }
  }
  return getAutoImapConfig(record.email)
    || { host: `imap.${domainOf(record.email)}`, port: 993, secure: true, protocol: 'imap' }
}

/* ══ Extracción de código y link ═════════════════════════ */
// Busca el código del correo. Puede ser numérico (482913) o con letras (SUKCHM, A7K2Q9).
// Descarta relleno tipo "000000", colores (#000000), años y puertos, y prefiere lo que
// aparece cerca de palabras como «código» o que va solo, destacado, dentro del correo.
const CODE_HINT = /(c[oó]digo|code|acceso|verificaci[oó]n|verification|passcode|otp|pin|clave temporal|one[- ]time)/i
const sameDigits = (n) => /^(\d)\1+$/.test(n)
// Palabras en MAYÚSCULAS que nunca son un código
const NOT_CODES = new Set(('NETFLIX DISNEY UNIVERSAL PLUS PEACOCK SPOTIFY PRIME AMAZON VIDEO CHATGPT OPENAI CRUNCHYROLL PARAMOUNT ' +
  'MAX HBO STAR APPLE GOOGLE YOUTUBE CODE CODIGO CÓDIGO ACCESO LOGIN SIGNIN HOLA HELLO GRACIAS THANKS TEAM EQUIPO HELP AYUDA ' +
  'SUPPORT SOPORTE PRIVACY TERMS TÉRMINOS NOTA NOTE IMPORTANTE IMPORTANT VERIFY VERIFICAR ACCOUNT CUENTA EMAIL CORREO ' +
  'USUARIO USER PASSWORD CONTRASEÑA HOGAR HOME TRAVEL VIAJE TEMPORAL TEMPORARY CLICK AQUÍ AQUI HERE ENTER INGRESA OTP PIN ' +
  'HTML HTTP HTTPS WWW COM NBCUNIVERSAL INC LLC SAC USA PERU PERÚ LATAM SPAM DMARC UTF ' +
  'RESET RESTABLECER VERIFICAR INICIAR ENTRAR CONFIRMAR CONFIRM ACEPTAR ACCEDER CAMBIAR ACTIVAR ABRIR OPEN START SIGN JOIN WATCH ' +
  'NUEVO NUEVA MIEMBRO MEMBER PREMIUM BASIC STANDARD PERFIL PROFILE').split(' '))

// Textos que van solos en una etiqueta del HTML (así se muestran los códigos destacados)
function isolatedTokens(html) {
  const set = new Set()
  if (!html) return set
  const clean = html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<script[\s\S]*?<\/script>/gi, ' ')
  for (const m of clean.matchAll(/>\s*(?:&nbsp;|\s)*([A-Za-z0-9](?:[A-Za-z0-9 -]{2,14}[A-Za-z0-9])?)(?:&nbsp;|\s)*</g)) {
    const t = m[1].replace(/[\s-]/g, '')
    if (t.length >= 4 && t.length <= 8) set.add(t)
  }
  // Lo que está dentro de un enlace es un botón («RESET», «VERIFICAR»), no un código
  set.links = new Set()
  for (const m of clean.matchAll(/<a\b[^>]*>([\s\S]{0,80}?)<\/a>/gi)) {
    const t = m[1].replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').trim()
    if (/^[A-Za-z0-9]{4,8}$/.test(t)) set.links.add(t)
  }
  return set
}

function codeCandidates(text, isolated = new Set()) {
  const out = []
  // 1 · Numéricos
  for (const m of text.matchAll(/(?<![#\d.,\/:-])([0-9]{4,8})(?![\d.,\/:-]?\d)/g)) {
    const n = m[1], num = parseInt(n, 10)
    if (sameDigits(n)) continue                     // 0000, 000000, 111111…
    if (num >= 1990 && num <= 2099) continue        // años
    if (IGNORED_NUMBERS.includes(num)) continue     // puertos
    const before = text.slice(Math.max(0, m.index - 120), m.index)
    let score = 0
    if (CODE_HINT.test(before)) score += 2
    if (n.length === 6) score += 1
    if (isolated.has(n)) score += 2
    out.push({ n, score, i: m.index })
  }
  // 2 · Con letras (en mayúsculas, con o sin números): solo si hay pistas claras
  for (const m of text.matchAll(/(?<![A-Za-z0-9#@._\/-])([A-Z0-9]{4,8})(?![A-Za-z0-9@._\/-])/g)) {
    const n = m[1]
    if (/^\d+$/.test(n)) continue                   // ya cubierto arriba
    if (NOT_CODES.has(n)) continue
    if (/^[A-F0-9]{6}$/.test(n) && /\d/.test(n) && text[m.index - 1] === '#') continue   // color
    const before = text.slice(Math.max(0, m.index - 120), m.index)
    const hint = CODE_HINT.test(before)
    const alone = isolated.has(n)
    const lettersOnly = !/\d/.test(n)
    // Solo letras (SUKCHM): siempre con «código» cerca. Con números (A7K2Q9): pista o destacado.
    if (lettersOnly ? !hint : !(alone || hint)) continue
    if (lettersOnly && isolated.links?.has(n)) continue   // texto de un botón, no un código
    let score = 0
    if (hint) score += 3
    if (alone) score += 2
    if (n.length === 6) score += 1
    out.push({ n, score, i: m.index })
  }
  return out
}

function extractCode(text = '', html = '') {
  const isolated = isolatedTokens(html)
  const plain = html
    ? html.replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&[a-z]+;/gi, ' ')
    : ''
  let list = codeCandidates(text, isolated)
  // El texto plano a veces viene sin el código (solo en el HTML): se revisan ambos
  if (plain) {
    const seen = new Set(list.map(c => c.n))
    for (const c of codeCandidates(plain, isolated)) if (!seen.has(c.n)) list.push({ ...c, i: c.i + 1e6 })
  }
  if (!list.length) return null
  list.sort((a, b) => b.score - a.score || a.i - b.i)
  return list[0].n
}

function isTrackingLink(url) {
  try {
    const h = new URL(url).hostname
    return TRACKING_DOMAINS.some(d => h === d || h.endsWith('.' + d))
  } catch { return false }
}

// Sigue UNA redirección de los links de tracking para llegar al link real
function resolveTrackingLink(url) {
  if (!isTrackingLink(url)) return Promise.resolve(url)
  log(`🔍 Resolviendo tracking link: ${url.substring(0, 80)}...`)
  return new Promise((resolve) => {
    try {
      const lib = url.startsWith('https') ? https : http
      const req = lib.get(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept':     'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        },
      }, (res) => {
        log(`  📡 Status: ${res.statusCode} | Location: ${res.headers.location || 'ninguno'}`)
        const redirected = res.statusCode >= 300 && res.statusCode < 400 && res.headers.location
        resolve(redirected ? res.headers.location : url)
        res.resume(); req.destroy()
      })
      req.on('error', (err) => { log(`  ❌ Error redirect: ${err.message}`); resolve(url) })
      req.setTimeout(8000, () => { log('  ⏱ Timeout redirect'); req.destroy(); resolve(url) })
    } catch (err) { log(`  ❌ Exception: ${err.message}`); resolve(url) }
  })
}

function extractMainLink(html = '', text = '', platformName = '', emailType = '') {
  if (!html && !text) return null
  let m

  // Crunchyroll: todo son links de tracking — el 2do href es el de la acción
  if (platformName.toLowerCase().includes('crunchyroll')) {
    const hrefs = [...html.matchAll(/href="(https?:\/\/[^"]+)"/gi)].map(x => decodeUrl(x[1])).filter(u => !isBadLink(u))
    return hrefs[1] || hrefs[0] || null
  }

  // Netflix hogar/viaje: orden en el correo = logo, cambiar contraseña, «Sí, la envié yo» ← este
  if (emailType === 'home' || emailType === 'travel') {
    const isPasswordReset = (u) => /\/password[?&]/i.test(u) || /lkid=URL_PASSWORD/i.test(u)
    const isLogoLink      = (u) => /^https?:\/\/(www\.)?netflix\.com\/?(\?|$)/i.test(u) || /\/browse/i.test(u)
    const isHelpLink      = (u) => /help|centro|support|signin|session/i.test(u)
    const isSignOutLink   = (u) => /signout|logout|cerrar/i.test(u)

    const netPat = /href="(https?:\/\/(?:www\.)?(?:netflix\.com|click\.email\.netflix\.com)[^"]+)"/gi
    while ((m = netPat.exec(html)) !== null) {
      const u = decodeUrl(m[1])
      if (!isBadLink(u) && !isPasswordReset(u) && !isLogoLink(u) && !isHelpLink(u) && !isSignOutLink(u)) return u
    }
    return null
  }

  // 1. Links con texto de acción reconocible
  const actionPat = /href="(https?:\/\/[^"]+)"[^>]*>[^<]*(?:verif|confirm|reset|restabl|nueva|new.pass|cambiar|accede|sign.?in|actualiz|click|abr)[^<]*/gi
  while ((m = actionPat.exec(html)) !== null) {
    const u = decodeUrl(m[1]); if (!isBadLink(u)) return u
  }

  // 2. Links directos de plataformas conocidas
  const platPat = /href="(https?:\/\/(?:www\.)?(?:sso\.crunchyroll\.com|crunchyroll\.com|netflix\.com|disneyplus\.com|max\.com|hbomax\.com|amazon\.com|primevideo\.com|openai\.com|chatgpt\.com|accounts\.spotify\.com|spotify\.com|paramountplus\.com|paramount\.com)[^"]+)"/gi
  while ((m = platPat.exec(html)) !== null) {
    const u = decodeUrl(m[1]); if (!isBadLink(u)) return u
  }

  // 3. Links de tracking conocidos
  const trackPat = /href="(https?:\/\/[^"]{20,})"/gi
  while ((m = trackPat.exec(html)) !== null) {
    const u = decodeUrl(m[1]); if (!isBadLink(u) && isTrackingLink(u)) return u
  }

  // 4. Texto plano
  for (const l of text.match(/https?:\/\/\S+/g) || []) {
    if (!isBadLink(l) && l.length > 30) return decodeUrl(l)
  }
  return null
}

/* ══ Filtros ═════════════════════════════════════════════ */
function isFromPlatform(fromEmail, platform) {
  const from         = (fromEmail || '').toLowerCase().trim()
  const fromDomain   = domainOf(from)
  const platformName = platform.name.toLowerCase().trim()
  const mailboxDom   = (platform._emailDomain || '').toLowerCase()
  const senders      = platform.allowed_senders || []

  // 1. Remitente exacto permitido por el proveedor
  if (senders.some(s => from === s.toLowerCase().trim())) return true

  // 2. Dominio conocido de la plataforma (incluye subdominios)
  const knownDomains = DEFAULT_SENDER_DOMAINS[platformName] || []
  if (knownDomains.some(d => fromDomain === d || fromDomain.endsWith('.' + d))) return true

  // 3. Nombre de la plataforma dentro del dominio del remitente
  const keywords = PLATFORM_DOMAIN_KEYWORDS[platformName]
    || platformName.replace(/[+]+/g, '').split(/\s+/).filter(w => w.length >= 3)
  if (keywords.some(kw => fromDomain.includes(kw))) return true

  // 4. Buzón de dominio propio: solo recibe correos de plataformas → se confía en el contenido
  if (mailboxDom && !COMMON_PROVIDERS.includes(mailboxDom)) {
    log(`  🌐 Dominio propio (${mailboxDom}) — confiando en contenido`)
    return true
  }

  // 5. Sin configuración conocida → pasa (matchesType filtra por contenido)
  return !(senders.length > 0 || knownDomains.length > 0)
}

function isSafeEmail(subject = '') {
  const s = subject.toLowerCase()
  return !DANGER_SUBJECTS.some(kw => s.includes(kw))
}

function matchesType(subject = '', body = '', emailType = 'any') {
  const haystack       = (subject + ' ' + body).toLowerCase()
  const isAccountEmail = EMAIL_TYPE_KEYWORDS.account.some(kw => haystack.includes(kw))

  // Los correos de cambio de cuenta solo salen si se piden explícitamente (o 'any')
  if (isAccountEmail && emailType !== 'account' && emailType !== 'any') return false
  if (emailType === 'any')     return true
  if (emailType === 'account') return isAccountEmail

  // Restablecer contraseña de Apple: solo sale al pedir «reset», nunca como inicio de sesión
  if (RESET_ONLY_PHRASES.some(kw => haystack.includes(kw))) return emailType === 'reset'

  const keywords = EMAIL_TYPE_KEYWORDS[emailType] || []
  return !keywords.length || keywords.some(kw => haystack.includes(kw))
}

/* ══ Resultado ═══════════════════════════════════════════ */
// Netflix «restablecer contraseña» y «actualizar hogar» se resuelven con el ENLACE (abrirlo en incógnito),
// no traen código. Ahí no se extrae ningún número para no mostrar uno sin utilidad.
const NETFLIX_LINK_ONLY_SUBJECT = /hogar|household|restablec|reset|contrase(ñ|n)a|password/i
function isLinkOnly(platformName = '', emailType = '', subject = '') {
  if (!/netflix/i.test(platformName)) return false
  if (emailType === 'reset' || emailType === 'home') return true
  if (!emailType || emailType === 'any') return NETFLIX_LINK_ONLY_SUBJECT.test(subject)
  return false
}

async function buildResult(parsed, platform, date, emailType = '') {
  const fromAddr = parsed.from?.value?.[0]?.address?.toLowerCase() || ''
  const text     = parsed.text || ''
  const html     = parsed.html || `<pre style="padding:20px;font-family:sans-serif;white-space:pre-wrap">${escapeHtml(text)}</pre>`
  const code     = isLinkOnly(platform.name, emailType, parsed.subject || '') ? null : extractCode(text, parsed.html || '')
  let mainLink   = extractMainLink(parsed.html || '', text, platform.name, emailType)

  if (mainLink && isTrackingLink(mainLink)) {
    const resolved = await resolveTrackingLink(mainLink)
    if (resolved !== mainLink) { log(`🔗 Redirect resuelto: ${resolved}`); mainLink = resolved }
  }

  return {
    code,
    mainLink,
    type:       code ? 'OTP' : mainLink ? 'LINK' : 'INFO',
    platform:   platform.name,
    from:       parsed.from?.text || fromAddr,
    subject:    parsed.subject || '',
    html,
    receivedAt: date.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
    dateIso:    date.toISOString(),
  }
}

/* ══ IMAP ════════════════════════════════════════════════ */
function createImapClient(record, config) {
  const client = new ImapFlow({
    host:              config.host,
    port:              config.port,
    secure:            config.secure,
    auth:              { user: record.email, pass: record.password },
    logger:            false,
    connectionTimeout: 8000,
    socketTimeout:     12000,
  })
  // Sin este listener, un corte de socket tumba el proceso de Node
  client.on('error', (err) => log(`⚠️ IMAP socket: ${err.message}`))
  return client
}

const safeLogout = (client) => client.logout().catch(() => {})

async function fetchWithIMAP(record, config, platform, emailType, maxResults = 3) {
  const client = createImapClient(record, config)
  log(`📡 Conectando IMAP a ${config.host}:${config.port} | ${record.email}`)

  try { await client.connect() } catch (err) { await safeLogout(client); throw wrapError('Fallo IMAP', err) }

  let lock
  try {
    lock = await client.getMailboxLock('INBOX')
    log('🔍 Plataforma:', platform.name.toLowerCase(), '| Tipo:', emailType, '| Max:', maxResults)

    const seqs = (await client.search({ since: hoursAgo(WINDOW_HOURS) })) || []
    log(`📬 Mensajes en ${WINDOW_HOURS}h: ${seqs.length}`)
    if (!seqs.length) return []

    const filterPlatform = { ...platform, _emailDomain: domainOf(record.email) }
    const newestFirst    = [...seqs].reverse()
    const results        = []

    // Las cabeceras se piden por tandas (antes era una consulta por correo)
    for (let i = 0; i < newestFirst.length && results.length < maxResults; i += ENVELOPE_BATCH) {
      const batch     = newestFirst.slice(i, i + ENVELOPE_BATCH)
      const envelopes = new Map()
      for await (const msg of client.fetch(batch, { envelope: true, markSeen: false })) envelopes.set(msg.seq, msg.envelope)

      for (const seq of batch) {
        if (results.length >= maxResults) break
        const env = envelopes.get(seq)
        if (!env) continue

        const from    = env.from?.[0]?.address?.toLowerCase() || ''
        const subject = env.subject || ''
        log('📨 IMAP:', from, '|', subject)

        const fromOk = isFromPlatform(from, filterPlatform)
        const safeOk = isSafeEmail(subject)
        if (!fromOk || !safeOk) { log(`  ⏭ Saltado: fromOk=${fromOk} safeOk=${safeOk}`); continue }

        // markSeen: false → no se marca como leído en el servidor
        const full = await client.fetchOne(seq, { source: true, markSeen: false })
        if (!full?.source) continue

        const parsed = await simpleParser(full.source)
        const typeOk = matchesType(subject, parsed.text || '', emailType)
        log(`  🔎 matchesType(${emailType})=${typeOk}`)
        if (!typeOk) continue

        results.push(await buildResult(parsed, platform, env.date || new Date(), emailType))
        log(`✅ Correo ${results.length}/${maxResults}`)
      }
    }
    return results
  } finally {
    lock?.release()
    await safeLogout(client)
  }
}

/* ══ POP3 ════════════════════════════════════════════════ */
function createPop3Client(config) {
  return new POP3(config.port, config.host, { tlserrs: false, enabletls: config.secure, debug: false })
}

function fetchWithPOP3(record, config, platform, emailType, maxResults = 3) {
  log(`📡 Conectando POP3 a ${config.host}:${config.port}`)

  // POP3 usa la lista por defecto de remitentes si el proveedor no configuró una
  const allowedSenders = platform.allowed_senders || DEFAULT_SENDERS[platform.name.toLowerCase()] || []
  const filterPlatform = { ...platform, allowed_senders: allowedSenders, _emailDomain: domainOf(record.email) }
  const since          = hoursAgo(WINDOW_HOURS)
  const results        = []

  return new Promise((resolve, reject) => {
    const client = createPop3Client(config)
    let settled  = false
    const finish = (err, value) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { client.quit() } catch { /* ignore */ }
      err ? reject(err) : resolve(value)
    }
    const timer = setTimeout(() => finish(connErr('POP3: el servidor no respondió (timeout)')), POP3_TIMEOUT)

    client.on('error',         err => finish(wrapError('Error POP3', err)))
    client.on('invalid-state', cmd => finish(connErr(`POP3 estado inválido: ${cmd}`)))
    client.on('connect',       ()  => client.login(record.email, record.password))
    client.on('login', (status, data) => {
      if (!status) return finish(connErr(pop3LoginMsg(data)))
      client.list()
    })

    client.on('list', (status, msgcount) => {
      if (!status || !msgcount) return finish(null, [])
      log(`📬 Mensajes POP3: ${msgcount}`)

      let current = msgcount
      const tryNext = () => {
        if (current < 1 || results.length >= maxResults) return finish(null, results)
        client.retr(current--)
      }

      client.on('retr', async (ok, _num, data) => {
        if (!ok) return tryNext()
        try {
          const parsed = await simpleParser(data)
          const date   = parsed.date ? new Date(parsed.date) : new Date()
          if (date < since) return tryNext()

          const from    = parsed.from?.value?.[0]?.address?.toLowerCase() || ''
          const subject = parsed.subject || ''
          log('📨 POP3:', from, '|', subject)

          if (isFromPlatform(from, filterPlatform) && isSafeEmail(subject) && matchesType(subject, parsed.text || '', emailType)) {
            results.push(await buildResult(parsed, platform, date, emailType))
            log(`✅ Correo ${results.length}/${maxResults}`)
          }
        } catch { /* correo ilegible → se salta */ }
        tryNext()
      })

      tryNext()
    })
  })
}

/* ══ Prueba de conexión (solo inicia sesión, no lee correos) ══ */
function testPOP3(record, config) {
  return new Promise((resolve, reject) => {
    const client = createPop3Client(config)
    let settled  = false
    const finish = (err) => {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try { client.quit() } catch { /* ignore */ }
      err ? reject(err) : resolve()
    }
    const timer = setTimeout(() => finish(new Error('timeout')), TEST_TIMEOUT)
    client.on('error',         err => finish(err))
    client.on('invalid-state', cmd => finish(new Error(`POP3 estado inválido: ${cmd}`)))
    client.on('connect',       ()  => client.login(record.email, record.password))
    client.on('login', (status, data) => finish(status ? null : new Error(pop3LoginMsg(data))))
  })
}

async function testIMAP(record, config) {
  const client = createImapClient(record, config)
  const timeout = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TEST_TIMEOUT))
  try {
    await Promise.race([client.connect(), timeout])   // connect() ya incluye el login
  } finally {
    await safeLogout(client)
  }
}

// record: { email, password, imap_host?, imap_port?, imap_ssl?, imap_protocol? }
async function testConnection(record) {
  const config = resolveConfig(record)
  if (config.protocol === 'pop3') await testPOP3(record, config)
  else await testIMAP(record, config)
  return { host: config.host, port: config.port, protocol: config.protocol }
}

/* ══ Traduce errores técnicos a algo que el usuario entienda ══ */
function friendlyError(err) {
  const raw = `${err?.message || ''} ${err?.responseText || ''} ${err?.code || ''}`.toLowerCase()

  if (/application-specific|app password|contraseña de aplicación/.test(raw))
    return 'Este correo necesita una clave de aplicación, no la contraseña normal.'
  if (err?.authenticationFailed || /authenticationfailed|authenticate failed|invalid credentials|login fallido|login failed|logon failure|username and password|\b535\b/.test(raw))
    return 'Correo o clave incorrectos. Revisa la clave de aplicación.'
  if (/imap.*(disabled|not enabled)|(disabled|not enabled).*imap|web login required/.test(raw))
    return 'IMAP está desactivado en este correo. Actívalo en su configuración.'
  if (/enotfound|eai_again|getaddrinfo/.test(raw))
    return 'No se encontró el servidor. Revisa el servidor IMAP.'
  if (/timeout|timed out|etimedout|econnrefused|ehostunreach|econnreset/.test(raw))
    return 'El servidor no respondió. Revisa el servidor y el puerto.'
  if (/certificate|ssl|tls|eproto|wrong version number/.test(raw))
    return 'Error de seguridad (SSL). Prueba cambiando la encriptación o el puerto.'
  return (err?.message || 'No se pudo conectar con el correo').slice(0, 160)
}

/* ══ Función principal ═══════════════════════════════════ */
async function fetchCodeFromEmail(record, platform, emailType = 'any', maxResults = 3) {
  const config = resolveConfig(record)
  return config.protocol === 'pop3'
    ? fetchWithPOP3(record, config, platform, emailType, maxResults)
    : fetchWithIMAP(record, config, platform, emailType, maxResults)
}

module.exports = {
  isLinkOnly, fetchCodeFromEmail, testConnection, friendlyError, extractCode }