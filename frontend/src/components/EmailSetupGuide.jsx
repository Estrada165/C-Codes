// StreamPanel v2 · Guía paso a paso para obtener la clave de aplicación,
// según el proveedor del correo (detectado por el dominio).
import { useState } from 'react'
import { ExternalLink, Copy, Check, ChevronDown, ChevronUp, HelpCircle, AlertTriangle } from 'lucide-react'

const GMAIL = {
  name: 'Gmail',
  steps: [
    { t: 'Abre una ventana de incógnito', d: 'En la PC: Ctrl + Shift + N (Chrome) o Ctrl + Shift + P (Firefox/Edge). En el celular: menú del navegador → «Nueva pestaña de incógnito». Así no se mezcla con tu Gmail personal.' },
    { t: 'Inicia sesión con el Gmail que vas a registrar', url: 'https://accounts.google.com', d: 'Entra con el correo y la contraseña de la cuenta que vas a agregar al panel.' },
    { t: 'Activa la verificación en 2 pasos', url: 'https://myaccount.google.com/signinoptions/twosv', d: 'Pulsa «Activar» y sigue los pasos (te pedirá un número de teléfono). Sin esto, Google no deja crear claves de aplicación.' },
    { t: 'Revisa que IMAP esté activado', url: 'https://mail.google.com/mail/u/0/#settings/fwdandpop', d: 'Gmail → Configuración → «Reenvío y correo POP/IMAP» → marca «Habilitar IMAP» y guarda. Si no ves esa opción, ya viene activado.' },
    { t: 'Crea la clave de aplicación', url: 'https://myaccount.google.com/apppasswords', d: 'Escribe un nombre (por ejemplo «StreamPanel») y pulsa «Crear». Google te mostrará una clave de 16 letras.' },
    { t: 'Copia la clave y pégala aquí', d: 'Pégala en el campo «Contraseña / clave de aplicación». Los espacios se quitan solos. Esa clave solo se muestra una vez.' },
  ],
}
const YAHOO = {
  name: 'Yahoo',
  steps: [
    { t: 'Abre una ventana de incógnito', d: 'Así no se mezcla con otra cuenta que tengas abierta.' },
    { t: 'Inicia sesión y entra a Seguridad de la cuenta', url: 'https://login.yahoo.com/account/security', d: 'Entra con la cuenta de Yahoo que vas a registrar.' },
    { t: 'Genera una contraseña de aplicación', d: 'En la misma página: «Generar contraseña de aplicación» → ponle un nombre (StreamPanel) → «Generar».' },
    { t: 'Copia la clave y pégala aquí', d: 'Pégala en el campo «Contraseña / clave de aplicación».' },
  ],
}
const ICLOUD = {
  name: 'iCloud',
  steps: [
    { t: 'Inicia sesión en tu cuenta de Apple', url: 'https://account.apple.com', d: 'Usa el Apple ID del correo que vas a registrar. Necesita la autenticación de dos factores activada.' },
    { t: 'Crea una contraseña específica para apps', d: '«Inicio de sesión y seguridad» → «Contraseñas específicas de app» → «+» → nombre: StreamPanel.' },
    { t: 'Copia la clave y pégala aquí', d: 'Pégala en el campo «Contraseña / clave de aplicación».' },
  ],
}

const BY_DOMAIN = {
  'gmail.com': GMAIL, 'googlemail.com': GMAIL,
  'yahoo.com': YAHOO, 'yahoo.es': YAHOO, 'ymail.com': YAHOO, 'yahoo.com.pe': YAHOO,
  'icloud.com': ICLOUD, 'me.com': ICLOUD, 'mac.com': ICLOUD,
}
const OUTLOOK_DOMAINS = ['outlook.com', 'hotmail.com', 'live.com', 'msn.com', 'outlook.es', 'hotmail.es', 'live.es', 'outlook.pe', 'hotmail.pe']

export function isGmail(domain) { return domain === 'gmail.com' || domain === 'googlemail.com' }

function CopyUrl({ url }) {
  const [ok, setOk] = useState(false)
  return (
    <button type="button" className="guide-copy" title="Copiar enlace (para pegarlo en la ventana de incógnito)"
      onClick={() => { navigator.clipboard.writeText(url).catch(() => {}); setOk(true); setTimeout(() => setOk(false), 1600) }}>
      {ok ? <Check size={12} /> : <Copy size={12} />} {ok ? 'Copiado' : 'Copiar'}
    </button>
  )
}

export default function EmailSetupGuide({ domain, defaultOpen = false }) {
  const [open, setOpen] = useState(defaultOpen)
  const guide = BY_DOMAIN[domain]
  const isOutlook = OUTLOOK_DOMAINS.includes(domain)

  if (isOutlook) {
    return (
      <div className="notice tone-warn">
        <AlertTriangle size={16} className="tone-text" style={{ flexShrink: 0, marginTop: 1 }} />
        <div className="notice-body" style={{ color: 'var(--text-secondary)' }}>
          <p className="notice-title tone-text">Outlook / Hotmail puede no funcionar</p>
          Desde septiembre de 2024 Microsoft bloquea el acceso por IMAP con contraseña en las cuentas personales, así que es probable que no conecte.
          Para códigos de streaming te recomendamos usar una cuenta de <strong>Gmail</strong>.
        </div>
      </div>
    )
  }
  if (!guide) return null

  return (
    <div className={`guide${open ? ' open' : ''}`}>
      <button type="button" className="guide-head" onClick={() => setOpen(o => !o)}>
        <HelpCircle size={15} />
        <span style={{ flex: 1, textAlign: 'left' }}>¿Cómo obtengo la clave de aplicación de {guide.name}?</span>
        {open ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
      </button>
      {open && (
        <ol className="guide-steps anim-slide-down">
          {guide.steps.map((s, i) => (
            <li key={i}>
              <span className="guide-n">{i + 1}</span>
              <div style={{ minWidth: 0 }}>
                <p className="guide-t">{s.t}</p>
                <p className="guide-d">{s.d}</p>
                {s.url && (
                  <div className="guide-link">
                    <a href={s.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={12} /> <span className="ellipsis">{s.url.replace(/^https:\/\//, '')}</span></a>
                    <CopyUrl url={s.url} />
                  </div>
                )}
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
