import { Link } from 'react-router-dom'
import { useUiLanguage } from './uiLanguage'

const COPY = {
  es: {
    title: 'Soporte',
    body: 'Centro de ayuda para dudas de login, pagos, productos y administracion de tu tienda digital.',
    back: 'Volver al inicio',
  },
  en: {
    title: 'Support',
    body: 'Help center for login, payments, products, and your digital store administration.',
    back: 'Back to home',
  },
}

function SupportPage() {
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

export default SupportPage
