    import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutRequest } from './authClient'
import NavigationMenu from './NavigationMenu'
import { saveCheckoutDraft } from './checkoutSession'
import { fetchProducts } from './productClient'
import ToastMessage from './ToastMessage'
import { useUiLanguage } from './uiLanguage'

const LAST_SEARCH_KEY = 'ventas-edniel:last-search'
const RECENT_SEARCHES_KEY = 'ventas-edniel:recent-searches'

const HOME_COPY = {
  es: {
    free: 'Gratis',
    startEmailError: 'Ingresa tu correo para comenzar.',
    startEmailSuccess: 'Perfecto. Te guiaremos para crear tu tienda.',
    payOpenError: 'No se pudo abrir el panel de pago.',
    leadBtn: 'Entrar',
    processing: 'Procesando...',
    buyNow: 'Comprar ahora',
    detail: 'Ver detalle',
    edit: 'Editar',
    noResults: 'No encontramos resultados con esos filtros.',
    backToTop: 'Inicio de pagina',
    impactTitle: 'Compromiso real con el planeta y la comunidad',
    impactSubtitle:
      'Bloques visuales de pantalla grande para destacar sostenibilidad, crecimiento responsable y oportunidades de empleo.',
  },
  en: {
    free: 'Free',
    startEmailError: 'Enter your email to get started.',
    startEmailSuccess: 'Perfect. We will guide you to create your store.',
    payOpenError: 'Unable to open checkout panel.',
    leadBtn: 'Start',
    processing: 'Processing...',
    buyNow: 'Buy now',
    detail: 'View detail',
    edit: 'Edit',
    noResults: 'No results found with those filters.',
    backToTop: 'Back to top',
    impactTitle: 'Real commitment to the planet and community',
    impactSubtitle:
      'Full-screen visual blocks to highlight sustainability, responsible growth, and employment opportunities.',
  },
}

const IMPACT_STORIES = {
  es: [
    {
      id: 'impact-planet',
      eyebrow: 'Cuidado del mundo',
      title: 'Operaciones mas limpias para proteger el planeta',
      description:
        'Impulsamos empaques responsables, menor huella en distribucion y programas de reutilizacion junto a nuestros aliados.',
      metric: '38% menos residuos',
      metricLabel: 'en operaciones de despacho durante el ultimo ano',
      image:
        'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=2200&q=80',
    },
    {
      id: 'impact-growth',
      eyebrow: 'Crecimiento responsable',
      title: 'Negocios que crecen sin comprometer el ambiente',
      description:
        'Creamos rutas de crecimiento con energia eficiente y proveedores con metas claras de sostenibilidad regional.',
      metric: '+120 marcas verdes',
      metricLabel: 'ya escalan con nuestro ecosistema de comercio',
      image:
        'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=2200&q=80',
    },
    {
      id: 'impact-talent',
      eyebrow: 'Talento y comunidad',
      title: 'Mas oportunidades de empleo con impacto social',
      description:
        'Conectamos talento local con vacantes en logistica, tecnologia y atencion al cliente para fortalecer economias locales.',
      metric: '+2,400 beneficiarios',
      metricLabel: 'en programas de formacion y empleabilidad',
      image:
        'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=2200&q=80',
    },
  ],
  en: [
    {
      id: 'impact-planet',
      eyebrow: 'World care',
      title: 'Cleaner operations to protect the planet',
      description:
        'We promote responsible packaging, lower distribution footprint, and reuse programs with our partners.',
      metric: '38% less waste',
      metricLabel: 'in shipping operations during the last year',
      image:
        'https://images.unsplash.com/photo-1469474968028-56623f02e42e?auto=format&fit=crop&w=2200&q=80',
    },
    {
      id: 'impact-growth',
      eyebrow: 'Responsible growth',
      title: 'Businesses that grow without harming the environment',
      description:
        'We design growth paths with efficient energy and suppliers with clear regional sustainability goals.',
      metric: '+120 green brands',
      metricLabel: 'already scaling with our commerce ecosystem',
      image:
        'https://images.unsplash.com/photo-1473448912268-2022ce9509d8?auto=format&fit=crop&w=2200&q=80',
    },
    {
      id: 'impact-talent',
      eyebrow: 'Talent and community',
      title: 'More employment opportunities with social impact',
      description:
        'We connect local talent with logistics, technology, and customer support openings to strengthen local economies.',
      metric: '+2,400 beneficiaries',
      metricLabel: 'in training and employability programs',
      image:
        'https://images.unsplash.com/photo-1521737604893-d14cc237f11d?auto=format&fit=crop&w=2200&q=80',
    },
  ],
}

