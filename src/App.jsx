import { Navigate, Route, Routes } from 'react-router-dom'
import HomeLanding from './Components/HomeLanding'
import AdminConfigPage from './Components/AdminConfigPage'
import CheckoutPage from './Components/CheckoutPage'
import LoginForm from './Components/LoginForm'
import OrdersPage from './Components/OrdersPage'
import PrivacyPage from './Components/PrivacyPage'
import ProductDetailPage from './Components/ProductDetailPage'
import ProtectedRoute from './Components/ProtectedRoute'
import RegisterForm from './Components/RegisterForm'
import SettingsPage from './Components/SettingsPage'
import SupportPage from './Components/SupportPage'
import './App.css'

function App() {
  return (
    <Routes>
      <Route path="/" element={<HomeLanding />} />
      <Route
        path="/tienda"
        element={
          <ProtectedRoute>
            <HomeLanding />
          </ProtectedRoute>
        }
      />
      <Route path="/login" element={<LoginForm />} />
      <Route path="/register" element={<RegisterForm />} />
      <Route
        path="/configuraciones"
        element={
          <ProtectedRoute>
            <SettingsPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/admin/configuracion"
        element={
          <ProtectedRoute>
            <AdminConfigPage />
          </ProtectedRoute>
        }
      />
      <Route path="/privacidad" element={<PrivacyPage />} />
      <Route path="/soporte" element={<SupportPage />} />
      <Route
        path="/producto/:id"
        element={
          <ProtectedRoute>
            <ProductDetailPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/checkout"
        element={
          <ProtectedRoute>
            <CheckoutPage />
          </ProtectedRoute>
        }
      />
      <Route
        path="/ordenes"
        element={
          <ProtectedRoute>
            <OrdersPage />
          </ProtectedRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}

export default App
