import bcrypt from 'bcrypt'
import { Router } from 'express'
import jwt from 'jsonwebtoken'
import { z } from 'zod'
import { config } from '../config.js'
import { get, run } from '../db.js'
import { decryptField } from '../security/fieldCrypto.js'
import { logUserActivity } from '../services/auditLog.js'

const router = Router()

const authSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo no valido'),
  password: z
    .string()
    .min(8, 'La contrasena debe tener al menos 8 caracteres')
    .regex(/[A-Z]/, 'Incluye una letra mayuscula')
    .regex(/[a-z]/, 'Incluye una letra minuscula')
    .regex(/[0-9]/, 'Incluye al menos un numero'),
})

const createSessionToken = (user) =>
  jwt.sign({ sub: user.id, email: user.email, isAdmin: Boolean(user.is_admin) }, config.jwtSecret, {
    expiresIn: config.jwtExpiresIn,
  })

const setSessionCookie = (res, token) => {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    maxAge: config.cookieMaxAgeMs,
    path: '/',
  })
}

router.post('/register', async (req, res) => {
  const parsed = authSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  const { email, password } = parsed.data

  try {
    const existingUser = await get('SELECT id FROM users WHERE email = ?', [email])

    if (existingUser) {
      return res.status(409).json({ message: 'Este correo ya esta registrado' })
    }

    const passwordHash = await bcrypt.hash(password, 12)

    const insertResult = await run(
      'INSERT INTO users (email, password_hash, is_admin, created_at) VALUES (?, ?, ?, ?)',
      [email, passwordHash, 0, new Date().toISOString()],
    )

    const user = { id: insertResult.id, email, is_admin: 0 }
    const token = createSessionToken(user)

    setSessionCookie(res, token)

    await logUserActivity({
      req,
      userId: user.id,
      eventType: 'register',
      email,
    })

    return res.status(201).json({
      message: 'Registro exitoso',
      user: { id: user.id, email: user.email, is_admin: 0 },
    })
  } catch {
    return res.status(500).json({ message: 'Error interno del servidor' })
  }
})

router.post('/login', async (req, res) => {
  const parsed = authSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  const { email, password } = parsed.data

  try {
    const user = await get(
      'SELECT id, email, password_hash, is_admin FROM users WHERE email = ?',
      [email],
    )

    if (!user) {
      return res.status(401).json({ message: 'Credenciales incorrectas' })
    }

    const isValid = await bcrypt.compare(password, user.password_hash)

    if (!isValid) {
      return res.status(401).json({ message: 'Credenciales incorrectas' })
    }

    const token = createSessionToken(user)
    setSessionCookie(res, token)

    await logUserActivity({
      req,
      userId: user.id,
      eventType: 'login-success',
      email: user.email,
    })

    return res.json({
      message: 'Inicio de sesion exitoso',
      user: { id: user.id, email: user.email, is_admin: user.is_admin },
    })
  } catch {
    return res.status(500).json({ message: 'Error interno del servidor' })
  }
})

router.get('/me', async (req, res) => {
  const token = req.cookies?.[config.cookieName]

  if (!token) {
    return res.json({ user: null })
  }

  let sessionUser

  try {
    sessionUser = jwt.verify(token, config.jwtSecret)
  } catch {
    res.clearCookie(config.cookieName, {
      httpOnly: true,
      secure: config.isProduction,
      sameSite: 'lax',
      path: '/',
    })

    return res.json({ user: null })
  }

  try {
    const user = await get(
      'SELECT id, email, is_admin, full_name, phone, profile_image, created_at, updated_at FROM users WHERE id = ?',
      [sessionUser.sub],
    )

    if (!user) {
      return res.json({ user: null })
    }

    return res.json({
      user: {
        ...user,
        full_name: decryptField(user.full_name),
        phone: decryptField(user.phone),
        profile_image: decryptField(user.profile_image),
        is_admin: Number(user.is_admin) || 0,
      },
    })
  } catch {
    return res.status(500).json({ message: 'Error interno del servidor' })
  }
})

router.post('/logout', (req, res) => {
  res.clearCookie(config.cookieName, {
    httpOnly: true,
    secure: config.isProduction,
    sameSite: 'lax',
    path: '/',
  })

  return res.json({ message: 'Sesion cerrada' })
})

export default router
