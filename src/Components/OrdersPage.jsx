import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutRequest } from './authClient'
import NavigationMenu from './NavigationMenu'
import { listMyOrdersRequest } from './orderClient'
import { fetchProducts } from './productClient'
import ToastMessage from './ToastMessage'
import { useUiLanguage } from './uiLanguage'

const ORDERS_COPY = {
  es: {
    logoutError: 'No se pudo cerrar sesion',
    free: 'Gratis',
    paidStatus: 'Pagada',
    checkoutStatus: 'Checkout',
    preparing: 'Preparando paquete',
    pickedUp: 'Recolectado',
    inTransit: 'En camino',
    outForDelivery: 'En reparto',
    delivered: 'Entregado',
    pendingPayment: 'Pago pendiente',
    pending: 'Pendiente',
    deliveryPending: 'Fecha de entrega por confirmar',
    arrivesToday: 'Llega hoy antes de las',
    arrivesTomorrow: 'Llega manana antes de las',
    arrivesOn: 'Llega el',
    history: 'Historial',
    title: 'Mis ordenes',
    subtitle: 'Consulta pagos, checkouts y detalle de productos comprados.',
    totalOrders: 'Total ordenes',
    paidOrders: 'Pagadas',
    amount: 'Monto acumulado',
    status: 'Estado',
    all: 'Todos',
    results: 'resultados',
    loading: 'Cargando ordenes...',
    empty: 'No hay ordenes para este filtro.',
    productFallback: 'Producto',
    purchaseStatus: 'Estado de compra',
    tracking: 'Seguimiento',
    trackingSource: 'Fuente de rastreo',
    liveCarrier: 'Live carrier',
    simulated: 'Simulado',
    currentLocation: 'Ubicacion actual',
    noUpdate: 'Sin actualizacion',
    eta: 'ETA',
    toDefine: 'Por definir',
    scheduled: 'Programado',
    shippedBy: 'Enviado con',
    pendingCarrier: 'Transportadora pendiente',
    trackingId: 'Tracking ID',
    package: 'Paquete',
    noDimensions: 'Sin dimensiones',
    viewProduct: 'Ver producto',
  },
  en: {
    logoutError: 'Unable to log out',
    free: 'Free',
    paidStatus: 'Paid',
    checkoutStatus: 'Checkout',
    preparing: 'Preparing package',
    pickedUp: 'Picked up',
    inTransit: 'In transit',
    outForDelivery: 'Out for delivery',
    delivered: 'Delivered',
    pendingPayment: 'Payment pending',
    pending: 'Pending',
    deliveryPending: 'Delivery date pending confirmation',
    arrivesToday: 'Arrives today before',
    arrivesTomorrow: 'Arrives tomorrow before',
    arrivesOn: 'Arrives on',
    history: 'History',
    title: 'My orders',
    subtitle: 'Review payments, checkouts, and purchased product details.',
    totalOrders: 'Total orders',
    paidOrders: 'Paid',
    amount: 'Total amount',
    status: 'Status',
    all: 'All',
    results: 'results',
    loading: 'Loading orders...',
    empty: 'No orders for this filter.',
    productFallback: 'Product',
    purchaseStatus: 'Purchase status',
    tracking: 'Tracking',
    trackingSource: 'Tracking source',
    liveCarrier: 'Live carrier',
    simulated: 'Simulated',
    currentLocation: 'Current location',
    noUpdate: 'No update',
    eta: 'ETA',
    toDefine: 'To be defined',
    scheduled: 'Scheduled',
    shippedBy: 'Shipped with',
    pendingCarrier: 'Carrier pending',
    trackingId: 'Tracking ID',
    package: 'Package',
    noDimensions: 'No dimensions',
    viewProduct: 'View product',
  },
}

