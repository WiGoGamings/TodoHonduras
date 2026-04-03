class ProfileRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ProfileRequestError'
    this.status = status
  }
}

const parseResponse = async (response, fallbackMessage) => {
  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new ProfileRequestError(data.message || fallbackMessage, response.status)
  }

  return response.json()
}

export const fetchMyProfile = async () => {
  const response = await fetch('/api/profile/me', {
    method: 'GET',
    credentials: 'include',
  })

  const data = await parseResponse(response, 'No se pudo cargar tu perfil')
  return {
    profile: data.profile || null,
    paymentMethods: Array.isArray(data.paymentMethods) ? data.paymentMethods : [],
  }
}

export const updateMyProfile = async (payload) => {
  const response = await fetch('/api/profile/me', {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseResponse(response, 'No se pudo actualizar tu perfil')
  return {
    profile: data.profile || null,
    message: data.message || 'Perfil actualizado correctamente',
  }
}

export const createPaymentMethod = async (payload) => {
  const response = await fetch('/api/profile/payment-methods', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseResponse(response, 'No se pudo guardar el metodo de pago')
  return {
    paymentMethod: data.paymentMethod || null,
    message: data.message || 'Metodo de pago agregado',
  }
}

export const updatePaymentMethod = async (methodId, payload) => {
  const response = await fetch(`/api/profile/payment-methods/${methodId}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseResponse(response, 'No se pudo actualizar el metodo de pago')
  return {
    paymentMethod: data.paymentMethod || null,
    message: data.message || 'Metodo de pago actualizado',
  }
}

export const deletePaymentMethod = async (methodId) => {
  const response = await fetch(`/api/profile/payment-methods/${methodId}`, {
    method: 'DELETE',
    credentials: 'include',
  })

  const data = await parseResponse(response, 'No se pudo eliminar el metodo de pago')
  return data.message || 'Metodo de pago eliminado'
}

export const uploadProfileImageRequest = async (file) => {
  const body = new FormData()
  body.append('image', file)

  const response = await fetch('/api/uploads/profile-image', {
    method: 'POST',
    credentials: 'include',
    body,
  })

  const data = await parseResponse(response, 'No se pudo subir la foto de perfil')
  return data.url
}
