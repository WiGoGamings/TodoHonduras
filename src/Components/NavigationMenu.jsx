import { useEffect, useMemo, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router-dom'
import { saveCheckoutDraft } from './checkoutSession'
import { fetchProducts } from './productClient'
import { useUiLanguage } from './uiLanguage'

const CART_KEY = 'ventas-edniel:cart'

const NAV_COPY = {
  es: {
    products: 'Productos',
    why: 'Why TodoHonduras',
    pricing: 'Pricing',
    enterprise: 'Enterprise',
    search: 'Buscar',
    cart: 'Carrito',
    account: 'Cuenta',
    login: 'Log in',
    settings: 'Configuracion',
    profile: 'Mi perfil',
    orders: 'Mis ordenes',
    logout: 'Cerrar sesion',
    signIn: 'Iniciar sesion',
    register: 'Registrarse',
    language: 'Idioma',
    cartTitle: 'Tu carrito',
    close: 'Cerrar',
    emptyCart: 'Aun no agregaste productos.',
    remove: 'Quitar',
    total: 'Total',
    checkout: 'Checkout',
    pay: 'Pagar',
    processing: 'Procesando...',
    paying: 'Pagando...',
    cartEmptyWarn: 'Tu carrito esta vacio.',
    payEmptyWarn: 'No hay productos para pagar.',
    payOpenError: 'No se pudo abrir el panel de pago.',
    free: 'Gratis',
    cartButton: 'Abrir carrito',
    closeAccountMenu: 'Cerrar menu de cuenta',
    cartSummary: 'Resumen del carrito',
    productFallback: 'Producto',
    megaSections: [
      {
        title: 'Construye tu sitio web',
        items: [
          { label: 'Creador de sitios', path: '/tienda', icon: 'builder' },
          { label: 'Temas', path: '/tienda', icon: 'theme' },
          { label: 'Dominios', path: '/soporte', icon: 'domain' },
          { label: 'Cuentas de cliente', path: '/configuraciones', icon: 'account' },
        ],
      },
      {
        title: 'Vende en todas partes',
        items: [
          { label: 'Electronica', categoryKey: 'electronica', icon: 'store' },
          { label: 'Electrodomesticos', categoryKey: 'electrodomesticos', icon: 'box' },
          { label: 'Hogar', categoryKey: 'hogar', icon: 'home' },
          { label: 'Ropa', categoryKey: 'ropa', icon: 'shirt' },
        ],
      },
      {
        title: 'Marketing y analitica',
        items: [
          { label: 'Publicidad y campanas', path: '/admin/configuracion', icon: 'megaphone' },
          { label: 'Email y chat', path: '/soporte', icon: 'chat' },
          { label: 'Descuentos', path: '/tienda', icon: 'discount' },
          { label: 'Analitica', path: '/admin/configuracion', icon: 'chart' },
        ],
      },
      {
        title: 'Recibe pagos',
        items: [
          { label: 'Checkout', path: '/checkout', icon: 'checkout' },
          { label: 'Pagos', path: '/checkout', icon: 'payment' },
          { label: 'Impuestos', path: '/admin/configuracion', icon: 'tax' },
        ],
      },
    ],
    whyCards: [
      {
        title: 'Comienza rapido',
        subtitle: 'Lanza tu tienda de articulos en menos tiempo.',
        image:
          'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
        path: '/register',
      },
      {
        title: 'Cambia a TodoHonduras',
        subtitle: 'Migra tu catalogo y gana mas clientes.',
        image:
          'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80',
        path: '/tienda',
      },
      {
        title: 'Confiado por marcas enterprise',
        subtitle: 'Escala operaciones con un ecosistema robusto.',
        image:
          'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=900&q=80',
        path: '/soporte',
      },
    ],
  },
  en: {
    products: 'Products',
    why: 'Why TodoHonduras',
    pricing: 'Pricing',
    enterprise: 'Enterprise',
    search: 'Search',
    cart: 'Cart',
    account: 'Account',
    login: 'Log in',
    settings: 'Settings',
    profile: 'My profile',
    orders: 'My orders',
    logout: 'Log out',
    signIn: 'Sign in',
    register: 'Register',
    language: 'Language',
    cartTitle: 'Your cart',
    close: 'Close',
    emptyCart: 'You have not added products yet.',
    remove: 'Remove',
    total: 'Total',
    checkout: 'Checkout',
    pay: 'Pay',
    processing: 'Processing...',
    paying: 'Paying...',
    cartEmptyWarn: 'Your cart is empty.',
    payEmptyWarn: 'No products to pay for.',
    payOpenError: 'Unable to open checkout panel.',
    free: 'Free',
    cartButton: 'Open cart',
    closeAccountMenu: 'Close account menu',
    cartSummary: 'Cart summary',
    productFallback: 'Product',
    megaSections: [
      {
        title: 'Build your website',
        items: [
          { label: 'Website builder', path: '/tienda', icon: 'builder' },
          { label: 'Themes', path: '/tienda', icon: 'theme' },
          { label: 'Domains', path: '/soporte', icon: 'domain' },
          { label: 'Customer accounts', path: '/configuraciones', icon: 'account' },
        ],
      },
      {
        title: 'Sell anywhere',
        items: [
          { label: 'Electronics', categoryKey: 'electronica', icon: 'store' },
          { label: 'Home appliances', categoryKey: 'electrodomesticos', icon: 'box' },
          { label: 'Home', categoryKey: 'hogar', icon: 'home' },
          { label: 'Apparel', categoryKey: 'ropa', icon: 'shirt' },
        ],
      },
      {
        title: 'Marketing and analytics',
        items: [
          { label: 'Advertising and campaigns', path: '/admin/configuracion', icon: 'megaphone' },
          { label: 'Email and customer chat', path: '/soporte', icon: 'chat' },
          { label: 'Discounts', path: '/tienda', icon: 'discount' },
          { label: 'Analytics', path: '/admin/configuracion', icon: 'chart' },
        ],
      },
      {
        title: 'Get paid',
        items: [
          { label: 'Checkout', path: '/checkout', icon: 'checkout' },
          { label: 'Payments', path: '/checkout', icon: 'payment' },
          { label: 'Taxes', path: '/admin/configuracion', icon: 'tax' },
        ],
      },
    ],
    whyCards: [
      {
        title: 'Get started fast',
        subtitle: 'Launch your store in less time.',
        image:
          'https://images.unsplash.com/photo-1521572163474-6864f9cf17ab?auto=format&fit=crop&w=900&q=80',
        path: '/register',
      },
      {
        title: 'Switch to TodoHonduras',
        subtitle: 'Migrate your catalog and gain more customers.',
        image:
          'https://images.unsplash.com/photo-1487412720507-e7ab37603c6f?auto=format&fit=crop&w=900&q=80',
        path: '/tienda',
      },
      {
        title: 'Trusted by enterprise brands',
        subtitle: 'Scale operations with a robust ecosystem.',
        image:
          'https://images.unsplash.com/photo-1551434678-e076c223a692?auto=format&fit=crop&w=900&q=80',
        path: '/soporte',
      },
    ],
  },
}

const parseStoredArray = (key) => {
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

const normalizeCart = (items) =>
  items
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

const MegaIcon = ({ type }) => {
  const common = {
    viewBox: '0 0 24 24',
    className: 'mega-icon-svg',
    'aria-hidden': 'true',
  }

  if (type === 'builder') {
    return (
      <svg {...common}>
        <path d="M4 6h16v12H4z" />
        <path d="M4 10h16" />
      </svg>
    )
  }

  if (type === 'theme') {
    return (
      <svg {...common}>
        <path d="M5 19l7-14 7 14" />
        <path d="M9 12h6" />
      </svg>
    )
  }

  if (type === 'domain') {
    return (
      <svg {...common}>
        <circle cx="12" cy="12" r="8" />
        <path d="M4 12h16" />
        <path d="M12 4a12 12 0 0 1 0 16" />
      </svg>
    )
  }

  if (type === 'account') {
    return (
      <svg {...common}>
        <circle cx="12" cy="8" r="3" />
        <path d="M5 19a7 7 0 0 1 14 0" />
      </svg>
    )
  }

  if (type === 'store') {
    return (
      <svg {...common}>
        <path d="M4 8l2-3h12l2 3" />
        <path d="M5 8h14v11H5z" />
      </svg>
    )
  }

  if (type === 'box') {
    return (
      <svg {...common}>
        <path d="M4 8l8-4 8 4-8 4-8-4z" />
        <path d="M4 8v8l8 4 8-4V8" />
      </svg>
    )
  }

  if (type === 'home') {
    return (
      <svg {...common}>
        <path d="M4 12l8-7 8 7" />
        <path d="M7 11v8h10v-8" />
      </svg>
    )
  }

  if (type === 'shirt') {
    return (
      <svg {...common}>
        <path d="M8 5l4 2 4-2 3 4-3 2v8H8v-8L5 9z" />
      </svg>
    )
  }

  if (type === 'megaphone') {
    return (
      <svg {...common}>
        <path d="M4 13v-2l10-4v10L4 13z" />
        <path d="M14 9l4-2v10l-4-2" />
      </svg>
    )
  }

  if (type === 'chat') {
    return (
      <svg {...common}>
        <path d="M4 6h16v10H9l-5 4z" />
      </svg>
    )
  }

  if (type === 'discount') {
    return (
      <svg {...common}>
        <path d="M7 7h.01" />
        <path d="M17 17h.01" />
        <path d="M6 18l12-12" />
        <path d="M5 12l7-7h7v7l-7 7H5z" />
      </svg>
    )
  }

  if (type === 'chart') {
    return (
      <svg {...common}>
        <path d="M5 19V5" />
        <path d="M5 19h14" />
        <path d="M9 15v-4" />
        <path d="M13 15V9" />
        <path d="M17 15V7" />
      </svg>
    )
  }

  if (type === 'checkout') {
    return (
      <svg {...common}>
        <rect x="4" y="6" width="16" height="12" rx="2" />
        <path d="M4 10h16" />
      </svg>
    )
  }

  if (type === 'payment') {
    return (
      <svg {...common}>
        <rect x="3" y="7" width="18" height="10" rx="2" />
        <path d="M7 12h4" />
      </svg>
    )
  }

  if (type === 'tax') {
    return (
      <svg {...common}>
        <path d="M6 3h12v18H6z" />
        <path d="M9 8h6" />
        <path d="M9 12h6" />
        <path d="M9 16h4" />
      </svg>
    )
  }

  return (
    <svg {...common}>
      <circle cx="12" cy="12" r="8" />
    </svg>
  )
}

function NavigationMenu({ currentUser, onLogout, onSearchRequest, onCollectionSelect }) {
  const navigate = useNavigate()
  const isAdmin = Boolean(currentUser?.isAdmin)

  const [collectionsOpen, setCollectionsOpen] = useState(false)
  const [whyOpen, setWhyOpen] = useState(false)
  const [accountOpen, setAccountOpen] = useState(false)
  const [cartOpen, setCartOpen] = useState(false)
  const [topbarFloating, setTopbarFloating] = useState(false)
  const [topbarHidden, setTopbarHidden] = useState(false)

  const [cartItems, setCartItems] = useState([])
  const [productsMap, setProductsMap] = useState({})

  const [cartMessage, setCartMessage] = useState('')
  const [isCheckingOut, setIsCheckingOut] = useState(false)
  const [isPaying, setIsPaying] = useState(false)
  const { language: uiLanguage, setLanguage: setUiLanguage } = useUiLanguage()

  const text = NAV_COPY[uiLanguage] || NAV_COPY.es
  const megaSections = text.megaSections
  const whyCards = text.whyCards

  useEffect(() => {
    const syncLocalState = () => {
      setCartItems(normalizeCart(parseStoredArray(CART_KEY)))
    }

    syncLocalState()
    window.addEventListener('storage', syncLocalState)

    return () => {
      window.removeEventListener('storage', syncLocalState)
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadProducts = async () => {
      try {
        const data = await fetchProducts()

        if (!active || !Array.isArray(data)) {
          return
        }

        const nextMap = {}

        for (const product of data) {
          if (product?.id) {
            nextMap[product.id] = product
          }
        }

        setProductsMap(nextMap)
      } catch {
        setProductsMap({})
      }
    }

    loadProducts()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let lastScrollY = window.scrollY || 0

    const onScroll = () => {
      const currentScrollY = window.scrollY || 0
      const isGoingDown = currentScrollY > lastScrollY
      const shouldHide =
        isGoingDown &&
        currentScrollY > 130 &&
        !collectionsOpen &&
        !whyOpen &&
        !accountOpen &&
        !cartOpen

      setTopbarFloating(currentScrollY > 8)
      setTopbarHidden(shouldHide)
      lastScrollY = currentScrollY
    }

    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })

    return () => {
      window.removeEventListener('scroll', onScroll)
    }
  }, [collectionsOpen, whyOpen, accountOpen, cartOpen])

  const cartDetail = useMemo(
    () =>
      cartItems.map((item) => {
        const product = productsMap[item.id]
        const unitPrice = Number(product?.price || 0)

        return {
          ...item,
          name: product?.name || `${text.productFallback} ${item.id}`,
          image: product?.image || '',
          unitPrice,
          subtotal: unitPrice * item.qty,
        }
      }),
    [cartItems, productsMap, text.productFallback],
  )

  const cartTotal = useMemo(
    () => cartDetail.reduce((acc, item) => acc + item.subtotal, 0),
    [cartDetail],
  )

  const cartCount = useMemo(
    () => cartItems.reduce((acc, item) => acc + item.qty, 0),
    [cartItems],
  )

  const formatPrice = (value) => (value <= 0 ? text.free : `$${value.toFixed(2)} USD`)

  const saveCart = (nextCart) => {
    localStorage.setItem(CART_KEY, JSON.stringify(nextCart))
    window.dispatchEvent(new Event('storage'))
  }

  const closeMenus = () => {
    setCollectionsOpen(false)
    setWhyOpen(false)
    setAccountOpen(false)
  }

  const handleSearchClick = () => {
    if (typeof onSearchRequest === 'function') {
      onSearchRequest()
      closeMenus()
      return
    }

    navigate('/tienda?focus=search')
    closeMenus()
  }

  const handleCollectionClick = (categoryKey) => {
    if (typeof onCollectionSelect === 'function') {
      onCollectionSelect(categoryKey)
    } else {
      navigate(`/tienda?category=${categoryKey}`)
    }

    closeMenus()
    setCollectionsOpen(false)
  }

  const updateQty = (id, delta) => {
    setCartMessage('')

    const next = cartItems
      .map((item) =>
        item.id === id ? { ...item, qty: Math.max(0, item.qty + delta) } : item,
      )
      .filter((item) => item.qty > 0)

    setCartItems(next)
    saveCart(next)
  }

  const removeCartItem = (id) => {
    setCartMessage('')
    const next = cartItems.filter((item) => item.id !== id)
    setCartItems(next)
    saveCart(next)
  }

  const handleCheckout = () => {
    if (cartItems.length === 0 || isCheckingOut) {
      setCartMessage(text.cartEmptyWarn)
      return
    }

    if (!currentUser) {
      navigate('/login', { state: { from: '/tienda' } })
      return
    }

    const payload = cartDetail.map((item) => ({
      productId: item.id,
      quantity: item.qty,
      unitPrice: item.unitPrice,
    }))

    setIsCheckingOut(true)
    setCartMessage('')

    try {
      saveCheckoutDraft(payload)
      setCartOpen(false)
      navigate('/checkout')
    } catch {
      setCartMessage(text.payOpenError)
    } finally {
      setIsCheckingOut(false)
    }
  }

  const handlePay = () => {
    if (cartItems.length === 0 || isPaying) {
      setCartMessage(text.payEmptyWarn)
      return
    }

    if (!currentUser) {
      navigate('/login', { state: { from: '/tienda' } })
      return
    }

    const payload = cartDetail.map((item) => ({
      productId: item.id,
      quantity: item.qty,
      unitPrice: item.unitPrice,
    }))

    setIsPaying(true)
    setCartMessage('')

    try {
      saveCheckoutDraft(payload)
      setCartOpen(false)
      navigate('/checkout', {
        state: {
          source: 'cart-pay',
          effect: 'pay',
        },
      })
    } catch {
      setCartMessage(text.payOpenError)
    } finally {
      setIsPaying(false)
    }
  }

  return (
    <header
      className={`market-topbar th-navbar ${topbarFloating ? 'floating' : ''} ${topbarHidden ? 'is-hidden' : 'is-visible'}`.trim()}
    >
      <div className="topbar-left">
        <Link to="/" className="brand" onClick={closeMenus}>
          <span className="brand-icon">TH</span>
          <span>TodoHonduras</span>
        </Link>

        <div className="top-dropdown">
          <button
            type="button"
            className="top-link-btn"
            onClick={() => {
              setCollectionsOpen((prev) => !prev)
              setWhyOpen(false)
              setAccountOpen(false)
            }}
            aria-expanded={collectionsOpen}
          >
            {text.products}
          </button>

          {collectionsOpen ? (
            <div className="dropdown-panel mega-menu-panel">
              {megaSections.map((section) => (
                <section key={section.title} className="mega-menu-column">
                  <h3>{section.title}</h3>
                  {section.items.map((item) => {
                    if (item.categoryKey) {
                      return (
                        <button
                          key={`${section.title}-${item.label}`}
                          type="button"
                          className="collection-item-btn mega-item"
                          onClick={() => handleCollectionClick(item.categoryKey)}
                        >
                          <MegaIcon type={item.icon} />
                          <span>{item.label}</span>
                        </button>
                      )
                    }

                    return (
                      <NavLink
                        key={`${section.title}-${item.label}`}
                        to={item.path}
                        className="mega-item"
                        onClick={closeMenus}
                      >
                        <MegaIcon type={item.icon} />
                        <span>{item.label}</span>
                      </NavLink>
                    )
                  })}
                </section>
              ))}
            </div>
          ) : null}
        </div>

        <div className="top-dropdown">
          <button
            type="button"
            className="top-link-btn"
            onClick={() => {
              setWhyOpen((prev) => !prev)
              setCollectionsOpen(false)
              setAccountOpen(false)
            }}
            aria-expanded={whyOpen}
          >
            {text.why}
          </button>

          {whyOpen ? (
            <div className="dropdown-panel why-menu-panel">
              {whyCards.map((card) => (
                <NavLink key={card.title} to={card.path} className="why-card" onClick={closeMenus}>
                  <img src={card.image} alt={card.title} loading="lazy" />
                  <strong>{card.title}</strong>
                  <p>{card.subtitle}</p>
                </NavLink>
              ))}
            </div>
          ) : null}
        </div>

        <NavLink to="/tienda" className="top-link" onClick={closeMenus}>
          {text.pricing}
        </NavLink>

        <NavLink to="/soporte" className="top-link" onClick={closeMenus}>
          {text.enterprise}
        </NavLink>
      </div>

      <div className="topbar-right">
        <button
          type="button"
          className="search-btn"
          aria-label={text.search}
          onClick={handleSearchClick}
        >
          {text.search}
        </button>

        <button
          type="button"
          className="cart-icon-btn"
          onClick={() => {
            setCartOpen((prev) => !prev)
            closeMenus()
          }}
          aria-label={text.cartButton}
          aria-expanded={cartOpen}
        >
          <svg viewBox="0 0 24 24" aria-hidden="true" className="cart-icon-svg">
            <path d="M3 4h2l2.2 10.1a2 2 0 0 0 2 1.6h7.8a2 2 0 0 0 2-1.5L21 7H7" />
            <circle cx="10" cy="20" r="1.7" />
            <circle cx="18" cy="20" r="1.7" />
          </svg>
          <span>{text.cart}</span>
          <span>{text.cart}</span>
          <strong>{cartCount}</strong>
        </button>

        <div className="top-dropdown">
          <button
            type="button"
            className="top-link-btn"
            onClick={() => {
              setAccountOpen((prev) => !prev)
              setCollectionsOpen(false)
            }}
            aria-expanded={accountOpen}
          >
            {currentUser ? text.account : text.login}
          </button>

          {accountOpen ? (
            <div className="dropdown-panel account">
              {currentUser ? (
                <>
                  <p>{currentUser.email}</p>
                  {isAdmin ? (
                    <NavLink to="/admin/configuracion" onClick={closeMenus}>
                      {text.settings}
                    </NavLink>
                  ) : null}
                  <NavLink to="/configuraciones" onClick={closeMenus}>
                    {text.profile}
                  </NavLink>
                  <NavLink to="/ordenes" onClick={closeMenus}>
                    {text.orders}
                  </NavLink>

                  <label className="account-language-row" htmlFor="account-language">
                    <span>{text.language}</span>
                    <select
                      id="account-language"
                      value={uiLanguage}
                      onChange={(event) => setUiLanguage(event.target.value)}
                    >
                      <option value="es">Espanol</option>
                      <option value="en">English</option>
                    </select>
                  </label>

                  <button
                    type="button"
                    className="logout-inline"
                    onClick={() => {
                      onLogout()
                      closeMenus()
                    }}
                  >
                    {text.logout}
                  </button>
                </>
              ) : (
                <>
                  <NavLink to="/login" onClick={closeMenus}>
                    {text.signIn}
                  </NavLink>
                  <NavLink to="/register" onClick={closeMenus}>
                    {text.register}
                  </NavLink>

                  <label className="account-language-row" htmlFor="account-language-guest">
                    <span>{text.language}</span>
                    <select
                      id="account-language-guest"
                      value={uiLanguage}
                      onChange={(event) => setUiLanguage(event.target.value)}
                    >
                      <option value="es">Espanol</option>
                      <option value="en">English</option>
                    </select>
                  </label>
                </>
              )}
            </div>
          ) : null}
        </div>
      </div>

      {accountOpen ? (
        <button
          type="button"
          className="account-menu-overlay"
          aria-label={text.closeAccountMenu}
          onClick={closeMenus}
        />
      ) : null}

      <div
        className={cartOpen ? 'cart-overlay open' : 'cart-overlay'}
        onClick={() => {
          setCartOpen(false)
        }}
        aria-hidden={!cartOpen}
      />

      <aside className={cartOpen ? 'cart-sidebar open' : 'cart-sidebar'} aria-label={text.cartSummary}>
        <div className="cart-sidebar-head">
          <h3>{text.cartTitle}</h3>
          <button type="button" className="top-link-btn" onClick={() => setCartOpen(false)}>
            {text.close}
          </button>
        </div>

        {cartDetail.length === 0 ? (
          <p className="cart-empty">{text.emptyCart}</p>
        ) : (
          <div className="cart-items">
            {cartDetail.map((item) => (
              <article key={item.id} className="cart-item-row">
                {item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : null}

                <div className="cart-item-content">
                  <p>{item.name}</p>
                  <small>{formatPrice(item.unitPrice)}</small>

                  <div className="cart-item-actions">
                    <button type="button" onClick={() => updateQty(item.id, -1)}>
                      -
                    </button>
                    <span>{item.qty}</span>
                    <button type="button" onClick={() => updateQty(item.id, 1)}>
                      +
                    </button>
                    <button type="button" onClick={() => removeCartItem(item.id)}>
                      {text.remove}
                    </button>
                  </div>
                </div>

                <strong>{formatPrice(item.subtotal)}</strong>
              </article>
            ))}
          </div>
        )}

        <div className="cart-sidebar-footer">
          <p>
            {text.total}: <strong>{formatPrice(cartTotal)}</strong>
          </p>

          <div className="cart-footer-actions">
            <button
              type="button"
              className="cta-btn secondary"
              onClick={handleCheckout}
              disabled={isCheckingOut || isPaying}
            >
              {isCheckingOut ? text.processing : text.checkout}
            </button>
            <button
              type="button"
              className="cta-btn primary"
              onClick={handlePay}
              disabled={isPaying || isCheckingOut}
            >
              {isPaying ? text.paying : text.pay}
            </button>
          </div>

          {cartMessage ? <small className="hero-lead-msg cart-msg">{cartMessage}</small> : null}
        </div>
      </aside>

    </header>
  )
}

export default NavigationMenu