function OrdersPage() {
  const { language } = useUiLanguage()
  const text = ORDERS_COPY[language] || ORDERS_COPY.es
  const navigate = useNavigate()
  const [currentUser, setCurrentUser] = useState(null)
  const [orders, setOrders] = useState([])
  const [productsMap, setProductsMap] = useState({})
  const [statusFilter, setStatusFilter] = useState('all')
  const [isLoading, setIsLoading] = useState(true)
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' })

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

  useEffect(() => {
    let active = true
    let intervalId

    const loadOrders = async () => {
      try {
        setIsLoading(true)
        const data = await listMyOrdersRequest()

        if (active) {
          setOrders(data)
        }
      } catch (error) {
        if (error?.status === 401) {
          navigate('/login', { state: { from: '/ordenes' } })
          return
        }

        if (active) {
          setToast({ open: true, message: error.message, type: 'error' })
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadOrders()
    intervalId = window.setInterval(loadOrders, 15000)

    return () => {
      active = false
      if (intervalId) {
        window.clearInterval(intervalId)
      }
    }
  }, [navigate])

  useEffect(() => {
    let active = true

    const loadProducts = async () => {
      try {
        const data = await fetchProducts()

        if (!active || !Array.isArray(data)) {
          return
        }

        const map = {}

        for (const product of data) {
          if (product?.id) {
            map[product.id] = product
          }
        }

        setProductsMap(map)
      } catch {
        setProductsMap({})
      }
    }

    loadProducts()

    return () => {
      active = false
    }
  }, [])

  const handleLogout = async () => {
    try {
      await logoutRequest()
      setCurrentUser(null)
      navigate('/login', { replace: true })
    } catch {
      setToast({ open: true, message: text.logoutError, type: 'error' })
    }
  }

  const filteredOrders = useMemo(() => {
    if (statusFilter === 'all') {
      return orders
    }

    if (statusFilter === 'paid' || statusFilter === 'checkout') {
      return orders.filter((order) => order.status === statusFilter)
    }

    return orders.filter((order) => order.tracking_status === statusFilter)
  }, [orders, statusFilter])

  const stats = useMemo(() => {
    return orders.reduce(
      (acc, order) => {
        const total = Number(order.total_price) || 0
        acc.total += total

        if (order.status === 'paid') {
          acc.paid += 1
        }

        if (order.status === 'checkout') {
          acc.checkout += 1
        }

        return acc
      },
      { total: 0, paid: 0, checkout: 0 },
    )
  }, [orders])

  const formatPrice = (value) => (value <= 0 ? text.free : `$${value.toFixed(2)} USD`)

  const getStatusLabel = (status) => {
    if (status === 'paid') {
      return text.paidStatus
    }

    if (status === 'checkout') {
      return text.checkoutStatus
    }

    return status
  }

  const getTrackingLabel = (trackingStatus) => {
    if (trackingStatus === 'preparing') return text.preparing
    if (trackingStatus === 'picked-up') return text.pickedUp
    if (trackingStatus === 'in-transit') return text.inTransit
    if (trackingStatus === 'out-for-delivery') return text.outForDelivery
    if (trackingStatus === 'delivered') return text.delivered
    return text.pendingPayment
  }

  const formatDateLabel = (dateString) => {
    if (!dateString) {
      return text.pending
    }

    return new Date(dateString).toLocaleString(language === 'en' ? 'en-US' : 'es-ES', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      hour: '2-digit',
      minute: '2-digit',
    })
  }

  const getArrivalHeadline = (order) => {
    if (order.tracking_status === 'delivered') {
      return text.delivered
    }

    if (!order.estimated_delivery_at) {
      return text.deliveryPending
    }

    const eta = new Date(order.estimated_delivery_at)
    const now = new Date()
    const sameDay = eta.toDateString() === now.toDateString()
    const tomorrowDate = new Date(now)
    tomorrowDate.setDate(now.getDate() + 1)
    const isTomorrow = eta.toDateString() === tomorrowDate.toDateString()
    const hourText = eta.toLocaleTimeString(language === 'en' ? 'en-US' : 'es-ES', { hour: '2-digit', minute: '2-digit' })

    if (sameDay) {
      return `${text.arrivesToday} ${hourText}`
    }

    if (isTomorrow) {
      return `${text.arrivesTomorrow} ${hourText}`
    }

    return `${text.arrivesOn} ${eta.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', { day: '2-digit', month: 'long' })}`
  }

  return (
    <main className="market-shell">
      <NavigationMenu currentUser={currentUser} onLogout={handleLogout} />

      <section className="orders-shell">
        <article className="orders-panel header">
          <p className="eyebrow">{text.history}</p>
          <h1>{text.title}</h1>
          <p>{text.subtitle}</p>

          <div className="orders-stats">
            <p>
              <strong>{orders.length}</strong>
              <span>{text.totalOrders}</span>
            </p>
            <p>
              <strong>{stats.paid}</strong>
              <span>{text.paidOrders}</span>
            </p>
            <p>
              <strong>{formatPrice(stats.total)}</strong>
              <span>{text.amount}</span>
            </p>
          </div>
        </article>

        <article className="orders-panel list">
          <div className="orders-toolbar">
            <label className="sort-select" htmlFor="orderStatus">
              <span>{text.status}</span>
              <select
                id="orderStatus"
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
              >
                <option value="all">{text.all}</option>
                <option value="paid">{text.paidOrders}</option>
                <option value="checkout">Checkout</option>
                <option value="preparing">{text.preparing}</option>
                <option value="in-transit">{text.inTransit}</option>
                <option value="out-for-delivery">{text.outForDelivery}</option>
                <option value="delivered">{text.delivered}</option>
              </select>
            </label>

            <p className="orders-count">{filteredOrders.length} {text.results}</p>
          </div>

          {isLoading ? <p className="loader">{text.loading}</p> : null}

          {!isLoading && filteredOrders.length === 0 ? (
            <p className="cart-empty">{text.empty}</p>
          ) : null}

          {!isLoading && filteredOrders.length > 0 ? (
            <div className="orders-list">
              {filteredOrders.map((order) => {
                const product = productsMap[order.product_id]
                const productName = product?.name || `${text.productFallback} ${order.product_id}`
                const image = product?.image || ''
                const detailPath = `/producto/${order.product_id}`

                return (
                  <article key={order.id} className="order-item">
                    <div className="order-item-hero">
                      <div>
                        <p className="tracking-arrival-headline">{getArrivalHeadline(order)}</p>
                        <small className="tracking-arrival-subline">{productName}</small>
                      </div>
                      {image ? <img src={image} alt={productName} loading="lazy" /> : null}
                    </div>

                    <div className="order-item-content">
                      <small>
                        {text.purchaseStatus}: {getStatusLabel(order.status)} | {text.tracking}: {getTrackingLabel(order.tracking_status)}
                      </small>
                      <small>
                        {text.trackingSource}: <strong>{order.tracking_source === 'live' ? text.liveCarrier : text.simulated}</strong>
                      </small>
                      <small>
                        {text.currentLocation}: {order.current_location || text.noUpdate}
                      </small>
                      <small>
                        {text.eta}: {order.estimated_delivery_at ? new Date(order.estimated_delivery_at).toLocaleString(language === 'en' ? 'en-US' : 'es-ES') : text.toDefine}
                      </small>

                      {Array.isArray(order.tracking_events) && order.tracking_events.length > 0 ? (
                        <div className="order-tracking-timeline amazon">
                          {order.tracking_events.map((event) => (
                            <div
                              key={`${order.id}-${event.key}`}
                              className={event.completed ? 'tracking-step done amazon' : 'tracking-step amazon'}
                            >
                              <span className="tracking-dot">{event.completed ? 'check' : ''}</span>
                              <div className="tracking-copy">
                                <p>{event.label}</p>
                                <small>{event.completed ? formatDateLabel(event.occurred_at) : `${text.scheduled}: ${formatDateLabel(event.planned_for)}`}</small>
                                <small>{event.location}</small>
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : null}

                      <div className="tracking-carrier-block">
                        <p>{text.shippedBy} {order.shipping_company || text.pendingCarrier}</p>
                        <small>{text.trackingId}: {order.tracking_code || text.pending}</small>
                        <small>
                          {text.package}: {Number(order.package_weight_kg || 0).toFixed(2)} kg | {order.package_dimensions || text.noDimensions}
                        </small>
                      </div>
                    </div>

                    <div className="order-item-right">
                      <strong>{formatPrice(Number(order.total_price) || 0)}</strong>
                      <small>{new Date(order.created_at).toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES')}</small>
                      <Link to={detailPath} className="top-link">
                        {text.viewProduct}
                      </Link>
                    </div>
                  </article>
                )
              })}
            </div>
          ) : null}
        </article>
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

export default OrdersPage
