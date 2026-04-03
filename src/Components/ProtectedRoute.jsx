import { useEffect, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { getCurrentUser } from './authClient'

function ProtectedRoute({ children }) {
  const location = useLocation()
  const [status, setStatus] = useState('loading')

  useEffect(() => {
    let active = true

    const validateSession = async () => {
      const user = await getCurrentUser()

      if (!active) {
        return
      }

      setStatus(user ? 'authenticated' : 'unauthenticated')
    }

    validateSession()

    return () => {
      active = false
    }
  }, [])

  if (status === 'loading') {
    return (
      <main className="auth-screen">
        <section className="auth-wrapper">
          <p className="loader">Verificando sesion...</p>
        </section>
      </main>
    )
  }

  if (status !== 'authenticated') {
    return (
      <Navigate
        to="/login"
        replace
        state={{ from: `${location.pathname}${location.search}${location.hash}` }}
      />
    )
  }

  return children
}

export default ProtectedRoute
