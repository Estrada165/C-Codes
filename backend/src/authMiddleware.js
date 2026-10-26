const jwt = require('jsonwebtoken')
const { checkAccess } = require('./accountStatus')

async function authMiddleware(req, res, next) {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer '))
    return res.status(401).json({ message: 'Token requerido' })

  try {
    req.user = jwt.verify(header.split(' ')[1], process.env.JWT_SECRET)
  } catch {
    return res.status(401).json({ message: 'Token inválido o expirado' })
  }

  // v2 · Proveedor suspendido → él y sus distribuidores quedan fuera aunque tengan sesión abierta
  const denied = await checkAccess(req.user)
  if (denied) return res.status(denied.status).json({ message: denied.message, code: denied.code })

  next()
}

function adminOnly(req, res, next) {
  if (req.user?.role !== 'admin')
    return res.status(403).json({ message: 'Solo administradores' })
  next()
}

module.exports = { authMiddleware, adminOnly }