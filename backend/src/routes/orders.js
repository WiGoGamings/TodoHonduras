import { Router } from 'express'
import { z } from 'zod'
import { all, run } from '../db.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { resolveLiveTracking } from '../services/trackingProvider.js'

const router = Router()

const singleOrderSchema = z.object({
  productId: z.string().min(1, 'Producto invalido'),
  quantity: z.number().int().min(1, 'Cantidad invalida').max(99),
  unitPrice: z.number().min(0),
})

const orderItemsSchema = z.object({
  items: z.array(singleOrderSchema).min(1, 'El carrito esta vacio'),
})

const billingSchema = z.object({
  fullName: z.string().trim().min(3, 'Nombre de facturacion invalido'),
  email: z.string().trim().toLowerCase().email('Correo de facturacion invalido'),
})

const paymentSchema = z.discriminatedUnion('method', [
  z.object({
    method: z.literal('card'),
    holderName: z.string().trim().min(3, 'Titular invalido'),
    cardNumber: z.string().regex(/^\d{16}$/, 'Numero de tarjeta invalido'),
    cardExpiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, 'Fecha invalida (MM/AA)'),
    cardCvv: z.string().regex(/^\d{3,4}$/, 'CVV invalido'),
  }),
  z.object({
    method: z.literal('transfer'),
    holderName: z.string().trim().min(3, 'Titular invalido'),
    transferReference: z.string().trim().min(6, 'Referencia de transferencia invalida'),
  }),
  z.object({
    method: z.literal('wallet'),
    holderName: z.string().trim().min(3, 'Titular invalido'),
    walletProvider: z.string().trim().min(2, 'Proveedor de wallet invalido'),
    walletAccount: z.string().trim().min(4, 'Cuenta wallet invalida'),
  }),
])

const payOrderSchema = z.object({
  items: z.array(singleOrderSchema).min(1, 'El carrito esta vacio'),
  billing: billingSchema,
  payment: paymentSchema,
})

const updateTrackingSchema = z.object({
  shippingCompany: z.string().trim().min(2, 'Empresa de envio invalida').max(60),
  trackingCode: z.string().trim().min(6, 'Tracking invalido').max(60),
  estimatedDeliveryAt: z.string().datetime().optional(),
})

const shippingCompanies = ['ServiExpress', 'CargoLatam', 'Bluex Logistics', 'QuickShip']

const luhnCheck = (digits) => {
  let sum = 0
  let shouldDouble = false

  for (let i = digits.length - 1; i >= 0; i -= 1) {
    let value = Number(digits[i])

    if (shouldDouble) {
      value *= 2

      if (value > 9) {
        value -= 9
      }
    }

    sum += value
    shouldDouble = !shouldDouble
  }

  return sum % 10 === 0
}

const verifyCardExpiry = (cardExpiry) => {
  const [monthPart, yearPart] = cardExpiry.split('/')
  const month = Number(monthPart)
  const year = Number(`20${yearPart}`)
  const now = new Date()
  const currentMonth = now.getMonth() + 1
  const currentYear = now.getFullYear()

  if (Number.isNaN(month) || Number.isNaN(year)) {
    return false
  }

  if (year < currentYear) {
    return false
  }

  if (year === currentYear && month < currentMonth) {
    return false
  }

  return true
}

const verifyPayment = (payment) => {
  if (payment.method === 'card') {
    if (!luhnCheck(payment.cardNumber)) {
      throw new Error('La tarjeta no supera la verificacion bancaria (Luhn).')
    }

    if (!verifyCardExpiry(payment.cardExpiry)) {
      throw new Error('La tarjeta esta vencida o tiene fecha invalida.')
    }
  }

  if (payment.method === 'transfer' && payment.transferReference.length < 8) {
    throw new Error('La referencia de transferencia debe tener al menos 8 caracteres.')
  }

  if (payment.method === 'wallet' && payment.walletAccount.length < 6) {
    throw new Error('La cuenta wallet debe tener al menos 6 caracteres.')
  }
}

