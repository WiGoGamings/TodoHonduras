import { Router } from 'express'
import { z } from 'zod'
import { all, get, run } from '../db.js'
import { requireAuth } from '../middleware/auth.js'
import { decryptField, encryptField } from '../security/fieldCrypto.js'
import { logUserActivity } from '../services/auditLog.js'

const router = Router()

const isValidImageReference = (value) => {
  const normalized = String(value || '').trim()

  if (!normalized) {
    return true
  }

  if (normalized.startsWith('/uploads/')) {
    return true
  }

  try {
    const parsed = new URL(normalized)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const profileSchema = z.object({
  fullName: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres')
    .max(80, 'El nombre no puede superar 80 caracteres'),
  email: z.string().trim().toLowerCase().email('Correo no valido'),
  phone: z
    .string()
    .trim()
    .min(7, 'El numero debe tener al menos 7 digitos')
    .max(20, 'El numero no puede superar 20 caracteres'),
  address: z
    .string()
    .trim()
    .max(180, 'La direccion no puede superar 180 caracteres')
    .optional()
    .default(''),
  profileImage: z
    .string()
    .trim()
    .max(300, 'La URL de imagen es demasiado larga')
    .optional()
    .default('')
    .refine(isValidImageReference, 'La imagen de perfil debe ser URL valida o /uploads/...'),
})

const paymentMethodSchema = z
  .object({
    methodType: z.enum(['card', 'wallet', 'transfer']),
    label: z
      .string()
      .trim()
      .min(2, 'El alias debe tener al menos 2 caracteres')
      .max(60, 'El alias no puede superar 60 caracteres'),
    holderName: z
      .string()
      .trim()
      .min(2, 'El titular debe tener al menos 2 caracteres')
      .max(80, 'El titular no puede superar 80 caracteres'),
    cardBrand: z.string().trim().max(40).optional().default(''),
    cardLast4: z.string().trim().optional().default(''),
    walletProvider: z.string().trim().max(40).optional().default(''),
    walletAccount: z.string().trim().max(120).optional().default(''),
    isDefault: z.boolean().optional().default(false),
  })
  .superRefine((data, ctx) => {
    if (data.methodType === 'card' && !/^\d{4}$/.test(data.cardLast4)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cardLast4'],
        message: 'Para tarjeta, ingresa los ultimos 4 digitos',
      })
    }

    if (data.methodType !== 'card' && data.cardLast4) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['cardLast4'],
        message: 'Card last4 solo aplica para tarjetas',
      })
    }

    if (
      (data.methodType === 'wallet' || data.methodType === 'transfer') &&
      data.walletAccount.length < 4
    ) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['walletAccount'],
        message: 'Ingresa un identificador de cuenta valido',
      })
    }

    if (data.methodType === 'wallet' && data.walletProvider.length < 2) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['walletProvider'],
        message: 'Ingresa el proveedor de wallet',
      })
    }
  })

