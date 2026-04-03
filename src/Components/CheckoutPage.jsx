import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { getCurrentUser, logoutRequest } from './authClient'
import NavigationMenu from './NavigationMenu'
import { payRequest } from './orderClient'
import { clearCheckoutDraft, readCheckoutDraft } from './checkoutSession'
import { fetchProducts } from './productClient'
import { fetchMyProfile } from './profileClient'
import ToastMessage from './ToastMessage'
import { useUiLanguage } from './uiLanguage'

const CART_KEY = 'ventas-edniel:cart'

const CHECKOUT_COPY = {
  es: {
    fullNameError: 'Ingresa nombre y apellido',
    emailError: 'Correo de facturacion no valido',
    termsError: 'Debes aceptar los terminos de pago',
    cardNumberError: 'Numero de tarjeta invalido',
    cardExpiryError: 'Fecha invalida (MM/AA)',
    cardCvvError: 'CVV invalido',
    transferError: 'Referencia de transferencia invalida',
    paypalError: 'Correo de PayPal invalido',
    readyToPay: 'Panel de pago listo. Completa tus datos y confirma la compra.',
    logoutError: 'No se pudo cerrar sesion',
    emptyPayError: 'No hay productos para pagar.',
    invalidFormError: 'Completa correctamente los campos de pago.',
    paymentSuccess: 'Pago completado exitosamente.',
    paymentError: 'No se pudo procesar el pago.',
    free: 'Gratis',
    paymentSystem: 'Sistema de pago',
    checkoutPanel: 'Panel de checkout',
    checkoutDesc: 'Confirma tu metodo de pago y finaliza la orden en segundos.',
    fullName: 'Nombre completo',
    fullNamePlaceholder: 'Juan Perez',
    billingEmail: 'Correo de facturacion',
    billingEmailPlaceholder: 'correo@tienda.com',
    method: 'Metodo',
    card: 'Tarjeta',
    transfer: 'Transferencia',
    savedMethod: 'Metodo guardado',
    selectSaved: 'Selecciona uno guardado',
    defaultTag: 'Predeterminado',
    savedHint: 'Si es tarjeta, completa numero, vencimiento y CVV para confirmar el pago.',
    selectedCard: 'Tarjeta seleccionada',
    cardNumber: 'Numero de tarjeta',
    expiry: 'Vencimiento',
    cvv: 'CVV',
    transferReference: 'Referencia de transferencia',
    paypalEmail: 'Correo de PayPal',
    paypalHint: 'Al confirmar, seras redirigido a PayPal para iniciar sesion o registrarte y pagar el monto total.',
    terms: 'Acepto los terminos de compra y politica de reembolso.',
    securePayment: 'Pago seguro',
    secureDesc: 'La transaccion se procesa sobre conexion cifrada y sesion autenticada.',
    keepShopping: 'Seguir comprando',
    goPaypal: 'Ir a PayPal',
    processingPay: 'Procesando pago...',
    payNow: 'Pagar ahora',
    backToStore: 'Volver a la tienda',
    summary: 'Resumen',
    checkoutEmpty: 'No hay productos en el checkout.',
    quantity: 'Cantidad',
    total: 'Total',
    productFallback: 'Producto',
  },
  en: {
    fullNameError: 'Enter first and last name',
    emailError: 'Invalid billing email',
    termsError: 'You must accept payment terms',
    cardNumberError: 'Invalid card number',
    cardExpiryError: 'Invalid date (MM/YY)',
    cardCvvError: 'Invalid CVV',
    transferError: 'Invalid transfer reference',
    paypalError: 'Invalid PayPal email',
    readyToPay: 'Payment panel ready. Complete your details and confirm purchase.',
    logoutError: 'Unable to log out',
    emptyPayError: 'No products to pay for.',
    invalidFormError: 'Complete all payment fields correctly.',
    paymentSuccess: 'Payment completed successfully.',
    paymentError: 'Unable to process payment.',
    free: 'Free',
    paymentSystem: 'Payment system',
    checkoutPanel: 'Checkout panel',
    checkoutDesc: 'Confirm your payment method and place the order in seconds.',
    fullName: 'Full name',
    fullNamePlaceholder: 'John Doe',
    billingEmail: 'Billing email',
    billingEmailPlaceholder: 'mail@store.com',
    method: 'Method',
    card: 'Card',
    transfer: 'Transfer',
    savedMethod: 'Saved method',
    selectSaved: 'Select a saved one',
    defaultTag: 'Default',
    savedHint: 'If card is selected, complete number, expiration, and CVV to confirm payment.',
    selectedCard: 'Selected card',
    cardNumber: 'Card number',
    expiry: 'Expiry',
    cvv: 'CVV',
    transferReference: 'Transfer reference',
    paypalEmail: 'PayPal email',
    paypalHint: 'After confirmation, you will be redirected to PayPal to sign in or register and pay the total amount.',
    terms: 'I accept purchase terms and refund policy.',
    securePayment: 'Secure payment',
    secureDesc: 'Transaction is processed through encrypted connection and authenticated session.',
    keepShopping: 'Keep shopping',
    goPaypal: 'Go to PayPal',
    processingPay: 'Processing payment...',
    payNow: 'Pay now',
    backToStore: 'Back to store',
    summary: 'Summary',
    checkoutEmpty: 'No products in checkout.',
    quantity: 'Quantity',
    total: 'Total',
    productFallback: 'Product',
  },
}