const computeTracking = (order) => {
  if (order.status !== 'paid') {
    const pendingAt = order.created_at || new Date().toISOString()

    return {
      currentStatus: 'pending-payment',
      currentLabel: 'Pago pendiente',
      currentLocation: 'Esperando verificacion de pago',
      progress: 0,
      events: [
        {
          key: 'pending-payment',
          label: 'Pago pendiente',
          location: 'Checkout',
          completed: true,
          occurred_at: pendingAt,
        },
      ],
    }
  }

  const referenceDate = new Date(order.payment_verified_at || order.created_at)
  const elapsedMinutes = Math.floor((Date.now() - referenceDate.getTime()) / 60000)
  const minuteSteps = [0, 1, 3, 6, 10]

  let step = 0

  if (elapsedMinutes >= 1) step = 1
  if (elapsedMinutes >= 3) step = 2
  if (elapsedMinutes >= 6) step = 3
  if (elapsedMinutes >= 10) step = 4

  const timeline = [
    { key: 'preparing', label: 'Paquete en preparacion', location: 'Centro logistico principal' },
    { key: 'picked-up', label: 'Recolectado por transportadora', location: 'Bodega de despacho' },
    { key: 'in-transit', label: 'En camino', location: 'Ruta nacional' },
    { key: 'out-for-delivery', label: 'En reparto', location: 'Centro local de entregas' },
    { key: 'delivered', label: 'Entregado', location: 'Direccion de entrega' },
  ]

  const current = timeline[Math.min(step, timeline.length - 1)]

  return {
    currentStatus: current.key,
    currentLabel: current.label,
    currentLocation: current.location,
    progress: Math.round(((Math.min(step, timeline.length - 1) + 1) / timeline.length) * 100),
    events: timeline.map((event, index) => ({
      ...event,
      completed: index <= step,
      occurred_at:
        index <= step
          ? new Date(referenceDate.getTime() + minuteSteps[index] * 60000).toISOString()
          : '',
      planned_for: new Date(referenceDate.getTime() + minuteSteps[index] * 60000).toISOString(),
    })),
  }
}