const promotionsFallback = [
  {
    id: 'promo-1',
    title: 'Lanza tu tienda con campanas listas para vender',
    subtitle: 'Automatiza vitrinas, banners y ofertas de temporada desde un solo panel.',
    image:
      'https://images.unsplash.com/photo-1483985988355-763728e1935b?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'promo-2',
    title: 'Nuevas colecciones para tecnologia y hogar',
    subtitle: 'Muestra productos destacados con un carrusel ligero y responsive.',
    image:
      'https://images.unsplash.com/photo-1519389950473-47ba0277781c?auto=format&fit=crop&w=1600&q=80',
  },
  {
    id: 'promo-3',
    title: 'Promociones semanales con analitica integrada',
    subtitle: 'Mejora conversion con acciones de carrito, wishlist y compra directa.',
    image:
      'https://images.unsplash.com/photo-1556740749-887f6717d7e4?auto=format&fit=crop&w=1600&q=80',
  },
]

const categoryMenu = [
  {
    key: 'electronica',
    label: 'Electronica',
    subcategories: ['Celulares', 'Computadoras', 'Audio', 'Videojuegos', 'Accesorios'],
  },
  {
    key: 'electrodomesticos',
    label: 'Electrodomesticos',
    subcategories: ['Cocina', 'Lavado', 'Climatizacion'],
  },
  {
    key: 'hogar',
    label: 'Hogar',
    subcategories: ['Decoracion', 'Muebles', 'Iluminacion'],
  },
  {
    key: 'ropa',
    label: 'Ropa',
    subcategories: ['Hombre', 'Mujer', 'Deportiva'],
  },
]

const fallbackProducts = [
  {
    id: 'p-fallback-1',
    name: 'Nova Minimal',
    category: 'ropa',
    subcategory: 'Mujer',
    catalogSize: 'small',
    features: ['Color swatches', 'Quick view'],
    description: 'Plantilla liviana para marcas de moda en crecimiento.',
    price: '0',
    image:
      'https://images.unsplash.com/photo-1460353581641-37baddab0fa2?auto=format&fit=crop&w=1200&q=80',
  },
  {
    id: 'p-fallback-2',
    name: 'Impact Grid',
    category: 'electronica',
    subcategory: 'Computadoras',
    catalogSize: 'medium',
    features: ['Mega menu', 'Sticky header'],
    description: 'Diseno robusto para catalogos de tecnologia y accesorios.',
    price: '320',
    image:
      'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1200&q=80',
  },
]

const featureOptions = [
  'Color swatches',
  'Quick view',
  'Mega menu',
  'Sticky header',
]

const getDealPercent = (price) => {
  const value = Number(price)

  if (!Number.isFinite(value) || value <= 0) {
    return 0
  }

  if (value < 50) {
    return 10
  }

  if (value < 200) {
    return 15
  }

  return 20
}

const getProductDiscountPercent = (product) => {
  const explicit = Number(product?.discountPercent)

  if (Number.isFinite(explicit) && explicit >= 0) {
    return Math.min(95, Math.max(0, Math.round(explicit)))
  }

  return getDealPercent(product?.price)
}

