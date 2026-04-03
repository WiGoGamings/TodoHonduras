import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { loginSchema, sendAuthRequest } from './authClient'
import { AUTH_SLIDE_INTERVAL_MS, loadAuthMarketingSlides } from './authBackgrounds'
import { useUiLanguage } from './uiLanguage'

const LOGIN_COPY = {
  es: {
    ad: 'Publicidad ventas-edniel',
    title: 'Inicia sesion en tu cuenta',
    subtitle: 'Acceso simple para continuar con tus ventas y pedidos.',
    email: 'Correo electronico',
    emailPlaceholder: 'correo@negocio.com',
    password: 'Contrasena',
    passwordPlaceholder: 'Tu contrasena',
    validating: 'Validando...',
    submit: 'Entrar',
    loginSuccess: 'Inicio de sesion exitoso. Redirigiendo a la tienda...',
    networkError: 'Error de red. Intenta nuevamente en unos segundos.',
    noAccount: 'No tienes cuenta?',
    createAccount: 'Crear cuenta',
    backHome: 'Volver al inicio',
    country: 'Pais',
  },
  en: {
    ad: 'Ventas-edniel ad',
    title: 'Sign in to your account',
    subtitle: 'Simple access to continue with your sales and orders.',
    email: 'Email',
    emailPlaceholder: 'email@business.com',
    password: 'Password',
    passwordPlaceholder: 'Your password',
    validating: 'Validating...',
    submit: 'Sign in',
    loginSuccess: 'Login successful. Redirecting to store...',
    networkError: 'Network error. Try again in a few seconds.',
    noAccount: "Don't have an account?",
    createAccount: 'Create account',
    backHome: 'Back to home',
    country: 'Country',
  },
}

const ISSUE_MAP = {
  'Correo no valido': 'Invalid email',
  'La contrasena debe tener al menos 8 caracteres': 'Password must be at least 8 characters',
  'Incluye una letra mayuscula': 'Include at least one uppercase letter',
  'Incluye una letra minuscula': 'Include at least one lowercase letter',
  'Incluye al menos un numero': 'Include at least one number',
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

function LoginForm() {
  const { language } = useUiLanguage()
  const text = LOGIN_COPY[language] || LOGIN_COPY.es
  const navigate = useNavigate()
  const location = useLocation()
  const [formData, setFormData] = useState({ email: '', password: '' })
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

    const parsed = loginSchema.safeParse(formData)

    if (!parsed.success) {
      setErrors(getFieldErrors(parsed.error.issues, language))
      setStatus('error')
      return
    }

    try {
      await sendAuthRequest({
        email: parsed.data.email,
        password: parsed.data.password,
        action: 'login',
      })

      setStatus('success')
      setMessage(text.loginSuccess)
      setFormData((prev) => ({ ...prev, password: '' }))

      const redirectTarget =
        typeof location.state?.from === 'string' ? location.state.from : '/tienda'

      setTimeout(() => navigate(redirectTarget, { replace: true }), 350)
    } catch (error) {
      setStatus('error')
      setMessage(error.message || text.networkError)
    }
  }

  return (
    <main className="auth-screen auth-screen-minimal">
      <div
        key={`login-bg-${backgroundIndex}`}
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

      <section className="auth-shell auth-shell-minimal auth-shell-login">
        <header className="auth-simple-head">
          <div className="auth-simple-logo" aria-hidden="true">TH</div>
          <h1>{text.title}</h1>
          <p>{text.subtitle}</p>
        </header>

        <section className="auth-wrapper auth-wrapper-minimal">
          <form className="auth-form auth-form-minimal" onSubmit={handleSubmit} noValidate>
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
              autoComplete="current-password"
              value={formData.password}
              onChange={handleChange}
              placeholder={text.passwordPlaceholder}
              required
            />
            {errors.password ? <small className="error">{errors.password}</small> : null}

            <button type="submit" className="submit-btn" disabled={status === 'loading'}>
              {status === 'loading' ? text.validating : text.submit}
            </button>

            {message ? (
              <p className={status === 'success' ? 'feedback success' : 'feedback error'}>
                {message}
              </p>
            ) : null}
          </form>
        </section>

        <footer className="auth-simple-footer">
          <p className="auth-nav-text">
            {text.noAccount} <Link to="/register">{text.createAccount}</Link>
          </p>
          <p className="auth-nav-text">
            <Link to="/">{text.backHome}</Link>
          </p>

          <label className="auth-country-select" htmlFor="login-country">
            <select id="login-country" defaultValue="Honduras" aria-label={text.country}>
              <option>Honduras</option>
              <option>United States</option>
              <option>Mexico</option>
              <option>Guatemala</option>
            </select>
          </label>
        </footer>
      </section>
    </main>
  )
}

export default LoginForm
