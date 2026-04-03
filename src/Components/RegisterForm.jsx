import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { registerSchema, sendAuthRequest } from './authClient'
import { AUTH_SLIDE_INTERVAL_MS, loadAuthMarketingSlides } from './authBackgrounds'
import { useUiLanguage } from './uiLanguage'

const REGISTER_COPY = {
  es: {
    ad: 'Publicidad ventas-edniel',
    eyebrow: 'Registro seguro',
    title: 'Crear cuenta',
    sideText: 'Activa tu espacio de trabajo para administrar productos, clientes y pagos.',
    sideA: 'Acceso inmediato a la tienda y checkout',
    sideB: 'Panel personal con metodos de pago',
    sideC: 'Historial de ordenes y soporte central',
    kicker: 'Comienza en minutos',
    email: 'Correo electronico',
    emailPlaceholder: 'correo@negocio.com',
    password: 'Contrasena',
    passwordPlaceholder: 'Minimo 8 caracteres',
    confirmPassword: 'Confirmar contrasena',
    confirmPasswordPlaceholder: 'Repite tu contrasena',
    loading: 'Creando cuenta...',
    submit: 'Registrarme',
    success: 'Registro exitoso. Redirigiendo a la tienda...',
    networkError: 'Error de red. Intenta nuevamente en unos segundos.',
    already: 'Ya tienes cuenta?',
    signIn: 'Iniciar sesion',
    back: 'Volver al inicio',
  },
  en: {
    ad: 'Ventas-edniel ad',
    eyebrow: 'Secure sign up',
    title: 'Create account',
    sideText: 'Activate your workspace to manage products, customers, and payments.',
    sideA: 'Immediate access to the store and checkout',
    sideB: 'Personal dashboard with payment methods',
    sideC: 'Order history and centralized support',
    kicker: 'Get started in minutes',
    email: 'Email',
    emailPlaceholder: 'email@business.com',
    password: 'Password',
    passwordPlaceholder: 'Minimum 8 characters',
    confirmPassword: 'Confirm password',
    confirmPasswordPlaceholder: 'Repeat your password',
    loading: 'Creating account...',
    submit: 'Sign up',
    success: 'Registration successful. Redirecting to store...',
    networkError: 'Network error. Try again in a few seconds.',
    already: 'Already have an account?',
    signIn: 'Sign in',
    back: 'Back to home',
  },
}

const ISSUE_MAP = {
  'Correo no valido': 'Invalid email',
  'La contrasena debe tener al menos 8 caracteres': 'Password must be at least 8 characters',
  'Incluye una letra mayuscula': 'Include at least one uppercase letter',
  'Incluye una letra minuscula': 'Include at least one lowercase letter',
  'Incluye al menos un numero': 'Include at least one number',
  'Debes confirmar la contrasena': 'You must confirm your password',
  'Las contrasenas no coinciden': 'Passwords do not match',
}

const getFieldErrors = (issues, language) => {
  const nextErrors = {}

  for (const issue of issues) {
    const key = issue.path[0]

    if (typeof key === 'string' && !nextErrors[key]) {
      nextErrors[key] = language === 'en' ? ISSUE_MAP[issue.message] || issue.message : issue.message
    }
  }

  return nextErrors
}

