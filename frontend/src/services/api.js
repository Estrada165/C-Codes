// ============================================================
// API SERVICE — StreamPanel
// All backend calls go through here.
// When backend is ready, just change BASE_URL and uncomment
// the real fetch calls replacing the demo implementations.
// ============================================================

const BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3001/api'

async function request(method, path, body = null) {
  const token = localStorage.getItem('sp_token')
  const res = await fetch(`${BASE_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = await res.json()
  if (!res.ok) throw new Error(data.message || 'Error del servidor')
  return data
}

// ── AUTH ──────────────────────────────────────────────────
export const authAPI = {
  login:    (email, password) => request('POST', '/auth/login', { email, password }),
  register: (name, email, password) => request('POST', '/auth/register', { name, email, password }),
  me:       () => request('GET', '/auth/me'),
}

// ── USERS (admin) ─────────────────────────────────────────
export const usersAPI = {
  getAll:      ()           => request('GET',   '/users'),
  approve:     (id)         => request('PATCH', `/users/${id}/approve`),
  toggle:      (id)         => request('PATCH', `/users/${id}/toggle`),
  delete:      (id)         => request('DELETE',`/users/${id}`),
  setLimit:    (id, limit)  => request('PATCH', `/users/${id}/limit`, { limit }),
  resetPass:   (id, pass)   => request('PATCH', `/users/${id}/password`, { password: pass }),
}

// ── EMAILS ───────────────────────────────────────────────
export const emailsAPI = {
  getAll:   ()     => request('GET',    '/emails'),
  create:   (data) => request('POST',   '/emails', data),
  delete:   (id)   => request('DELETE', `/emails/${id}`),
  test:     (id)   => request('POST',   `/emails/${id}/test`),
}

// ── CODES ────────────────────────────────────────────────
export const codesAPI = {
  // Returns { code, type, html, subject, from, receivedAt }
  fetch:      (emailId, platformId) => request('POST', '/codes/fetch', { emailId, platformId }),
  getHistory: ()                    => request('GET',  '/codes/history'),
}

// ── PLATFORMS ────────────────────────────────────────────
export const platformsAPI = {
  getAll:  () => request('GET',    '/platforms'),
  create:  (data) => request('POST',   '/platforms', data),
  delete:  (id)   => request('DELETE', `/platforms/${id}`),
}

// ── VINCULACIONES ────────────────────────────────────────
export const vinculationsAPI = {
  create: (emailId, platformId, expiresAt) =>
    request('POST', '/vinculations', { emailId, platformId, expiresAt }),
  delete: (id) => request('DELETE', `/vinculations/${id}`),
}