const createOrders = async ({ userId, items, status, paymentMethod = '', paymentReference = '', deliveryAddress = '' }) => {
  const createdAt = new Date().toISOString()
  const paymentVerifiedAt = status === 'paid' ? createdAt : ''
  const trackingCode = `TRK-${Math.random().toString(36).slice(2, 8).toUpperCase()}-${Date.now().toString().slice(-4)}`
  const orderGroupId = `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`
  const shippingCompany = shippingCompanies[Math.floor(Math.random() * shippingCompanies.length)]
  const estimatedDeliveryAt = new Date(Date.now() + 5 * 24 * 60 * 60 * 1000).toISOString()
  let totalAmount = 0
  let totalUnits = 0

  for (const item of items) {
    totalUnits += item.quantity
  }

  const packageWeightKg = Number((0.35 * totalUnits + 0.4).toFixed(2))
  const packageDimensions = totalUnits > 3 ? '45x35x25 cm' : '32x24x18 cm'
  const trackingStatus = status === 'paid' ? 'preparing' : 'pending-payment'

  for (const item of items) {
    const totalPrice = item.unitPrice * item.quantity
    totalAmount += totalPrice

    await run(
      `
      INSERT INTO orders (
        user_id,
        order_group_id,
        product_id,
        quantity,
        unit_price,
        total_price,
        status,
        payment_method,
        payment_reference,
        payment_verified_at,
        shipping_company,
        tracking_code,
        tracking_status,
        estimated_delivery_at,
        package_weight_kg,
        package_dimensions,
        delivery_address,
        last_tracking_update,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        userId,
        orderGroupId,
        item.productId,
        item.quantity,
        item.unitPrice,
        totalPrice,
        status,
        paymentMethod,
        paymentReference,
        paymentVerifiedAt,
        shippingCompany,
        trackingCode,
        trackingStatus,
        estimatedDeliveryAt,
        packageWeightKg,
        packageDimensions,
        deliveryAddress,
        createdAt,
        createdAt,
      ],
    )
  }

  return {
    orderGroupId,
    status,
    totalAmount,
    itemsCount: items.length,
    trackingCode,
    shippingCompany,
    estimatedDeliveryAt,
    createdAt,
  }
}

router.post('/buy-now', requireAuth, async (req, res) => {
  const parsed = singleOrderSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  try {
    const summary = await createOrders({
      userId: req.user.sub,
      items: [parsed.data],
      status: 'paid',
      paymentMethod: 'buy-now',
      paymentReference: `BUY-${Date.now().toString().slice(-8)}`,
    })

    return res.status(201).json({
      message: 'Compra inmediata procesada',
      order: summary,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo procesar la compra' })
  }
})

router.post('/checkout', requireAuth, async (req, res) => {
  const parsed = orderItemsSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  try {
    const summary = await createOrders({
      userId: req.user.sub,
      items: parsed.data.items,
      status: 'checkout',
      paymentMethod: 'checkout',
    })

    return res.status(201).json({
      message: 'Checkout generado correctamente',
      order: summary,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo iniciar el checkout' })
  }
})

router.post('/pay', requireAuth, async (req, res) => {
  const parsed = payOrderSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  try {
    verifyPayment(parsed.data.payment)

    const paymentReference = `PAY-${Date.now().toString().slice(-8)}-${Math.random().toString(36).slice(2, 5).toUpperCase()}`

    const summary = await createOrders({
      userId: req.user.sub,
      items: parsed.data.items,
      status: 'paid',
      paymentMethod: parsed.data.payment.method,
      paymentReference,
      deliveryAddress: parsed.data.billing.fullName,
    })

    return res.status(201).json({
      message: 'Pago procesado exitosamente',
      order: summary,
    })
  } catch (error) {
    if (error instanceof Error && error.message) {
      return res.status(400).json({ message: error.message })
    }

    return res.status(500).json({ message: 'No se pudo procesar el pago' })
  }
})

router.patch('/:orderGroupId/tracking', requireAuth, requireAdmin, async (req, res) => {
  const parsed = updateTrackingSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({
      message: parsed.error.issues[0]?.message || 'Datos invalidos',
    })
  }

  const orderGroupId = String(req.params.orderGroupId || '').trim()

  if (!orderGroupId) {
    return res.status(400).json({ message: 'Orden invalida' })
  }

  try {
    const currentRows = await all('SELECT id FROM orders WHERE order_group_id = ?', [orderGroupId])

    if (!Array.isArray(currentRows) || currentRows.length === 0) {
      return res.status(404).json({ message: 'No se encontro la orden' })
    }

    const nowIso = new Date().toISOString()
    const safeEta = parsed.data.estimatedDeliveryAt || ''

    await run(
      `
      UPDATE orders
      SET
        shipping_company = ?,
        tracking_code = ?,
        estimated_delivery_at = CASE
          WHEN ? = '' THEN estimated_delivery_at
          ELSE ?
        END,
        last_tracking_update = ?
      WHERE order_group_id = ?
      `,
      [parsed.data.shippingCompany, parsed.data.trackingCode, safeEta, safeEta, nowIso, orderGroupId],
    )

    return res.json({
      message: 'Tracking actualizado',
      orderGroupId,
      shippingCompany: parsed.data.shippingCompany,
      trackingCode: parsed.data.trackingCode,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo actualizar el tracking' })
  }
})

router.get('/admin/recent', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const orders = await all(
      `
      SELECT
        o.order_group_id,
        MAX(o.created_at) AS created_at,
        SUM(o.total_price) AS total_amount,
        SUM(o.quantity) AS total_units,
        COUNT(o.id) AS items_count,
        MAX(o.status) AS status,
        MAX(o.shipping_company) AS shipping_company,
        MAX(o.tracking_code) AS tracking_code,
        MAX(o.tracking_status) AS tracking_status,
        MAX(u.email) AS customer_email
      FROM orders o
      JOIN users u ON u.id = o.user_id
      WHERE o.order_group_id != ''
      GROUP BY o.order_group_id
      ORDER BY datetime(MAX(o.created_at)) DESC
      LIMIT 30
      `,
    )

    return res.json({
      orders,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el listado admin de ordenes' })
  }
})

router.get('/my', requireAuth, async (req, res) => {
  try {
    const orders = await all(
      `
      SELECT
        id,
        order_group_id,
        product_id,
        quantity,
        unit_price,
        total_price,
        status,
        payment_method,
        payment_reference,
        payment_verified_at,
        shipping_company,
        tracking_code,
        tracking_status,
        estimated_delivery_at,
        package_weight_kg,
        package_dimensions,
        delivery_address,
        last_tracking_update,
        created_at
      FROM orders
      WHERE user_id = ?
      ORDER BY datetime(created_at) DESC, id DESC
      `,
      [req.user.sub],
    )

    const trackingCache = new Map()

    const mappedOrders = await Promise.all(
      orders.map(async (order) => {
        const cacheKey = `${order.shipping_company || ''}::${order.tracking_code || ''}`
        let liveTracking = null

        if (order.status === 'paid' && order.tracking_code) {
          if (trackingCache.has(cacheKey)) {
            liveTracking = trackingCache.get(cacheKey)
          } else {
            try {
              liveTracking = await resolveLiveTracking({
                shippingCompany: order.shipping_company,
                trackingCode: order.tracking_code,
              })
            } catch {
              liveTracking = null
            }

            trackingCache.set(cacheKey, liveTracking)
          }
        }

        const tracking = liveTracking || computeTracking(order)

        return {
          ...order,
          tracking_status: tracking.currentStatus,
          tracking_label: tracking.currentLabel,
          current_location: tracking.currentLocation,
          tracking_progress: tracking.progress,
          tracking_events: tracking.events,
          tracking_source: liveTracking?.source || 'mock',
          shipping_company: liveTracking?.carrierName || order.shipping_company,
          tracking_code: liveTracking?.trackingCode || order.tracking_code,
          estimated_delivery_at: liveTracking?.estimatedDeliveryAt || order.estimated_delivery_at,
        }
      }),
    )

    return res.json({
      orders: mappedOrders,
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el historial de ordenes' })
  }
})

export default router
