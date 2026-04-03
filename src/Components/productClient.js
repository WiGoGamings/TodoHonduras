class ProductRequestError extends Error {
  constructor(message, status) {
    super(message)
    this.name = 'ProductRequestError'
    this.status = status
  }
}

const parseResponse = async (response, fallbackMessage) => {
  if (!response.ok) {
    const data = await response.json().catch(() => ({ message: '' }))
    throw new ProductRequestError(data.message || fallbackMessage, response.status)
  }

  return response.json()
}

export const fetchProducts = async () => {
  try {
    const response = await fetch('/api/products', {
      method: 'GET',
      credentials: 'include',
    })

    const data = await parseResponse(response, 'No se pudo cargar el catalogo')
    return Array.isArray(data.products) ? data.products : []
  } catch {
    const fallbackResponse = await fetch('/mock/products.json')

    if (!fallbackResponse.ok) {
      return []
    }

    const fallbackData = await fallbackResponse.json()
    return Array.isArray(fallbackData) ? fallbackData : []
  }
}

export const createProductRequest = async (payload) => {
  const response = await fetch('/api/products', {
    method: 'POST',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseResponse(response, 'No se pudo crear el producto')
  return data.product
}

export const updateProductRequest = async (productId, payload) => {
  const response = await fetch(`/api/products/${productId}`, {
    method: 'PUT',
    credentials: 'include',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  })

  const data = await parseResponse(response, 'No se pudo actualizar el producto')
  return data.product
}

export const deleteProductRequest = async (productId) => {
  const response = await fetch(`/api/products/${productId}`, {
    method: 'DELETE',
    credentials: 'include',
  })

  await parseResponse(response, 'No se pudo eliminar el producto')
}

export const uploadProductImageRequest = async (file) => {
  const body = new FormData()
  body.append('image', file)

  const response = await fetch('/api/uploads/image', {
    method: 'POST',
    credentials: 'include',
    body,
  })

  const data = await parseResponse(response, 'No se pudo subir la imagen')
  return data.url
}
