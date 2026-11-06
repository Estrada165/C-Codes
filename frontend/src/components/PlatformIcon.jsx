// StreamPanel v2 · Logo de plataforma sobre una "tecla" con su color oficial.
//
// De dónde sale cada logo (en este orden):
//   1. Tu propia imagen en src/assets/platforms/<clave>.(svg|png|webp)
//      → p. ej. disney.png, vix.svg, star.png, pluto.png (ícono cuadrado de la app)
//   2. simple-icons (versión actual)
//   3. simple-icons-legacy (versión 14, que aún trae Prime Video, OpenAI y Canva)
//   4. Monograma con el color de la marca
//
// Requiere:
//   cd frontend
//   npm i simple-icons
//   npm i simple-icons-legacy@npm:simple-icons@14.15.0
import {
  siNetflix, siHbomax, siMax, siCrunchyroll, siParamountplus, siSpotify,
  siYoutube, siYoutubemusic, siAppletv, siApplemusic, siDeezer, siTidal, siMubi, siMovistar, siTwitch,
} from 'simple-icons'
import { siPrimevideo, siOpenai, siCanva } from 'simple-icons-legacy'
import { isLight, HEX_RE } from '../lib/brand'

// Imágenes propias: cualquier archivo en src/assets/platforms/ se usa por su nombre (sin extensión)
const CUSTOM = (() => {
  try {
    const files = import.meta.glob('../assets/platforms/*.{svg,png,webp,jpg}', { eager: true, query: '?url', import: 'default' })
    return Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop().replace(/\.\w+$/, '').toLowerCase(), url]))
  } catch { return {} }
})()

// Orden importa: lo más específico primero. `key` = nombre del archivo propio que lo reemplaza.
const RULES = [
  { test: /netflix/,                  key: 'netflix',     icon: siNetflix,       color: '#e50914' },
  { test: /hbo/,                      key: 'hbo',         icon: siHbomax,        color: '#5822b4' },
  { test: /(^|\W)max(\W|$)/,          key: 'max',         icon: siMax,           color: '#002be7' },
  { test: /crunchy/,                  key: 'crunchyroll', icon: siCrunchyroll,   color: '#ff5e00' },
  { test: /paramount/,                key: 'paramount',   icon: siParamountplus, color: '#0064ff' },
  { test: /spotify/,                  key: 'spotify',     icon: siSpotify,       color: '#1ed760' },
  { test: /youtube\s*music/,          key: 'youtubemusic',icon: siYoutubemusic,  color: '#ff0000' },
  { test: /youtube/,                  key: 'youtube',     icon: siYoutube,       color: '#ff0000' },
  { test: /apple\s*music|itunes/,      key: 'applemusic',  icon: siApplemusic,    color: '#fa243c' },
  { test: /apple/,                    key: 'appletv',     icon: siAppletv,       color: '#1c1c1e' },
  { test: /deezer/,                   key: 'deezer',      icon: siDeezer,        color: '#a238ff' },
  { test: /tidal/,                    key: 'tidal',       icon: siTidal,         color: '#111111' },
  { test: /mubi/,                     key: 'mubi',        icon: siMubi,          color: '#111111' },
  { test: /movistar/,                 key: 'movistar',    icon: siMovistar,      color: '#019df4' },
  { test: /twitch/,                   key: 'twitch',      icon: siTwitch,        color: '#9146ff' },
  { test: /prime|amazon/,             key: 'primevideo',  icon: siPrimevideo,    color: '#00a8e1' },
  { test: /chat\s*gpt|openai/,        key: 'chatgpt',     icon: siOpenai,        color: '#10a37f' },
  { test: /canva/,                    key: 'canva',       icon: siCanva,         color: '#7d2ae8' },
  // Sin logo en ninguna versión de simple-icons → imagen propia o monograma
  { test: /disney/,                   key: 'disney',      letter: 'D+',  color: '#113ccf' },
  { test: /star\s*\+|star\s*plus/,    key: 'star',        letter: 'S+',  color: '#c724b1' },
  { test: /vix/,                      key: 'vix',         letter: 'ViX', color: '#ff5a00' },
  { test: /pluto/,                    key: 'pluto',       letter: 'TV',  color: '#2b2b2b' },
  { test: /universal/,                key: 'universal',   letter: 'U+',  color: '#1d3f8f' },
  { test: /directv|dgo/,              key: 'directv',     letter: 'DTV', color: '#00a6ff' },
  { test: /iptv/,                     key: 'iptv',        letter: 'TV',  color: '#0f766e' },
]

function resolve(name) {
  const n = (name || '').toLowerCase().trim()
  return RULES.find(r => r.test.test(n)) || null
}

/**
 * <PlatformIcon name="Netflix" size={32} />
 * <PlatformIcon name={p.name} color={p.color} />   // color de la BD como respaldo
 */
export default function PlatformIcon({ name, color, size = 32, radius, title, style }) {
  const rule   = resolve(name)
  const r      = radius ?? Math.round(size * 0.28)
  const custom = rule?.key && CUSTOM[rule.key]

  // 1. Imagen propia: ocupa toda la tecla (como el ícono de la app)
  if (custom) {
    return (
      <span className="platform-tile" title={title ?? name}
        style={{ width: size, height: size, borderRadius: r, overflow: 'hidden', background: rule.color, ...style }}>
        <img src={custom} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
      </span>
    )
  }

  const bg     = rule?.color || (HEX_RE.test(color || '') ? color : '#3f3f46')
  const ink    = isLight(bg) ? '#111' : '#fff'
  const glyph  = Math.round(size * 0.56)
  const letter = rule?.letter || (name || '?').trim().slice(0, 1).toUpperCase()

  return (
    <span className="platform-tile" title={title ?? name}
      style={{ width: size, height: size, borderRadius: r, background: bg, color: ink, ...style }}>
      {rule?.icon ? (
        <svg viewBox="0 0 24 24" width={glyph} height={glyph} aria-hidden="true" fill="currentColor">
          <path d={rule.icon.path} />
        </svg>
      ) : (
        <span className="mono-letter" style={{ fontSize: Math.round(size * (letter.length > 2 ? 0.3 : letter.length > 1 ? 0.36 : 0.46)) }}>
          {letter}
        </span>
      )}
    </span>
  )
}