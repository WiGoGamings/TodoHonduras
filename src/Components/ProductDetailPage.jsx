import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { getCurrentUser, logoutRequest } from './authClient'
import NavigationMenu from './NavigationMenu'
import { saveCheckoutDraft } from './checkoutSession'
import { fetchProducts } from './productClient'
import ToastMessage from './ToastMessage'
import { useUiLanguage } from './uiLanguage'

const CART_KEY = 'ventas-edniel:cart'
const WISHLIST_KEY = 'ventas-edniel:wishlist'
const PRODUCT_LANGUAGE_KEY = 'ventas-edniel:product-language'

const PRODUCT_COPY = {
  es: {
    back: 'Volver',
    loading: 'Cargando producto...',
    notFound: 'Producto no encontrado',
    loadError: 'Error cargando producto',
    qty: 'Cantidad',
    addToCart: 'Agregar al carrito',
    buyNow: 'Comprar ahora',
    processingPayment: 'Procesando pago...',
    removeFromWishlist: 'Quitar de la lista',
    addToWishlist: 'Agregar a lista',
    backToCatalog: 'Volver al catalogo principal',
    languageLabel: 'Idioma',
    free: 'Gratis',
    logoutError: 'No se pudo cerrar sesion en este momento',
    addedToCart: 'Producto agregado al carrito',
    removedFromWishlistToast: 'Producto eliminado de la lista.',
    addedToWishlistToast: 'Producto agregado a tu lista.',
    checkoutOpenError: 'No se pudo abrir el panel de pago.',
  },
  en: {
    back: 'Back',
    loading: 'Loading product...',
    notFound: 'Product not found',
    loadError: 'Error loading product',
    qty: 'Quantity',
    addToCart: 'Add to cart',
    buyNow: 'Buy now',
    processingPayment: 'Processing payment...',
    removeFromWishlist: 'Remove from wishlist',
    addToWishlist: 'Add to wishlist',
    backToCatalog: 'Back to main catalog',
    languageLabel: 'Language',
    free: 'Free',
    logoutError: 'Unable to log out right now',
    addedToCart: 'Product added to cart',
    removedFromWishlistToast: 'Product removed from wishlist.',
    addedToWishlistToast: 'Product added to your wishlist.',
    checkoutOpenError: 'Unable to open checkout panel.',
  },
}

const normalizeCart = (list) => {
  if (!Array.isArray(list)) {
    return []
  }

  return list
    .map((item) => {
      if (typeof item === 'string') {
        return { id: item, qty: 1 }
      }

      if (item && typeof item.id === 'string') {
        return {
          id: item.id,
          qty: Number(item.qty) > 0 ? Number(item.qty) : 1,
        }
      }

      return null
    })
    .filter(Boolean)
}

