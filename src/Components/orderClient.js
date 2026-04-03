class OrderRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'OrderRequestError'
    this.status = status
  }
}

const sendOrderRequest = async (endpoint, payload) => {
  let response

  try {
    response = await fetch(endpoint, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    })
  } catch {
    throw new OrderRequestError(
      'No hay conexion con el backend de pagos. Inicia el servidor backend.',
      0,
    )
  }

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new OrderRequestError(
      data.message || 'No se pudo procesar la orden',
      response.status,
    )
  }

  return response.json()
}

export const buyNowRequest = ({ productId, quantity, unitPrice }) =>
  sendOrderRequest('/api/orders/buy-now', {
    productId,
    quantity,
    unitPrice,
  })

export const checkoutRequest = (items) =>
  sendOrderRequest('/api/orders/checkout', {
    items,
  })

export const payRequest = (items, payment, billing) =>
  sendOrderRequest('/api/orders/pay', {
    items,
    payment,
    billing,
  })

export const listMyOrdersRequest = async () => {
  const response = await fetch('/api/orders/my', {
    method: 'GET',
    credentials: 'include',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new OrderRequestError(
      data.message || 'No se pudo cargar el historial de ordenes',
      response.status,
    )
  }

  const data = await response.json()
  return Array.isArray(data.orders) ? data.orders : []
}

export const updateOrderTrackingRequest = async ({ orderGroupId, shippingCompany, trackingCode, estimatedDeliveryAt }) => {
  const response = await fetch(`/api/orders/${encodeURIComponent(orderGroupId)}/tracking`, {
    method: 'PATCH',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      shippingCompany,
      trackingCode,
      estimatedDeliveryAt: estimatedDeliveryAt || undefined,
    }),
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new OrderRequestError(
      data.message || 'No se pudo actualizar el tracking de la orden',
      response.status,
    )
  }

  return response.json()
}

export const listAdminRecentOrdersRequest = async () => {
  const response = await fetch('/api/orders/admin/recent', {
    method: 'GET',
    credentials: 'include',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new OrderRequestError(
      data.message || 'No se pudo cargar el listado admin de ordenes',
      response.status,
    )
  }

  const data = await response.json()
  return Array.isArray(data.orders) ? data.orders : []
}

export const getAdminPrivateDashboardRequest = async () => {
  const response = await fetch('/api/admin/private-dashboard', {
    method: 'GET',
    credentials: 'include',
  })

  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new OrderRequestError(
      data.message || 'No se pudo cargar el panel privado admin',
      response.status,
    )
  }

  return response.json()
}
