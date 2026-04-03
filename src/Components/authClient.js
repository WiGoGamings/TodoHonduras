import { z } from 'zod'

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email('Correo no valido'),
  password: z
    .string()
    .min(8, 'La contrasena debe tener al menos 8 caracteres')
    .regex(/[A-Z]/, 'Incluye una letra mayuscula')
    .regex(/[a-z]/, 'Incluye una letra minuscula')
    .regex(/[0-9]/, 'Incluye al menos un numero'),
})

export const registerSchema = loginSchema
  .extend({
    confirmPassword: z.string().min(1, 'Debes confirmar la contrasena'),
  })
  .superRefine((data, ctx) => {
    if (data.password !== data.confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['confirmPassword'],
        message: 'Las contrasenas no coinciden',
      })
    }
  })

export const sendAuthRequest = async ({ email, password, action }) => {
  const endpoint = action === 'register' ? '/api/auth/register' : '/api/auth/login'

  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      email,
      password,
    }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new Error(data.message || 'No se pudo enviar tu solicitud')
  }

  return response.json()
}

export const getCurrentUser = async () => {
  const response = await fetch('/api/auth/me', {
    method: 'GET',
    credentials: 'include',
  })

  if (!response.ok) {
    return null
  }

  const data = await response.json()
  const user = data.user || null

  if (!user) {
    return null
  }

  const isAdminByFlag =
    user.isAdmin === true ||
    user.is_admin === true ||
    Number(user.is_admin) === 1 ||
    Number(user.isAdmin) === 1

  const isAdminByEmail = String(user.email || '').toLowerCase() === 'admin@ventas-edniel.com'

  return {
    ...user,
    isAdmin: isAdminByFlag || isAdminByEmail,
  }
}

export const logoutRequest = async () => {
  const response = await fetch('/api/auth/logout', {
    method: 'POST',
    credentials: 'include',
  })

  if (!response.ok) {
    throw new Error('No se pudo cerrar sesion')
  }
}