const parseStoredList = (key) => {
  try {
    const raw = localStorage.getItem(key)
    if (!raw) {
      return []
    }

    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

const saveStoredList = (key, list) => {
  localStorage.setItem(key, JSON.stringify(list))
}

function ProductDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()

  const [product, setProduct] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' })
  const [isBuyingNow, setIsBuyingNow] = useState(false)
  const [quantity, setQuantity] = useState(1)
  const { language, setLanguage } = useUiLanguage()

  const text = PRODUCT_COPY[language] || PRODUCT_COPY.es

  const showToast = (message, type = 'success') => {
    setToast({ open: true, message, type })
  }

  useEffect(() => {
    let active = true

    const loadProduct = async () => {
      try {
        setIsLoading(true)
        setError('')

        const data = await fetchProducts()
        const selected = Array.isArray(data)
          ? data.find((item) => item.id === id)
          : null

        if (!active) {
          return
        }

        if (!selected) {
          setError(text.notFound)
          return
        }

        setProduct(selected)
      } catch (loadError) {
        if (!active) {
          return
        }

        setError(loadError.message || text.loadError)
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadProduct()

    return () => {
      active = false
    }
  }, [id, text.loadError, text.notFound])

  useEffect(() => {
    localStorage.setItem(PRODUCT_LANGUAGE_KEY, language)
  }, [language])

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      const user = await getCurrentUser()

      if (active) {
        setCurrentUser(user)
      }
    }

    loadSession()

    return () => {
      active = false
    }
  }, [])

  const handleLogout = async () => {
    try {
      await logoutRequest()
      setCurrentUser(null)
    } catch {
      showToast(text.logoutError, 'error')
    }
  }

  const isInWishlist = useMemo(() => {
    if (!product) {
      return false
    }

    const wishlist = parseStoredList(WISHLIST_KEY)
    return wishlist.includes(product.id)
  }, [product])

  const addToCart = () => {
    if (!product) {
      return
    }

    const cart = normalizeCart(parseStoredList(CART_KEY))
    const itemIndex = cart.findIndex((item) => item.id === product.id)

    if (itemIndex >= 0) {
      cart[itemIndex] = {
        ...cart[itemIndex],
        qty: cart[itemIndex].qty + quantity,
      }
    } else {
      cart.push({ id: product.id, qty: quantity })
    }

    saveStoredList(CART_KEY, cart)
    window.dispatchEvent(new Event('storage'))

    showToast(`${text.addedToCart} (x${quantity}).`, 'success')
  }

  const toggleWishlist = () => {
    if (!product) {
      return
    }

    const wishlist = parseStoredList(WISHLIST_KEY)
    const exists = wishlist.includes(product.id)

    const next = exists
      ? wishlist.filter((itemId) => itemId !== product.id)
      : [...wishlist, product.id]

    saveStoredList(WISHLIST_KEY, next)
    window.dispatchEvent(new Event('storage'))
    showToast(exists ? text.removedFromWishlistToast : text.addedToWishlistToast, 'success')
  }

  const buyNow = async () => {
    if (!product) {
      return
    }

    if (isBuyingNow) {
      return
    }

    if (!currentUser) {
      navigate('/login', { state: { from: `/producto/${product.id}` } })
      return
    }

    setIsBuyingNow(true)

    try {
      saveCheckoutDraft([
        {
          productId: product.id,
          quantity,
          unitPrice: Number(product.price) || 0,
        },
      ])
      navigate('/checkout')
    } catch {
      showToast(text.checkoutOpenError, 'error')
    } finally {
      setIsBuyingNow(false)
    }
  }

  const getPriceLabel = (price) => (Number(price) <= 0 ? text.free : `$${price} USD`)

  return (
    <main className="market-shell th-dark">
      <NavigationMenu currentUser={currentUser} onLogout={handleLogout} />

      <section className="product-detail-shell">
        <div className="product-toolbar">
          <button type="button" className="back-btn" onClick={() => navigate(-1)}>
            {text.back}
          </button>

          <label className="language-select" htmlFor="product-language">
            <span>{text.languageLabel}</span>
            <select
              id="product-language"
              value={language}
              onChange={(event) => setLanguage(event.target.value)}
            >
              <option value="es">Espanol</option>
              <option value="en">English</option>
            </select>
          </label>
        </div>

        {isLoading ? <p className="loader">{text.loading}</p> : null}
        {!isLoading && error ? <p className="feedback error">{error}</p> : null}

        {!isLoading && product ? (
          <article className="product-detail-card">
            <img src={product.image} alt={product.name} className="product-detail-image" />

            <div className="product-detail-content">
              <div className="product-detail-head">
                <h1>{product.name}</h1>
                <strong>{getPriceLabel(product.price)}</strong>
              </div>

              <p>{product.description}</p>

              <div className="theme-tags">
                <span>{product.category}</span>
                <span>{product.subcategory}</span>
                {(product.features || []).map((feature) => (
                  <span key={feature}>{feature}</span>
                ))}
              </div>

              <div className="detail-actions">
                <label htmlFor="qty" className="sort-select">
                  <span>{text.qty}</span>
                  <select
                    id="qty"
                    value={quantity}
                    onChange={(event) => setQuantity(Number(event.target.value))}
                  >
                    <option value={1}>1</option>
                    <option value={2}>2</option>
                    <option value={3}>3</option>
                    <option value={4}>4</option>
                    <option value={5}>5</option>
                  </select>
                </label>

                <button type="button" className="cta-btn primary" onClick={addToCart}>
                  {text.addToCart}
                </button>
                <button
                  type="button"
                  className="cta-btn secondary"
                  onClick={buyNow}
                  disabled={isBuyingNow}
                >
                  {isBuyingNow ? text.processingPayment : text.buyNow}
                </button>
                <button type="button" className="cta-btn secondary" onClick={toggleWishlist}>
                  {isInWishlist ? text.removeFromWishlist : text.addToWishlist}
                </button>
              </div>

              <Link to="/" className="auth-nav-text">
                {text.backToCatalog}
              </Link>
            </div>
          </article>
        ) : null}
      </section>

      <ToastMessage
        open={toast.open}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </main>
  )
}

export default ProductDetailPage
