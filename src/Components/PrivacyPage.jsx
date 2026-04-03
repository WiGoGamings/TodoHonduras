import { Link } from 'react-router-dom'
import { useUiLanguage } from './uiLanguage'

const COPY = {
  es: {
    title: 'Privacidad',
    body: 'Esta seccion mostrara politicas de tratamiento de datos, uso de cookies, y detalles de proteccion de informacion de clientes.',
    back: 'Volver al inicio',
  },
  en: {
    title: 'Privacy',
    body: 'This section will show data handling policies, cookie usage, and customer information protection details.',
    back: 'Back to home',
  },
}

function PrivacyPage() {
  const { language } = useUiLanguage()
  const text = COPY[language] || COPY.es

  return (
    <main className="simple-page">
      <section className="simple-card">
        <h1>{text.title}</h1>
        <p>{text.body}</p>
        <Link to="/" className="cta-btn secondary">
          {text.back}
        </Link>
      </section>
    </main>
  )
}

export default PrivacyPage
