// StreamPanel v2 · Tipos de código por plataforma (una sola fuente de verdad)
// Antes estaba duplicado en Codes.jsx y dos veces en Assignments.jsx.

export const TYPE_LABELS = {
  any:     'Cualquier correo',
  login:   'Inicio de sesión',
  reset:   'Restablecer contraseña',
  travel:  'Modo viaje',
  home:    'Actualizar hogar',
  account: 'Código de 6 dígitos',
}

// Tipos sensibles (pueden usarse para tomar control de la cuenta)
export const SENSITIVE_TYPES = ['account']

const BY_PLATFORM = {
  'netflix':        ['login', 'reset', 'travel', 'home', 'account'],
  'disney+':        ['login', 'travel'],
  'hbo max':        ['login', 'reset'],
  'crunchyroll':    ['login', 'reset'],
  'amazon prime':   ['login', 'reset'],
  'chatgpt':        ['login'],
  'openai':         ['login'],
  'universal plus': ['login', 'reset'],
  'universal':      ['login', 'reset'],
  'spotify':        ['login', 'reset'],
  'paramount+':     ['login', 'reset'],
}
const DEFAULT_TYPES = ['login', 'reset']

// ['login', 'reset', …] para una plataforma (por nombre)
export function typeIdsFor(platformName) {
  return BY_PLATFORM[(platformName || '').toLowerCase().trim()] || DEFAULT_TYPES
}

// [{ id, label, sensitive }] para una plataforma
export function typesFor(platformName) {
  return typeIdsFor(platformName).map(id => ({ id, label: TYPE_LABELS[id], sensitive: SENSITIVE_TYPES.includes(id) }))
}
