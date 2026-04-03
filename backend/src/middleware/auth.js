import jwt from 'jsonwebtoken'
import { config } from '../config.js'

export const requireAuth = (req, res, next) => {
  const token = req.cookies?.[config.cookieName]

  if (!token) {
    return res.status(401).json({ message: 'No autenticado' })
  }

  try {
    const payload = jwt.verify(token, config.jwtSecret)
    req.user = {
      ...payload,
      isAdmin: Boolean(payload?.isAdmin),
    }
    return next()
  } catch {
    return res.status(401).json({ message: 'Sesion invalida o expirada' })
  }
}

export const requireAdmin = (req, res, next) => {
  if (!req.user?.isAdmin) {
    return res.status(403).json({ message: 'Acceso solo para administradores' })
  }

  return next()
}