const buildSchemas = (text) => ({
  billingSchema: z.object({
    fullName: z.string().trim().min(3, text.fullNameError),
    email: z.string().trim().email(text.emailError),
    termsAccepted: z.literal(true, {
      errorMap: () => ({ message: text.termsError }),
    }),
  }),
  cardSchema: z.object({
    cardNumber: z.string().regex(/^\d{16}$/, text.cardNumberError),
    cardExpiry: z.string().regex(/^(0[1-9]|1[0-2])\/\d{2}$/, text.cardExpiryError),
    cardCvv: z.string().regex(/^\d{3,4}$/, text.cardCvvError),
  }),
  transferSchema: z.object({
    transferReference: z.string().trim().min(6, text.transferError),
  }),
  paypalSchema: z.object({
    paypalEmail: z.string().trim().email(text.paypalError),
  }),
})

const normalizeCard = (value) => value.replace(/\D/g, '').slice(0, 16)
const normalizeCvv = (value) => value.replace(/\D/g, '').slice(0, 4)
const PAYPAL_ME_URL = String(import.meta.env.VITE_PAYPAL_ME_URL || '').trim()

const formatCard = (digits) => digits.replace(/(.{4})/g, '$1 ').trim()

const formatExpiry = (value) => {
  const digits = value.replace(/\D/g, '').slice(0, 4)

  if (digits.length <= 2) {
    return digits
  }

  return `${digits.slice(0, 2)}/${digits.slice(2)}`
}

