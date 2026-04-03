const CHECKOUT_DRAFT_KEY = 'ventas-edniel:checkout-draft'

export const saveCheckoutDraft = (items) => {
  const normalized = Array.isArray(items)
    ? items
        .filter((item) => item && typeof item.productId === 'string')
        .map((item) => ({
          productId: item.productId,
          quantity: Number(item.quantity) > 0 ? Number(item.quantity) : 1,
          unitPrice: Number(item.unitPrice) || 0,
        }))
    : []

  sessionStorage.setItem(CHECKOUT_DRAFT_KEY, JSON.stringify(normalized))
}

export const readCheckoutDraft = () => {
  try {
    const raw = sessionStorage.getItem(CHECKOUT_DRAFT_KEY)

    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

export const clearCheckoutDraft = () => {
  sessionStorage.removeItem(CHECKOUT_DRAFT_KEY)
}