function RegisterForm() {
  const { language } = useUiLanguage()
  const text = REGISTER_COPY[language] || REGISTER_COPY.es
  const navigate = useNavigate()
  const [formData, setFormData] = useState({
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errors, setErrors] = useState({})
  const [status, setStatus] = useState('idle')
  const [message, setMessage] = useState('')
  const [backgroundIndex, setBackgroundIndex] = useState(0)
  const [backgroundSlides, setBackgroundSlides] = useState([])

  const activeSlide =
    backgroundSlides.length > 0 ? backgroundSlides[backgroundIndex % backgroundSlides.length] : null

  useEffect(() => {
    let mounted = true

    const loadSlides = async () => {
      const slides = await loadAuthMarketingSlides()

      if (!mounted) {
        return
      }

      setBackgroundSlides(slides)
      setBackgroundIndex(0)
    }

    loadSlides()

    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (backgroundSlides.length <= 1) {
      return undefined
    }

    const timer = setInterval(() => {
      setBackgroundIndex((prev) => (prev + 1) % backgroundSlides.length)
    }, AUTH_SLIDE_INTERVAL_MS)

    return () => {
      clearInterval(timer)
    }
  }, [backgroundSlides])

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))

    if (errors[name]) {
      setErrors((prev) => ({ ...prev, [name]: undefined }))
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()
    setStatus('loading')
    setMessage('')

    const parsed = registerSchema.safeParse(formData)

    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error.issues, language))
      setStatus('error')
      return
    }

    try {
      await sendAuthRequest({
        email: parsed.data.email,
        password: parsed.data.password,
        action: 'register',
      })

      setStatus('success')
      setMessage(text.success)
      setFormData({ email: '', password: '', confirmPassword: '' })

      setTimeout(() => navigate('/tienda'), 1200)
    } catch (error) {
      setStatus('error')
      setMessage(error.message || text.networkError)
    }
  }

  return (
    <main className="auth-screen">
      <div
        key={`register-bg-${backgroundIndex}`}
        className="auth-bg-carousel"
        style={{ backgroundImage: activeSlide ? `url(${activeSlide.image})` : 'none' }}
        aria-hidden="true"
      />
      <div className="auth-bg-overlay" aria-hidden="true" />
      {activeSlide ? (
        <div className="auth-bg-caption" aria-live="polite">
          <small>{text.ad}</small>
          <p>{activeSlide.title}</p>
          <span>{activeSlide.tagline}</span>
        </div>
      ) : null}

      <section className="auth-shell auth-shell-register">
        <aside className="auth-side">
          <p className="eyebrow">{text.eyebrow}</p>
          <h1>{text.title}</h1>
          <p className="auth-side-text">{text.sideText}</p>
          <ul className="auth-side-list">
            <li>{text.sideA}</li>
            <li>{text.sideB}</li>
            <li>{text.sideC}</li>
          </ul>
        </aside>

        <section className="auth-wrapper">
          <p className="auth-kicker">{text.kicker}</p>
          <form className="auth-form" onSubmit={handleSubmit} noValidate>
            <label htmlFor="email">{text.email}</label>
            <input
              id="email"
              name="email"
              type="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              placeholder={text.emailPlaceholder}
              required
            />
            {errors.email ? <small className="error">{errors.email}</small> : null}

            <label htmlFor="password">{text.password}</label>
            <input
              id="password"
              name="password"
              type="password"
              autoComplete="new-password"
              value={formData.password}
              onChange={handleChange}
              placeholder={text.passwordPlaceholder}
              required
            />
            {errors.password ? <small className="error">{errors.password}</small> : null}

            <label htmlFor="confirmPassword">{text.confirmPassword}</label>
            <input
              id="confirmPassword"
              name="confirmPassword"
              type="password"
              autoComplete="new-password"
              value={formData.confirmPassword}
              onChange={handleChange}
              placeholder={text.confirmPasswordPlaceholder}
              required
            />
            {errors.confirmPassword ? (
              <small className="error">{errors.confirmPassword}</small>
            ) : null}

            <button type="submit" className="submit-btn" disabled={status === 'loading'}>
              {status === 'loading' ? text.loading : text.submit}
            </button>

            {message ? (
              <p className={status === 'success' ? 'feedback success' : 'feedback error'}>
                {message}
              </p>
            ) : null}
          </form>

          <p className="auth-nav-text">
            {text.already} <Link to="/login">{text.signIn}</Link>
          </p>
          <p className="auth-nav-text">
            <Link to="/tienda">{text.back}</Link>
          </p>
        </section>
      </section>
    </main>
  )
}

export default RegisterForm