function CheckoutPage() {
  const { language } = useUiLanguage()
  const text = CHECKOUT_COPY[language] || CHECKOUT_COPY.es
  const { billingSchema, cardSchema, transferSchema, paypalSchema } = useMemo(
    () => buildSchemas(text),
    [text],
  )
  const navigate = useNavigate()
  const location = useLocation()
  const [currentUser, setCurrentUser] = useState(null)
  const [draftItems, setDraftItems] = useState([])
  const [productsMap, setProductsMap] = useState({})
  const [isPaying, setIsPaying] = useState(false)
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' })
  const [paymentMethod, setPaymentMethod] = useState('card')
  const [savedMethods, setSavedMethods] = useState([])
  const [selectedMethodId, setSelectedMethodId] = useState('')
  const [formData, setFormData] = useState({
    fullName: '',
    email: '',
    cardNumber: '',
    cardExpiry: '',
    cardCvv: '',
    transferReference: '',
    paypalEmail: '',
    termsAccepted: false,
  })
  const [fieldErrors, setFieldErrors] = useState({})

  const applySavedMethod = (method) => {
    if (!method) {
      return
    }

    const walletProvider = String(method.walletProvider || '').toLowerCase()
    const nextMethod =
      method.methodType === 'wallet'
        ? walletProvider === 'paypal'
          ? 'paypal'
          : 'transfer'
        : method.methodType || 'card'

    setPaymentMethod(nextMethod)
    setSelectedMethodId(String(method.id || ''))

    setFormData((prev) => ({
      ...prev,
      fullName: prev.fullName || method.holderName || '',
      paypalEmail:
        method.methodType === 'wallet' && walletProvider === 'paypal'
          ? String(method.walletAccount || '')
          : prev.paypalEmail,
      transferReference:
        method.methodType === 'transfer' ? (method.walletAccount || prev.transferReference) : prev.transferReference,
    }))
  }

  const buildPayPalCheckoutUrl = () => {
    const amount = Number(total || 0).toFixed(2)

    if (PAYPAL_ME_URL) {
      const cleanBase = PAYPAL_ME_URL.endsWith('/') ? PAYPAL_ME_URL.slice(0, -1) : PAYPAL_ME_URL
      return `${cleanBase}/${amount}`
    }

    return 'https://www.paypal.com/signin'
  }

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      const user = await getCurrentUser()

      if (active) {
        setCurrentUser(user)

        if (user?.email) {
          setFormData((prev) => ({ ...prev, email: user.email }))
        }
      }

      if (!user) {
        return
      }

      try {
        const payload = await fetchMyProfile()

        if (!active) {
          return
        }

        const methods = Array.isArray(payload?.paymentMethods) ? payload.paymentMethods : []
        setSavedMethods(methods)

        const defaultMethod = methods.find((item) => item.isDefault) || methods[0]

        if (defaultMethod) {
          applySavedMethod(defaultMethod)
        }
      } catch {
        if (active) {
          setSavedMethods([])
        }
      }
    }

    loadSession()

    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    setDraftItems(readCheckoutDraft())
  }, [])

  useEffect(() => {
    if (location.state?.effect === 'pay') {
      setToast({
        open: true,
        message: text.readyToPay,
        type: 'success',
      })

      navigate(location.pathname, { replace: true, state: null })
    }
  }, [location.pathname, location.state, navigate, text.readyToPay])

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

  const detailItems = useMemo(
    () =>
      draftItems.map((item) => {
        const product = productsMap[item.productId]

        return {
          ...item,
          name: product?.name || `${text.productFallback} ${item.productId}`,
          image: product?.image || '',
          subtotal: item.unitPrice * item.quantity,
        }
      }),
    [draftItems, productsMap, text.productFallback],
  )

  const total = useMemo(
    () => detailItems.reduce((acc, item) => acc + item.subtotal, 0),
    [detailItems],
  )

  const selectedSavedMethod = useMemo(
    () => savedMethods.find((item) => String(item.id) === String(selectedMethodId)) || null,
    [savedMethods, selectedMethodId],
  )

  const handleLogout = async () => {
    try {
      await logoutRequest()
      setCurrentUser(null)
      navigate('/login', { replace: true })
    } catch {
      setToast({ open: true, message: text.logoutError, type: 'error' })
    }
  }

  const handlePay = async () => {
    if (detailItems.length === 0 || isPaying) {
      setToast({ open: true, message: text.emptyPayError, type: 'error' })
      return
    }

    const nextErrors = {}
    const billingValidation = billingSchema.safeParse({
      fullName: formData.fullName,
      email: formData.email,
      termsAccepted: formData.termsAccepted,
    })

    if (!billingValidation.success) {
      for (const issue of billingValidation.error.issues) {
        const key = issue.path[0]

        if (typeof key === 'string' && !nextErrors[key]) {
          nextErrors[key] = issue.message
        }
      }
    }

    if (paymentMethod === 'card') {
      const cardValidation = cardSchema.safeParse({
        cardNumber: normalizeCard(formData.cardNumber),
        cardExpiry: formData.cardExpiry,
        cardCvv: formData.cardCvv,
      })

      if (!cardValidation.success) {
        for (const issue of cardValidation.error.issues) {
          const key = issue.path[0]

          if (typeof key === 'string' && !nextErrors[key]) {
            nextErrors[key] = issue.message
          }
        }
      }
    }

    if (paymentMethod === 'transfer') {
      const transferValidation = transferSchema.safeParse({
        transferReference: formData.transferReference,
      })

      if (!transferValidation.success) {
        for (const issue of transferValidation.error.issues) {
          const key = issue.path[0]

          if (typeof key === 'string' && !nextErrors[key]) {
            nextErrors[key] = issue.message
          }
        }
      }
    }

    if (paymentMethod === 'paypal') {
      const paypalValidation = paypalSchema.safeParse({
        paypalEmail: formData.paypalEmail,
      })

      if (!paypalValidation.success) {
        for (const issue of paypalValidation.error.issues) {
          const key = issue.path[0]

          if (typeof key === 'string' && !nextErrors[key]) {
            nextErrors[key] = issue.message
          }
        }
      }
    }

    setFieldErrors(nextErrors)

    if (Object.keys(nextErrors).length > 0) {
      setToast({
        open: true,
        message: text.invalidFormError,
        type: 'error',
      })
      return
    }

    if (paymentMethod === 'paypal') {
      const paypalUrl = buildPayPalCheckoutUrl()
      window.location.assign(paypalUrl)
      return
    }

    setIsPaying(true)

    try {
      const paymentPayload =
        paymentMethod === 'card'
          ? {
              method: 'card',
              holderName: formData.fullName,
              cardNumber: normalizeCard(formData.cardNumber),
              cardExpiry: formData.cardExpiry,
              cardCvv: formData.cardCvv,
            }
          : paymentMethod === 'transfer'
            ? {
                method: 'transfer',
                holderName: formData.fullName,
                transferReference: formData.transferReference.trim(),
              }
            : {
                method: 'wallet',
                holderName: formData.fullName,
                walletProvider: 'PayPal',
                walletAccount: formData.paypalEmail.trim(),
              }

      await payRequest(
        detailItems.map((item) => ({
          productId: item.productId,
          quantity: item.quantity,
          unitPrice: item.unitPrice,
        })),
        paymentPayload,
        {
          fullName: formData.fullName.trim(),
          email: formData.email.trim().toLowerCase(),
        },
      )

      clearCheckoutDraft()
      localStorage.setItem(CART_KEY, JSON.stringify([]))
      window.dispatchEvent(new Event('storage'))
      setToast({ open: true, message: text.paymentSuccess, type: 'success' })

      window.setTimeout(() => {
        navigate('/tienda', { replace: true })
      }, 700)
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/checkout' } })
        return
      }

      setToast({
        open: true,
        message: error.message || text.paymentError,
        type: 'error',
      })
    } finally {
      setIsPaying(false)
    }
  }

  const formatPrice = (value) => (value <= 0 ? text.free : `$${value.toFixed(2)} USD`)

  const handleInputChange = (event) => {
    const { name, value, type, checked } = event.target

    setFormData((prev) => {
      if (name === 'cardNumber') {
        return { ...prev, cardNumber: formatCard(normalizeCard(value)) }
      }

      if (name === 'cardExpiry') {
        return { ...prev, cardExpiry: formatExpiry(value) }
      }

      if (name === 'cardCvv') {
        return { ...prev, cardCvv: normalizeCvv(value) }
      }

      if (name === 'paypalEmail') {
        return { ...prev, paypalEmail: value }
      }

      if (type === 'checkbox') {
        return { ...prev, [name]: checked }
      }

      return { ...prev, [name]: value }
    })

    if (fieldErrors[name]) {
      setFieldErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  return (
    <main className="market-shell">
      <NavigationMenu currentUser={currentUser} onLogout={handleLogout} />

      <section className="checkout-shell">
        <article className="checkout-panel payment">
          <p className="eyebrow">{text.paymentSystem}</p>
          <h1>{text.checkoutPanel}</h1>
          <p>{text.checkoutDesc}</p>

          <div className="checkout-form-grid">
            <label className="sort-select" htmlFor="fullName">
              <span>{text.fullName}</span>
              <input
                id="fullName"
                name="fullName"
                value={formData.fullName}
                onChange={handleInputChange}
                placeholder={text.fullNamePlaceholder}
                className="checkout-input"
              />
              {fieldErrors.fullName ? <small className="error">{fieldErrors.fullName}</small> : null}
            </label>

            <label className="sort-select" htmlFor="billingEmail">
              <span>{text.billingEmail}</span>
              <input
                id="billingEmail"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                placeholder={text.billingEmailPlaceholder}
                className="checkout-input"
              />
              {fieldErrors.email ? <small className="error">{fieldErrors.email}</small> : null}
            </label>

            <label className="sort-select" htmlFor="paymentMethod">
              <span>{text.method}</span>
              <select
                id="paymentMethod"
                value={paymentMethod}
                onChange={(event) => {
                  setPaymentMethod(event.target.value)
                  setSelectedMethodId('')
                }}
              >
                <option value="card">{text.card}</option>
                <option value="transfer">{text.transfer}</option>
                <option value="paypal">PayPal</option>
              </select>
            </label>

            {savedMethods.length > 0 ? (
              <label className="sort-select" htmlFor="savedMethod">
                <span>{text.savedMethod}</span>
                <select
                  id="savedMethod"
                  value={selectedMethodId}
                  onChange={(event) => {
                    const nextId = event.target.value
                    setSelectedMethodId(nextId)

                    const selected = savedMethods.find((item) => String(item.id) === String(nextId))

                    if (selected) {
                      applySavedMethod(selected)
                    }
                  }}
                >
                  <option value="">{text.selectSaved}</option>
                  {savedMethods.map((method) => (
                    <option key={method.id} value={String(method.id)}>
                      {method.label}
                      {method.isDefault ? ` (${text.defaultTag})` : ''}
                    </option>
                  ))}
                </select>
                <small className="checkout-saved-hint">
                  {text.savedHint}
                </small>
              </label>
            ) : null}

            {paymentMethod === 'card' && selectedSavedMethod?.methodType === 'card' ? (
              <p className="checkout-card-preview">
                {text.selectedCard}: <strong>{selectedSavedMethod.cardBrand || text.card}</strong>{' '}
                <strong>**** {selectedSavedMethod.cardLast4 || '----'}</strong>
              </p>
            ) : null}

            {paymentMethod === 'card' ? (
              <>
                <label className="sort-select" htmlFor="cardNumber">
                  <span>{text.cardNumber}</span>
                  <input
                    id="cardNumber"
                    name="cardNumber"
                    value={formData.cardNumber}
                    onChange={handleInputChange}
                    placeholder="4242 4242 4242 4242"
                    className="checkout-input"
                    inputMode="numeric"
                  />
                  {fieldErrors.cardNumber ? <small className="error">{fieldErrors.cardNumber}</small> : null}
                </label>

                <div className="checkout-mini-grid">
                  <label className="sort-select" htmlFor="cardExpiry">
                    <span>{text.expiry}</span>
                    <input
                      id="cardExpiry"
                      name="cardExpiry"
                      value={formData.cardExpiry}
                      onChange={handleInputChange}
                      placeholder="MM/AA"
                      className="checkout-input"
                      inputMode="numeric"
                    />
                    {fieldErrors.cardExpiry ? <small className="error">{fieldErrors.cardExpiry}</small> : null}
                  </label>

                  <label className="sort-select" htmlFor="cardCvv">
                    <span>CVV</span>
                    <input
                      id="cardCvv"
                      name="cardCvv"
                      value={formData.cardCvv}
                      onChange={handleInputChange}
                      placeholder="123"
                      className="checkout-input"
                      inputMode="numeric"
                    />
                    {fieldErrors.cardCvv ? <small className="error">{fieldErrors.cardCvv}</small> : null}
                  </label>
                </div>
              </>
            ) : null}

            {paymentMethod === 'transfer' ? (
              <label className="sort-select" htmlFor="transferReference">
                <span>{text.transferReference}</span>
                <input
                  id="transferReference"
                  name="transferReference"
                  value={formData.transferReference}
                  onChange={handleInputChange}
                  placeholder="TRX-2026-001"
                  className="checkout-input"
                />
                {fieldErrors.transferReference ? (
                  <small className="error">{fieldErrors.transferReference}</small>
                ) : null}
              </label>
            ) : null}

            {paymentMethod === 'paypal' ? (
              <label className="sort-select" htmlFor="paypalEmail">
                <span>{text.paypalEmail}</span>
                <input
                  id="paypalEmail"
                  name="paypalEmail"
                  value={formData.paypalEmail}
                  onChange={handleInputChange}
                  placeholder="correo@paypal.com"
                  className="checkout-input"
                />
                {fieldErrors.paypalEmail ? <small className="error">{fieldErrors.paypalEmail}</small> : null}
                <small className="checkout-saved-hint">
                  {text.paypalHint}
                </small>
              </label>
            ) : null}

            <label className="checkout-terms">
              <input
                type="checkbox"
                name="termsAccepted"
                checked={formData.termsAccepted}
                onChange={handleInputChange}
              />
              <span>{text.terms}</span>
            </label>
            {fieldErrors.termsAccepted ? (
              <small className="error">{fieldErrors.termsAccepted}</small>
            ) : null}

            <div className="checkout-secure-note">
              <strong>{text.securePayment}</strong>
              <span>{text.secureDesc}</span>
            </div>
          </div>

          <div className="checkout-actions">
            <button type="button" className="cta-btn secondary" onClick={() => navigate('/tienda')}>
              {text.keepShopping}
            </button>
            <button type="button" className="cta-btn primary" onClick={handlePay}>
              {paymentMethod === 'paypal'
                ? text.goPaypal
                : isPaying
                  ? text.processingPay
                  : text.payNow}
            </button>
          </div>

          <p className="auth-nav-text">
            <Link to="/tienda">{text.backToStore}</Link>
          </p>
        </article>

        <article className="checkout-panel summary">
          <h2>{text.summary}</h2>

          {detailItems.length === 0 ? (
            <p className="cart-empty">{text.checkoutEmpty}</p>
          ) : (
            <div className="cart-items">
              {detailItems.map((item) => (
                <div key={`${item.productId}-${item.quantity}`} className="cart-item-row">
                  {item.image ? <img src={item.image} alt={item.name} loading="lazy" /> : null}
                  <div className="cart-item-content">
                    <p>{item.name}</p>
                    <small>{text.quantity}: {item.quantity}</small>
                  </div>
                  <strong>{formatPrice(item.subtotal)}</strong>
                </div>
              ))}
            </div>
          )}

          <p className="checkout-total">
            {text.total}: <strong>{formatPrice(total)}</strong>
          </p>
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

export default CheckoutPage