function HomeLanding() {
  const { language } = useUiLanguage()
  const text = HOME_COPY[language] || HOME_COPY.es
  const location = useLocation()
  const navigate = useNavigate()
  const [products, setProducts] = useState([])
  const [promotions, setPromotions] = useState(promotionsFallback)
  const [activePromotion, setActivePromotion] = useState(0)
  const [isLoading, setIsLoading] = useState(true)
  const [contentError, setContentError] = useState('')
  const [currentUser, setCurrentUser] = useState(null)
  const [leadEmail, setLeadEmail] = useState('')
  const [leadMessage, setLeadMessage] = useState('')
  const [buyNowStatus, setBuyNowStatus] = useState({})
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' })

  const [sortBy, setSortBy] = useState('relevant')
  const [openPrice, setOpenPrice] = useState(true)
  const [openIndustry, setOpenIndustry] = useState(true)
  const [openCatalog, setOpenCatalog] = useState(true)
  const [openFeatures, setOpenFeatures] = useState(true)

  const [openCategory, setOpenCategory] = useState('electronica')
  const [selectedSubcategories, setSelectedSubcategories] = useState([])
  const [selectedCategory, setSelectedCategory] = useState('all')
  const [selectedPrice, setSelectedPrice] = useState({
    free: true,
    paid: true,
  })
  const [selectedCatalogSizes, setSelectedCatalogSizes] = useState({
    small: false,
    medium: false,
    large: false,
  })
  const [selectedFeatures, setSelectedFeatures] = useState([])
  const [searchInput, setSearchInput] = useState('')
  const [debouncedSearch, setDebouncedSearch] = useState('')
  const [recentSearches, setRecentSearches] = useState([])
  const searchRef = useRef(null)

  useEffect(() => {
    const savedSearch = localStorage.getItem(LAST_SEARCH_KEY)
    const savedRecentSearches = localStorage.getItem(RECENT_SEARCHES_KEY)

    if (savedSearch) {
      setSearchInput(savedSearch)
      setDebouncedSearch(savedSearch.toLowerCase())
    }

    if (savedRecentSearches) {
      try {
        const parsed = JSON.parse(savedRecentSearches)

        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.slice(0, 6))
        }
      } catch {
        setRecentSearches([])
      }
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadContent = async () => {
      try {
        setIsLoading(true)
        setContentError('')

        const productsData = await fetchProducts()

        if (!active) {
          return
        }

        if (!Array.isArray(productsData) || productsData.length === 0) {
          throw new Error('No fue posible cargar el contenido inicial')
        }

        setProducts(Array.isArray(productsData) ? productsData : [])
      } catch (error) {
        if (!active) {
          return
        }

        setProducts(fallbackProducts)
        setContentError(error.message || 'Error cargando contenido')
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadContent()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true

    const loadPromotions = async () => {
      try {
        const response = await fetch('/mock/promotions.json')

        if (!response.ok) {
          throw new Error('No fue posible cargar promociones')
        }

        const promotionsData = await response.json()

        if (!active) {
          return
        }

        if (Array.isArray(promotionsData) && promotionsData.length > 0) {
          setPromotions(promotionsData)
          setActivePromotion(0)
        }
      } catch {
        if (active) {
          setPromotions(promotionsFallback)
        }
      }
    }

    loadPromotions()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    if (promotions.length <= 1) {
      return undefined
    }

    const intervalId = window.setInterval(() => {
      setActivePromotion((prev) => (prev + 1) % promotions.length)
    }, 4200)

    return () => window.clearInterval(intervalId)
  }, [promotions])

  useEffect(() => {
    const timeoutId = setTimeout(() => {
      setDebouncedSearch(searchInput.trim().toLowerCase())
    }, 200)

    return () => clearTimeout(timeoutId)
  }, [searchInput])

  useEffect(() => {
    const normalized = searchInput.trim()

    if (normalized) {
      localStorage.setItem(LAST_SEARCH_KEY, normalized)
      return
    }

    localStorage.removeItem(LAST_SEARCH_KEY)
  }, [searchInput])

  useEffect(() => {
    const normalized = searchInput.trim().toLowerCase()

    if (normalized.length < 2) {
      return
    }

    const timeoutId = window.setTimeout(() => {
      setRecentSearches((prev) => {
        const next = [normalized, ...prev.filter((item) => item !== normalized)].slice(0, 6)
        localStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(next))
        return next
      })
    }, 850)

    return () => window.clearTimeout(timeoutId)
  }, [searchInput])

  useEffect(() => {
    let mounted = true

    const loadSession = async () => {
      const user = await getCurrentUser()

      if (mounted) {
        setCurrentUser(user)
      }
    }

    loadSession()

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const queryCategory = params.get('category')
    const focus = params.get('focus')

    if (queryCategory) {
      setSelectedCategory(queryCategory)
      setOpenCategory(queryCategory)
      setSelectedSubcategories([])
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }

    if (focus === 'search') {
      const timer = window.setTimeout(() => {
        focusSearch()
      }, 120)

      return () => window.clearTimeout(timer)
    }

    return undefined
  }, [location.search])

  const handleLogout = async () => {
    try {
      await logoutRequest()
      setCurrentUser(null)
    } catch {
      setContentError('No se pudo cerrar sesion en este momento')
    }
  }

  const isAdmin = Boolean(currentUser?.isAdmin)

  const priceCounts = useMemo(() => {
    return products.reduce(
      (acc, product) => {
        const priceValue = Number(product.price)

        if (priceValue <= 0) {
          acc.free += 1
        } else {
          acc.paid += 1
        }

        return acc
      },
      { free: 0, paid: 0 },
    )
  }, [products])

  const catalogCounts = useMemo(() => {
    return products.reduce(
      (acc, product) => {
        const key = product.catalogSize || 'medium'
        acc[key] = (acc[key] || 0) + 1
        return acc
      },
      { small: 0, medium: 0, large: 0 },
    )
  }, [products])

  const subcategoryCounts = useMemo(() => {
    const map = {}

    for (const product of products) {
      if (!product.subcategory) {
        continue
      }

      map[product.subcategory] = (map[product.subcategory] || 0) + 1
    }

    return map
  }, [products])

  const featureCounts = useMemo(() => {
    const map = {}

    for (const product of products) {
      const features = Array.isArray(product.features) ? product.features : []

      for (const feature of features) {
        map[feature] = (map[feature] || 0) + 1
      }
    }

    return map
  }, [products])

  const filteredProducts = useMemo(() => {
    const activePriceOptions = Object.entries(selectedPrice)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key)

    const activeCatalogOptions = Object.entries(selectedCatalogSizes)
      .filter(([, enabled]) => enabled)
      .map(([key]) => key)

    return products.filter((product) => {
      const priceValue = Number(product.price)
      const productPriceType = priceValue <= 0 ? 'free' : 'paid'

      const priceMatch =
        activePriceOptions.length === 0 ||
        activePriceOptions.includes(productPriceType)

      const subcategoryMatch =
        selectedSubcategories.length === 0 ||
        selectedSubcategories.includes(product.subcategory)

      const categoryMatch =
        selectedCategory === 'all' || product.category === selectedCategory

      const catalogMatch =
        activeCatalogOptions.length === 0 ||
        activeCatalogOptions.includes(product.catalogSize || 'medium')

      const productFeatures = Array.isArray(product.features) ? product.features : []
      const featureMatch =
        selectedFeatures.length === 0 ||
        selectedFeatures.every((feature) => productFeatures.includes(feature))

      const searchableText = [
        product.name,
        product.description,
        product.category,
        product.subcategory,
        ...(product.features || []),
      ]
        .join(' ')
        .toLowerCase()

      const searchMatch =
        debouncedSearch.length === 0 || searchableText.includes(debouncedSearch)

      return (
        priceMatch &&
        categoryMatch &&
        subcategoryMatch &&
        catalogMatch &&
        featureMatch &&
        searchMatch
      )
    })
  }, [
    products,
    selectedPrice,
    selectedCategory,
    selectedSubcategories,
    selectedCatalogSizes,
    selectedFeatures,
    debouncedSearch,
  ])

  const sortedProducts = useMemo(() => {
    const list = [...filteredProducts]

    if (sortBy === 'price-low') {
      list.sort((a, b) => Number(a.price) - Number(b.price))
    }

    if (sortBy === 'price-high') {
      list.sort((a, b) => Number(b.price) - Number(a.price))
    }

    if (sortBy === 'name') {
      list.sort((a, b) => a.name.localeCompare(b.name))
    }

    return list
  }, [filteredProducts, sortBy])

  const totalVisible = sortedProducts.length
  const activePromotionItem = promotions[activePromotion] || promotions[0] || null

  const sidebarAds = useMemo(() => {
    const topProducts = [...products]
      .filter((item) => Number(item.price) > 0)
      .sort((a, b) => Number(b.price) - Number(a.price))
      .slice(0, 2)

    const promoCards = (promotions || []).slice(0, 2).map((promo, index) => ({
      id: `promo-card-${promo.id}`,
      title: promo.title,
      subtitle: promo.subtitle,
      image: promo.image,
      badge: index === 0 ? '-30%' : '-18%',
      cta: 'Ver promociones',
      href: '/tienda',
      sponsored: true,
    }))

    const productCards = topProducts.map((product) => ({
      id: `product-card-${product.id}`,
      title: product.name,
      subtitle: product.subcategory || product.category,
      image: product.image,
      badge: `-${getProductDiscountPercent(product)}%`,
      cta: 'Ver producto',
      href: `/producto/${product.id}`,
      sponsored: Boolean(product.isSponsored),
    }))

    return [...promoCards, ...productCards].slice(0, 4)
  }, [products, promotions])

  const toggleSubcategory = (subcategory) => {
    setSelectedSubcategories((prev) =>
      prev.includes(subcategory)
        ? prev.filter((item) => item !== subcategory)
        : [...prev, subcategory],
    )
  }

  const toggleFeature = (feature) => {
    setSelectedFeatures((prev) =>
      prev.includes(feature)
        ? prev.filter((item) => item !== feature)
        : [...prev, feature],
    )
  }

  const getPriceLabel = (price) => (Number(price) <= 0 ? text.free : `$${price} USD`)

  const focusSearch = () => {
    searchRef.current?.focus()
  }

  const applyRecentSearch = (term) => {
    setSearchInput(term)
    setDebouncedSearch(term.toLowerCase())
    focusSearch()
  }

  const handleCollectionSelect = (categoryKey) => {
    setSelectedCategory(categoryKey)
    setOpenCategory(categoryKey)
    setSelectedSubcategories([])
    navigate('/tienda', { replace: false })
  }

  const handleLeadSubmit = (event) => {
    event.preventDefault()

    if (!leadEmail.trim()) {
      setLeadMessage(text.startEmailError)
      return
    }

    setLeadMessage(text.startEmailSuccess)
    setLeadEmail('')
  }

  const handleCardBuyNow = async (product) => {
    if (!currentUser) {
      navigate('/login', { state: { from: '/tienda' } })
      return
    }

    setBuyNowStatus((prev) => ({ ...prev, [product.id]: 'loading' }))

    try {
      saveCheckoutDraft([
        {
          productId: product.id,
          quantity: 1,
          unitPrice: Number(product.price) || 0,
        },
      ])

      setBuyNowStatus((prev) => ({ ...prev, [product.id]: 'idle' }))
      navigate('/checkout')
    } catch (error) {
      setBuyNowStatus((prev) => ({ ...prev, [product.id]: 'error' }))
      setToast({
        open: true,
        message: error.message || text.payOpenError,
        type: 'error',
      })
    }
  }

  const impactStories = IMPACT_STORIES[language] || IMPACT_STORIES.es

  return (
    <main className="market-shell th-dark">
      <NavigationMenu
        currentUser={currentUser}
        onLogout={handleLogout}
        onSearchRequest={focusSearch}
        onCollectionSelect={handleCollectionSelect}
      />

      <section className="welcome-hero" aria-label="Inicio de plataforma">
        <div className="hero-mosaic" />

        <div className="hero-overlay">
          <article className="hero-main-card">
            <h1>Tu tienda online con estilo neutro, claro y listo para vender</h1>
            <p>
              Un look unisex para cualquier audiencia: tecnologia, hogar, moda y mas,
              con experiencia de compra moderna y conversion enfocada en resultados.
            </p>

            <div className="hero-commerce-strip" aria-label="Beneficios ecommerce">
              <span>-35% en campañas estacionales</span>
              <span>Checkout optimizado</span>
              <span>Envio y tracking activo</span>
            </div>

            <div className="hero-stats" aria-label="Metricas de crecimiento">
              <p>
                <strong>+18k</strong>
                <span>tiendas activas</span>
              </p>
              <p>
                <strong>99.9%</strong>
                <span>disponibilidad</span>
              </p>
              <p>
                <strong>2.4x</strong>
                <span>mejor conversion</span>
              </p>
            </div>
          </article>

          <article className="hero-cta-card">
            <h2>Activa tu tienda hoy</h2>
            <p>Recibe una guia rapida para vender con identidad neutra y enfoque ecommerce.</p>

            <form className="hero-email-form" onSubmit={handleLeadSubmit}>
              <input
                type="email"
                value={leadEmail}
                onChange={(event) => setLeadEmail(event.target.value)}
                placeholder="Ingresa tu correo"
                autoComplete="email"
              />
              <button type="submit">{text.leadBtn}</button>
            </form>

            {leadMessage ? <small className="hero-lead-msg">{leadMessage}</small> : null}
          </article>
        </div>

        <div className="hero-brands" aria-label="Marcas que confian">
          <span>allbirds</span>
          <span>GYMSHARK</span>
          <span>brooklinen</span>
          <span>Leesa</span>
          <span>KYLIE</span>
          <span>Crate&Barrel</span>
          <span>MONOS</span>
        </div>
      </section>

      <section className="promo-carousel-section" aria-label="Publicidad destacada">
        <div className="promo-carousel">
          {promotions.map((promotion, index) => (
            <article
              key={promotion.id}
              className={index === activePromotion ? 'promo-slide active' : 'promo-slide'}
              style={{ backgroundImage: `url(${promotion.image})` }}
              aria-hidden={index !== activePromotion}
            >
              <div className="promo-slide-content">
                <p>Promocion destacada</p>
                <h2>{promotion.title}</h2>
                <span>{promotion.subtitle}</span>
                <div className="promo-slide-badges">
                  <strong>-25%</strong>
                  <small>Productos seleccionados</small>
                </div>
              </div>
            </article>
          ))}

          {activePromotionItem ? (
            <div className="promo-floating-product" aria-label="Producto en promocion">
              <img src={activePromotionItem.image} alt={activePromotionItem.title} loading="lazy" />
              <div>
                <p>Oferta flash</p>
                <strong>-25% hoy</strong>
              </div>
            </div>
          ) : null}
        </div>

        <div className="promo-dots" role="tablist" aria-label="Selector de promociones">
          {promotions.map((promotion, index) => (
            <button
              key={promotion.id}
              type="button"
              role="tab"
              aria-selected={index === activePromotion}
              className={index === activePromotion ? 'promo-dot active' : 'promo-dot'}
              onClick={() => setActivePromotion(index)}
            />
          ))}
        </div>
      </section>

      <section className="market-layout" aria-label="Catalogo principal de productos">
        <aside
          className="filter-sidebar"
          aria-label="Filtros de productos"
        >
          <div className="filter-sticky-head">
            <strong>Filtros avanzados</strong>
            <small>Refina articulos al instante</small>
          </div>

          <div className="filter-group">
            <button type="button" className="filter-head" onClick={() => setOpenPrice((prev) => !prev)}>
              <span>Price</span>
              <span>{openPrice ? '^' : 'v'}</span>
            </button>
            {openPrice ? (
              <div className="filter-body">
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={selectedPrice.free}
                    onChange={() =>
                      setSelectedPrice((prev) => ({ ...prev, free: !prev.free }))
                    }
                  />
                  <span>Free</span>
                  <small>{priceCounts.free}</small>
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={selectedPrice.paid}
                    onChange={() =>
                      setSelectedPrice((prev) => ({ ...prev, paid: !prev.paid }))
                    }
                  />
                  <span>Paid</span>
                  <small>{priceCounts.paid}</small>
                </label>
              </div>
            ) : null}
          </div>

          <div className="filter-group">
            <button type="button" className="filter-head" onClick={() => setOpenIndustry((prev) => !prev)}>
              <span>Industry</span>
              <span>{openIndustry ? '^' : 'v'}</span>
            </button>
            {openIndustry ? (
              <div className="filter-body industries-body">
                {categoryMenu.map((category) => (
                  <div key={category.key} className="industry-block">
                    <button
                      type="button"
                      className="industry-head"
                      onClick={() =>
                        setOpenCategory((prev) => (prev === category.key ? '' : category.key))
                      }
                    >
                      <span>{category.label}</span>
                      <span>{openCategory === category.key ? '^' : 'v'}</span>
                    </button>

                    {openCategory === category.key ? (
                      <div className="industry-submenu">
                        {category.subcategories.map((subcategory) => (
                          <label key={subcategory} className="check-row compact">
                            <input
                              type="checkbox"
                              checked={selectedSubcategories.includes(subcategory)}
                              onChange={() => toggleSubcategory(subcategory)}
                            />
                            <span>{subcategory}</span>
                            <small>{subcategoryCounts[subcategory] || 0}</small>
                          </label>
                        ))}
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="filter-group">
            <button type="button" className="filter-head" onClick={() => setOpenCatalog((prev) => !prev)}>
              <span>Catalog size</span>
              <span>{openCatalog ? '^' : 'v'}</span>
            </button>
            {openCatalog ? (
              <div className="filter-body">
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={selectedCatalogSizes.small}
                    onChange={() =>
                      setSelectedCatalogSizes((prev) => ({ ...prev, small: !prev.small }))
                    }
                  />
                  <span>1-9 products</span>
                  <small>{catalogCounts.small}</small>
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={selectedCatalogSizes.medium}
                    onChange={() =>
                      setSelectedCatalogSizes((prev) => ({ ...prev, medium: !prev.medium }))
                    }
                  />
                  <span>10-199 products</span>
                  <small>{catalogCounts.medium}</small>
                </label>
                <label className="check-row">
                  <input
                    type="checkbox"
                    checked={selectedCatalogSizes.large}
                    onChange={() =>
                      setSelectedCatalogSizes((prev) => ({ ...prev, large: !prev.large }))
                    }
                  />
                  <span>200+ products</span>
                  <small>{catalogCounts.large}</small>
                </label>
              </div>
            ) : null}
          </div>

          <div className="filter-group">
            <button
              type="button"
              className="filter-head"
              onClick={() => setOpenFeatures((prev) => !prev)}
            >
              <span>Features</span>
              <span>{openFeatures ? '^' : 'v'}</span>
            </button>
            {openFeatures ? (
              <div className="filter-body">
                {featureOptions.map((feature) => (
                  <label key={feature} className="check-row compact">
                    <input
                      type="checkbox"
                      checked={selectedFeatures.includes(feature)}
                      onChange={() => toggleFeature(feature)}
                    />
                    <span>{feature}</span>
                    <small>{featureCounts[feature] || 0}</small>
                  </label>
                ))}
              </div>
            ) : null}
          </div>

          <div className="sidebar-media-stack" aria-label="Publicidad y productos destacados">
            {sidebarAds.map((ad) => (
              <Link key={ad.id} to={ad.href} className="sidebar-ad-card">
                <img src={ad.image} alt={ad.title} loading="lazy" />
                <div className="sidebar-ad-overlay" />
                <div className="sidebar-ad-copy">
                  <p>{ad.badge}</p>
                  <strong>{ad.title}</strong>
                  <span>{ad.subtitle}</span>
                  {ad.sponsored ? <em>Patrocinado</em> : null}
                  <small>{ad.cta}</small>
                </div>
              </Link>
            ))}
          </div>
        </aside>

        <section className="results-area" aria-live="polite">
          <div className="results-toolbar">
            <div className="results-meta">
              <p>
                1-{Math.min(totalVisible, 24)} of {totalVisible} themes
              </p>

              <label className="catalog-search" htmlFor="catalogSearch">
                <span>Buscar</span>
                <input
                  ref={searchRef}
                  id="catalogSearch"
                  type="search"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                  placeholder="Buscar tema, categoria o feature"
                />
              </label>

              {recentSearches.length > 0 ? (
                <div className="recent-searches" aria-label="Ultimas busquedas">
                  {recentSearches.map((term) => (
                    <button
                      key={term}
                      type="button"
                      className="recent-search-chip"
                      onClick={() => applyRecentSearch(term)}
                    >
                      {term}
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <label className="sort-select">
              <span>Ordenar</span>
              <select value={sortBy} onChange={(event) => setSortBy(event.target.value)}>
                <option value="relevant">Mas relevantes</option>
                <option value="price-low">Precio: menor a mayor</option>
                <option value="price-high">Precio: mayor a menor</option>
                <option value="name">Nombre</option>
              </select>
            </label>
          </div>

          {isLoading ? <p className="loader">Cargando productos...</p> : null}
          {!isLoading && contentError ? <p className="feedback error">{contentError}</p> : null}

          <div className="themes-grid">
            {sortedProducts.map((product) => {
              const status = buyNowStatus[product.id] || 'idle'

              return (
                <article key={product.id} className="theme-card">
                  <Link to={`/producto/${product.id}`} className="theme-card-link">
                    <img src={product.image} alt={product.name} loading="lazy" decoding="async" />

                    <div className="theme-meta">
                      <div className="theme-title-row">
                        <h3>{product.name}</h3>
                        <strong>{getPriceLabel(product.price)}</strong>
                      </div>

                      {getProductDiscountPercent(product) > 0 ? (
                        <div className="theme-deal-row">
                          <span className="theme-deal-badge">-{getProductDiscountPercent(product)}%</span>
                          <small>Oferta online de temporada</small>
                          {product.isSponsored ? <em className="theme-sponsored-chip">Patrocinado</em> : null}
                        </div>
                      ) : null}

                      <p>{product.description}</p>

                      <div className="theme-tags">
                        <span>{product.subcategory}</span>
                        <span>{product.category}</span>
                        {(product.features || []).slice(0, 2).map((feature) => (
                          <span key={`${product.id}-${feature}`}>{feature}</span>
                        ))}
                      </div>
                    </div>
                  </Link>

                  <div className="card-actions-row">
                    <button
                      type="button"
                      className="cta-btn primary"
                      onClick={() => handleCardBuyNow(product)}
                      disabled={status === 'loading'}
                    >
                      {status === 'loading' ? text.processing : text.buyNow}
                    </button>

                    <Link to={`/producto/${product.id}`} className="cta-btn secondary">
                      {text.detail}
                    </Link>

                    {isAdmin ? (
                      <Link
                        to={`/admin/configuracion?productId=${product.id}`}
                        className="cta-btn secondary"
                      >
                        {text.edit}
                      </Link>
                    ) : null}
                  </div>

                </article>
              )
            })}
          </div>

          {!isLoading && sortedProducts.length === 0 ? (
            <p className="empty-products">{text.noResults}</p>
          ) : null}

        </section>
      </section>

      <section className="impact-story-section" aria-label={text.impactTitle}>
        <header className="impact-story-head">
          <h2>{text.impactTitle}</h2>
          <p>{text.impactSubtitle}</p>
        </header>

        <div className="impact-story-grid">
          {impactStories.map((story) => (
            <article
              key={story.id}
              className="impact-story-card"
              style={{ backgroundImage: `url(${story.image})` }}
            >
              <div className="impact-story-overlay" />
              <div className="impact-story-content">
                <span>{story.eyebrow}</span>
                <h3>{story.title}</h3>
                <p>{story.description}</p>

                <div className="impact-story-metric">
                  <strong>{story.metric}</strong>
                  <small>{story.metricLabel}</small>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      <footer className="todohn-footer" aria-label="Pie de pagina TodoHonduras">
        <button
          type="button"
          className="todohn-footer-top"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        >
          {text.backToTop}
        </button>

        <div className="todohn-footer-main">
          <section>
            <h3>Conocenos</h3>
            <a href="#">Sobre TodoHonduras</a>
            <a href="#">Trabaja con nosotros</a>
            <a href="#">Prensa y novedades</a>
            <a href="#">Sostenibilidad</a>
            <a href="#">Accesibilidad</a>
            <a href="#">Blog de articulos</a>
          </section>

          <section>
            <h3>Vende con nosotros</h3>
            <a href="#">Crear tienda</a>
            <a href="#">Publicar articulos</a>
            <a href="#">Programa de afiliados</a>
            <a href="#">Centro para marcas</a>
            <a href="#">Soluciones para empresas</a>
            <a href="#">Publicidad TodoHonduras Ads</a>
          </section>

          <section>
            <h3>Pagos y promociones</h3>
            <a href="#">Pagar con PayPal</a>
            <a href="#">Tarjetas y metodos</a>
            <a href="#">Cupones y ofertas</a>
            <a href="#">Gift cards</a>
            <a href="#">Moneda y conversion</a>
            <a href="#">Facturacion</a>
          </section>

          <section>
            <h3>Te ayudamos</h3>
            <a href="#">Tu cuenta</a>
            <a href="#">Tus pedidos</a>
            <a href="#">Envios y politicas</a>
            <a href="#">Cambios y devoluciones</a>
            <a href="#">Seguridad del producto</a>
            <a href="#">Centro de ayuda</a>
          </section>
        </div>

        <div className="todohn-footer-brandbar">
          <strong>TodoHonduras</strong>
          <p>Marketplace de articulos para Honduras y Centroamerica</p>
        </div>

        <div className="todohn-footer-bottom">
          <span>TodoHonduras Music</span>
          <span>TodoHonduras Ads</span>
          <span>TodoHonduras Business</span>
          <span>TodoHonduras Books</span>
          <span>TodoHonduras Prime</span>
          <span>Vender en TodoHonduras</span>
        </div>
      </footer>

      <ToastMessage
        open={toast.open}
        type={toast.type}
        message={toast.message}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
      />
    </main>
  )
}

export default HomeLanding