const parseMethod = (row) => ({
  id: row.id,
  methodType: row.method_type,
  label: decryptField(row.label),
  holderName: decryptField(row.holder_name),
  cardBrand: row.card_brand,
  cardLast4: row.card_last4,
  walletProvider: decryptField(row.wallet_provider),
  walletAccount: decryptField(row.wallet_account),
  isDefault: Number(row.is_default) === 1,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

const getProfilePayload = async (userId) => {
  const user = await get(
    `
    SELECT id, email, full_name, phone, address, profile_image, is_admin, created_at, updated_at
    FROM users
    WHERE id = ?
    `,
    [userId],
  )

  const paymentMethods = await all(
    `
    SELECT id, method_type, label, holder_name, card_brand, card_last4, wallet_provider, wallet_account, is_default, created_at, updated_at
    FROM user_payment_methods
    WHERE user_id = ?
    ORDER BY is_default DESC, datetime(updated_at) DESC, id DESC
    `,
    [userId],
  )

  return {
    profile: {
      id: user.id,
      email: user.email,
      fullName: decryptField(user.full_name),
      phone: decryptField(user.phone),
      address: decryptField(user.address),
      profileImage: decryptField(user.profile_image),
      isAdmin: Number(user.is_admin) === 1,
      createdAt: user.created_at,
      updatedAt: user.updated_at,
    },
    paymentMethods: paymentMethods.map(parseMethod),
  }
}

router.get('/me', requireAuth, async (req, res) => {
  try {
    const payload = await getProfilePayload(req.user.sub)

    if (!payload.profile?.id) {
      return res.status(404).json({ message: 'Usuario no encontrado' })
    }

    return res.json(payload)
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el perfil' })
  }
})

router.put('/me', requireAuth, async (req, res) => {
  const parsed = profileSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Datos invalidos' })
  }

  try {
    const emailInUse = await get('SELECT id FROM users WHERE email = ? AND id != ?', [
      parsed.data.email,
      req.user.sub,
    ])

    if (emailInUse) {
      return res.status(409).json({ message: 'Este correo ya esta en uso' })
    }

    await run(
      `
      UPDATE users
      SET email = ?, full_name = ?, phone = ?, address = ?, profile_image = ?, updated_at = ?
      WHERE id = ?
      `,
      [
        parsed.data.email,
        encryptField(parsed.data.fullName),
        encryptField(parsed.data.phone),
        encryptField(parsed.data.address),
        encryptField(parsed.data.profileImage),
        new Date().toISOString(),
        req.user.sub,
      ],
    )

    const payload = await getProfilePayload(req.user.sub)

    await logUserActivity({
      req,
      userId: req.user.sub,
      eventType: 'profile-updated',
      email: parsed.data.email,
      phone: parsed.data.phone,
    })

    return res.json({
      message: 'Perfil actualizado correctamente',
      ...payload,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo actualizar el perfil' })
  }
})

router.post('/payment-methods', requireAuth, async (req, res) => {
  const parsed = paymentMethodSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Datos invalidos' })
  }

  const method = parsed.data
  const now = new Date().toISOString()

  try {
    if (method.isDefault) {
      await run('UPDATE user_payment_methods SET is_default = 0 WHERE user_id = ?', [req.user.sub])
    }

    const result = await run(
      `
      INSERT INTO user_payment_methods (
        user_id,
        method_type,
        label,
        holder_name,
        card_brand,
        card_last4,
        wallet_provider,
        wallet_account,
        is_default,
        created_at,
        updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        req.user.sub,
        method.methodType,
        encryptField(method.label),
        encryptField(method.holderName),
        method.cardBrand,
        method.cardLast4,
        encryptField(method.walletProvider),
        encryptField(method.walletAccount),
        method.isDefault ? 1 : 0,
        now,
        now,
      ],
    )

    const created = await get(
      `
      SELECT id, method_type, label, holder_name, card_brand, card_last4, wallet_provider, wallet_account, is_default, created_at, updated_at
      FROM user_payment_methods
      WHERE id = ?
      `,
      [result.id],
    )

    return res.status(201).json({
      message: 'Metodo de pago agregado',
      paymentMethod: parseMethod(created),
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo guardar el metodo de pago' })
  }
})

router.put('/payment-methods/:id', requireAuth, async (req, res) => {
  const parsed = paymentMethodSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Datos invalidos' })
  }

  const methodId = Number(req.params.id)

  if (!Number.isInteger(methodId) || methodId <= 0) {
    return res.status(400).json({ message: 'Metodo de pago invalido' })
  }

  try {
    const exists = await get(
      'SELECT id FROM user_payment_methods WHERE id = ? AND user_id = ?',
      [methodId, req.user.sub],
    )

    if (!exists) {
      return res.status(404).json({ message: 'Metodo de pago no encontrado' })
    }

    if (parsed.data.isDefault) {
      await run('UPDATE user_payment_methods SET is_default = 0 WHERE user_id = ?', [req.user.sub])
    }

    await run(
      `
      UPDATE user_payment_methods
      SET method_type = ?, label = ?, holder_name = ?, card_brand = ?, card_last4 = ?, wallet_provider = ?, wallet_account = ?, is_default = ?, updated_at = ?
      WHERE id = ? AND user_id = ?
      `,
      [
        parsed.data.methodType,
        encryptField(parsed.data.label),
        encryptField(parsed.data.holderName),
        parsed.data.cardBrand,
        parsed.data.cardLast4,
        encryptField(parsed.data.walletProvider),
        encryptField(parsed.data.walletAccount),
        parsed.data.isDefault ? 1 : 0,
        new Date().toISOString(),
        methodId,
        req.user.sub,
      ],
    )

    const updated = await get(
      `
      SELECT id, method_type, label, holder_name, card_brand, card_last4, wallet_provider, wallet_account, is_default, created_at, updated_at
      FROM user_payment_methods
      WHERE id = ?
      `,
      [methodId],
    )

    return res.json({
      message: 'Metodo de pago actualizado',
      paymentMethod: parseMethod(updated),
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo actualizar el metodo de pago' })
  }
})

router.delete('/payment-methods/:id', requireAuth, async (req, res) => {
  const methodId = Number(req.params.id)

  if (!Number.isInteger(methodId) || methodId <= 0) {
    return res.status(400).json({ message: 'Metodo de pago invalido' })
  }

  try {
    const result = await run(
      'DELETE FROM user_payment_methods WHERE id = ? AND user_id = ?',
      [methodId, req.user.sub],
    )

    if (!result.changes) {
      return res.status(404).json({ message: 'Metodo de pago no encontrado' })
    }

    return res.json({ message: 'Metodo de pago eliminado' })
  } catch {
    return res.status(500).json({ message: 'No se pudo eliminar el metodo de pago' })
  }
})

export default router
