import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { getCurrentUser, logoutRequest } from './authClient'
import NavigationMenu from './NavigationMenu'
import {
  createProductRequest,
  deleteProductRequest,
  fetchProducts,
  uploadProductImageRequest,
  updateProductRequest,
} from './productClient'
import {
  getAdminPrivateDashboardRequest,
  listAdminRecentOrdersRequest,
  updateOrderTrackingRequest,
} from './orderClient'
import ToastMessage from './ToastMessage'
import { useUiLanguage } from './uiLanguage'

const ADMIN_COPY = {
  es: {
    loadCatalogError: 'No se pudo cargar el catalogo',
    openPdfError: 'No se pudo abrir la ventana para PDF',
    logoutError: 'No se pudo cerrar sesion',
    uploadSuccess: 'Imagen subida y asignada al articulo.',
    uploadError: 'No se pudo subir la imagen.',
    trackingRequired: 'Completa orderGroupId, empresa y tracking para guardar.',
    trackingSuccess: 'Tracking actualizado. El cliente ya vera la nueva guia en Mis ordenes.',
    trackingError: 'No se pudo actualizar el tracking.',
    createSuccess: 'Producto creado correctamente',
    createError: 'No se pudo crear el producto',
    updateSuccess: 'Producto actualizado',
    updateError: 'No se pudo actualizar',
    deleteSuccess: 'Producto eliminado',
    deleteError: 'No se pudo eliminar',
    noAdminPerms: 'No tienes permisos admin vigentes. Vuelve a iniciar sesion.',
    uploadPerms: 'Tu sesion no tiene permisos admin. Cierra sesion e inicia de nuevo como admin.',
    new: 'Nuevo',
    saving: 'Guardando...',
    create: 'Crear articulo',
    saveChanges: 'Guardar cambios',
    deleting: 'Eliminando...',
    delete: 'Eliminar',
    uploadImage: 'Subir desde este dispositivo',
    uploadingImage: 'Subiendo imagen...',
    saveTracking: 'Guardar tracking',
    savingTracking: 'Guardando tracking...',
    exportCsv: 'Exportar CSV',
    exportPdf: 'Exportar PDF',
    useTracking: 'Usar en tracking',
  },
  en: {
    loadCatalogError: 'Unable to load catalog',
    openPdfError: 'Unable to open PDF window',
    logoutError: 'Unable to log out',
    uploadSuccess: 'Image uploaded and assigned to item.',
    uploadError: 'Unable to upload image.',
    trackingRequired: 'Complete orderGroupId, carrier, and tracking code to save.',
    trackingSuccess: 'Tracking updated. Customer can now see the new tracking in My orders.',
    trackingError: 'Unable to update tracking.',
    createSuccess: 'Product created successfully',
    createError: 'Unable to create product',
    updateSuccess: 'Product updated',
    updateError: 'Unable to update',
    deleteSuccess: 'Product deleted',
    deleteError: 'Unable to delete',
    noAdminPerms: 'You do not have active admin permissions. Please sign in again.',
    uploadPerms: 'Your session does not have admin permissions. Sign out and sign in again as admin.',
    new: 'New',
    saving: 'Saving...',
    create: 'Create product',
    saveChanges: 'Save changes',
    deleting: 'Deleting...',
    delete: 'Delete',
    uploadImage: 'Upload from this device',
    uploadingImage: 'Uploading image...',
    saveTracking: 'Save tracking',
    savingTracking: 'Saving tracking...',
    exportCsv: 'Export CSV',
    exportPdf: 'Export PDF',
    useTracking: 'Use for tracking',
  },
}

const emptyForm = {
  name: '',
  category: 'electronica',
  subcategory: '',
  catalogSize: 'medium',
  features: '',
  description: '',
  price: '0',
  discountPercent: '0',
  isSponsored: 'false',
  image: '',
}

const emptyTrackingForm = {
  orderGroupId: '',
  shippingCompany: 'UPS',
  trackingCode: '',
  estimatedDeliveryAt: '',
}

const toForm = (product) => ({
  name: product.name || '',
  category: product.category || 'electronica',
  subcategory: product.subcategory || '',
  catalogSize: product.catalogSize || 'medium',
  features: Array.isArray(product.features) ? product.features.join(', ') : '',
  description: product.description || '',
  price: String(product.price || '0'),
  discountPercent: String(product.discountPercent || 0),
  isSponsored: product.isSponsored ? 'true' : 'false',
  image: product.image || '',
})

const normalizePayload = (form) => ({
  name: form.name.trim(),
  category: form.category.trim().toLowerCase(),
  subcategory: form.subcategory.trim(),
  catalogSize: form.catalogSize,
  features: form.features
    .split(',')
    .map((feature) => feature.trim())
    .filter(Boolean),
  description: form.description.trim(),
  price: Number(form.price),
  discountPercent: Number(form.discountPercent),
  isSponsored: form.isSponsored === 'true',
  image: form.image.trim(),
})

function AdminConfigPage() {
  const { language } = useUiLanguage()
  const text = ADMIN_COPY[language] || ADMIN_COPY.es
  const navigate = useNavigate()
  const location = useLocation()
  const [currentUser, setCurrentUser] = useState(null)
  const [products, setProducts] = useState([])
  const [selectedId, setSelectedId] = useState('')
  const [formData, setFormData] = useState(emptyForm)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [isUploadingImage, setIsUploadingImage] = useState(false)
  const [recentOrders, setRecentOrders] = useState([])
  const [isRecentOrdersLoading, setIsRecentOrdersLoading] = useState(true)
  const [privateDashboard, setPrivateDashboard] = useState(null)
  const [isPrivateDashboardLoading, setIsPrivateDashboardLoading] = useState(true)
  const [privateFromDate, setPrivateFromDate] = useState('')
  const [privateToDate, setPrivateToDate] = useState('')
  const [trackingForm, setTrackingForm] = useState(emptyTrackingForm)
  const [isTrackingSaving, setIsTrackingSaving] = useState(false)
  const [toast, setToast] = useState({ open: false, message: '', type: 'success' })

  const isAdmin = Boolean(currentUser?.isAdmin)

  useEffect(() => {
    let active = true

    const loadSession = async () => {
      const user = await getCurrentUser()

      if (!active) {
        return
      }

      if (!user) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      setCurrentUser(user)
    }

    loadSession()

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    const today = new Date()
    const start = new Date(today)
    start.setDate(today.getDate() - 29)

    setPrivateFromDate(start.toISOString().slice(0, 10))
    setPrivateToDate(today.toISOString().slice(0, 10))
  }, [text.loadCatalogError])

  useEffect(() => {
    let active = true

    const loadPrivateDashboard = async () => {
      try {
        setIsPrivateDashboardLoading(true)
        const data = await getAdminPrivateDashboardRequest()

        if (!active) {
          return
        }

        setPrivateDashboard(data)
      } catch (error) {
        if (!active) {
          return
        }

        if (error?.status === 401) {
          navigate('/login', { state: { from: '/admin/configuracion' } })
          return
        }

        setPrivateDashboard(null)
      } finally {
        if (active) {
          setIsPrivateDashboardLoading(false)
        }
      }
    }

    loadPrivateDashboard()

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    let active = true

    const loadRecentOrders = async () => {
      try {
        setIsRecentOrdersLoading(true)
        const data = await listAdminRecentOrdersRequest()

        if (!active) {
          return
        }

        setRecentOrders(data)
      } catch (error) {
        if (!active) {
          return
        }

        if (error?.status === 401) {
          navigate('/login', { state: { from: '/admin/configuracion' } })
          return
        }

        setRecentOrders([])
      } finally {
        if (active) {
          setIsRecentOrdersLoading(false)
        }
      }
    }

    loadRecentOrders()

    return () => {
      active = false
    }
  }, [navigate])

  useEffect(() => {
    let active = true

    const loadProducts = async () => {
      try {
        setIsLoading(true)
        const data = await fetchProducts()

        if (!active) {
          return
        }

        setProducts(Array.isArray(data) ? data : [])
      } catch (error) {
        if (active) {
          setToast({ open: true, message: error.message || text.loadCatalogError, type: 'error' })
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadProducts()

    return () => {
      active = false
    }
  }, [text.loadCatalogError])

  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const productId = params.get('productId')

    if (!productId || products.length === 0) {
      return
    }

    const exists = products.some((item) => item.id === productId)

    if (exists) {
      setSelectedId(productId)
    }
  }, [location.search, products])

  useEffect(() => {
    if (!selectedId) {
      setFormData(emptyForm)
      return
    }

    const selected = products.find((item) => item.id === selectedId)

    if (selected) {
      setFormData(toForm(selected))
    }
  }, [products, selectedId])

  const selectedProduct = useMemo(
    () => products.find((item) => item.id === selectedId) || null,
    [products, selectedId],
  )

  const isWithinRange = useCallback((dateValue) => {
    if (!dateValue) {
      return false
    }

    const from = privateFromDate ? new Date(`${privateFromDate}T00:00:00`) : null
    const to = privateToDate ? new Date(`${privateToDate}T23:59:59`) : null
    const target = new Date(dateValue)

    if (Number.isNaN(target.getTime())) {
      return false
    }

    if (from && target < from) {
      return false
    }

    if (to && target > to) {
      return false
    }

    return true
  }, [privateFromDate, privateToDate])

  const filteredSalesHistory = useMemo(
    () =>
      (privateDashboard?.salesHistory || []).filter((item) =>
        isWithinRange(`${item.date}T12:00:00`),
      ),
    [privateDashboard, isWithinRange],
  )

  const filteredUserRegistry = useMemo(
    () => (privateDashboard?.userRegistry || []).filter((user) => isWithinRange(user.createdAt)),
    [privateDashboard, isWithinRange],
  )

  const filteredActivityLog = useMemo(
    () => (privateDashboard?.activityLog || []).filter((entry) => isWithinRange(entry.createdAt)),
    [privateDashboard, isWithinRange],
  )

  const computedOverview = useMemo(() => {
    const revenueTotal = filteredSalesHistory.reduce((acc, item) => acc + Number(item.revenue || 0), 0)
    const paidOrdersTotal = filteredSalesHistory.reduce((acc, item) => acc + Number(item.orders || 0), 0)

    return {
      usersTotal: Number(privateDashboard?.overview?.usersTotal || 0),
      usersInRange: filteredUserRegistry.length,
      paidOrdersTotal,
      revenueTotal,
      averageTicket: paidOrdersTotal > 0 ? revenueTotal / paidOrdersTotal : 0,
    }
  }, [privateDashboard, filteredSalesHistory, filteredUserRegistry])

  const escapeCsv = (value) => {
    const text = String(value ?? '')
    return `"${text.replaceAll('"', '""')}"`
  }

  const handleExportCsv = () => {
    const rows = []

    rows.push(['REPORTE PRIVADO ADMIN'])
    rows.push(['Rango', `${privateFromDate || 'N/A'} a ${privateToDate || 'N/A'}`])
    rows.push([])

    rows.push(['RESUMEN'])
    rows.push(['Usuarios totales', computedOverview.usersTotal])
    rows.push(['Usuarios en rango', computedOverview.usersInRange])
    rows.push(['Ordenes pagadas (rango)', computedOverview.paidOrdersTotal])
    rows.push(['Ingresos (rango)', computedOverview.revenueTotal.toFixed(2)])
    rows.push(['Ticket promedio', computedOverview.averageTicket.toFixed(2)])
    rows.push([])

    rows.push(['HISTORIAL DE VENTAS'])
    rows.push(['Fecha', 'Ordenes', 'Ingresos'])
    for (const item of filteredSalesHistory) {
      rows.push([item.date, Number(item.orders || 0), Number(item.revenue || 0).toFixed(2)])
    }
    rows.push([])

    rows.push(['USUARIOS'])
    rows.push(['ID', 'Correo', 'Telefono', 'Creado'])
    for (const user of filteredUserRegistry) {
      rows.push([user.id, user.email, user.phone, user.createdAt])
    }
    rows.push([])

    rows.push(['ACTIVIDAD'])
    rows.push(['Evento', 'Cuenta', 'Correo', 'Telefono', 'Fecha'])
    for (const entry of filteredActivityLog) {
      rows.push([entry.eventType, entry.accountEmail, entry.email, entry.phone, entry.createdAt])
    }

    const csvText = rows
      .map((row) => row.map((cell) => escapeCsv(cell)).join(','))
      .join('\n')

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `reporte-privado-${privateFromDate || 'inicio'}-${privateToDate || 'fin'}.csv`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const handleExportPdf = () => {
    const printWindow = window.open('', '_blank', 'width=1200,height=900')

    if (!printWindow) {
      setToast({ open: true, message: text.openPdfError, type: 'error' })
      return
    }

    const salesRows = filteredSalesHistory
      .map(
        (item) => `<tr><td>${item.date}</td><td>${Number(item.orders || 0)}</td><td>$${Number(item.revenue || 0).toFixed(2)}</td></tr>`,
      )
      .join('')

    const activityRows = filteredActivityLog
      .slice(0, 80)
      .map(
        (entry) => `<tr><td>${entry.eventType || ''}</td><td>${entry.accountEmail || ''}</td><td>${entry.email || ''}</td><td>${entry.phone || ''}</td><td>${new Date(entry.createdAt).toLocaleString('es-ES')}</td></tr>`,
      )
      .join('')

    printWindow.document.write(`
      <html>
        <head>
          <title>Reporte Privado Admin</title>
          <style>
            body { font-family: Arial, sans-serif; padding: 20px; color: #0f172a; }
            h1, h2 { margin: 0 0 10px; }
            .meta { margin-bottom: 14px; color: #334155; }
            .stats { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; margin-bottom: 16px; }
            .stats p { border: 1px solid #cbd5e1; border-radius: 8px; margin: 0; padding: 8px; }
            table { width: 100%; border-collapse: collapse; margin-bottom: 16px; }
            th, td { border: 1px solid #cbd5e1; padding: 6px; text-align: left; font-size: 12px; }
            th { background: #f1f5f9; }
          </style>
        </head>
        <body>
          <h1>Panel Privado Admin</h1>
          <p class="meta">Rango: ${privateFromDate || 'N/A'} a ${privateToDate || 'N/A'}</p>

          <div class="stats">
            <p><strong>Usuarios totales:</strong> ${computedOverview.usersTotal}</p>
            <p><strong>Usuarios en rango:</strong> ${computedOverview.usersInRange}</p>
            <p><strong>Ordenes pagadas:</strong> ${computedOverview.paidOrdersTotal}</p>
            <p><strong>Ingresos:</strong> $${computedOverview.revenueTotal.toFixed(2)}</p>
            <p><strong>Ticket promedio:</strong> $${computedOverview.averageTicket.toFixed(2)}</p>
          </div>

          <h2>Historial de Ventas</h2>
          <table>
            <thead><tr><th>Fecha</th><th>Ordenes</th><th>Ingresos</th></tr></thead>
            <tbody>${salesRows}</tbody>
          </table>

          <h2>Actividad Reciente</h2>
          <table>
            <thead><tr><th>Evento</th><th>Cuenta</th><th>Correo</th><th>Telefono</th><th>Fecha</th></tr></thead>
            <tbody>${activityRows}</tbody>
          </table>
        </body>
      </html>
    `)

    printWindow.document.close()
    printWindow.focus()
    printWindow.print()
  }

  const handleLogout = async () => {
    try {
      await logoutRequest()
      navigate('/login', { replace: true })
    } catch {
      setToast({ open: true, message: text.logoutError, type: 'error' })
    }
  }

  const handleChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const handleImageUpload = async (event) => {
    const file = event.target.files?.[0]

    if (!file || isUploadingImage) {
      return
    }

    setIsUploadingImage(true)

    try {
      const imageUrl = await uploadProductImageRequest(file)
      setFormData((prev) => ({ ...prev, image: imageUrl }))
      setToast({ open: true, message: text.uploadSuccess, type: 'success' })
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      if (error?.status === 403) {
        setToast({
          open: true,
          message: text.uploadPerms,
          type: 'error',
        })
        return
      }

      setToast({ open: true, message: error.message || text.uploadError, type: 'error' })
    } finally {
      setIsUploadingImage(false)
      event.target.value = ''
    }
  }

  const handleTrackingChange = (event) => {
    const { name, value } = event.target
    setTrackingForm((prev) => ({ ...prev, [name]: value }))
  }

  const handleTrackingSubmit = async () => {
    if (isTrackingSaving) {
      return
    }

    const orderGroupId = trackingForm.orderGroupId.trim()
    const shippingCompany = trackingForm.shippingCompany.trim()
    const trackingCode = trackingForm.trackingCode.trim()

    if (!orderGroupId || !shippingCompany || !trackingCode) {
      setToast({
        open: true,
        message: text.trackingRequired,
        type: 'error',
      })
      return
    }

    setIsTrackingSaving(true)

    try {
      await updateOrderTrackingRequest({
        orderGroupId,
        shippingCompany,
        trackingCode,
        estimatedDeliveryAt: trackingForm.estimatedDeliveryAt,
      })

      setToast({
        open: true,
        message: text.trackingSuccess,
        type: 'success',
      })

      const data = await listAdminRecentOrdersRequest()
      setRecentOrders(data)

      setTrackingForm((prev) => ({
        ...prev,
        trackingCode: '',
      }))
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      if (error?.status === 403) {
        setToast({
          open: true,
          message: text.noAdminPerms,
          type: 'error',
        })
        return
      }

      setToast({ open: true, message: error.message || text.trackingError, type: 'error' })
    } finally {
      setIsTrackingSaving(false)
    }
  }

  const handleUseRecentOrder = (order) => {
    setTrackingForm((prev) => ({
      ...prev,
      orderGroupId: order.order_group_id || '',
      shippingCompany: order.shipping_company || prev.shippingCompany,
      trackingCode: order.tracking_code && !String(order.tracking_code).startsWith('TRK-') ? order.tracking_code : '',
    }))
  }

  const handleCreate = async () => {
    if (isSaving) {
      return
    }

    setIsSaving(true)

    try {
      const payload = normalizePayload(formData)
      const created = await createProductRequest(payload)
      setProducts((prev) => [created, ...prev])
      setSelectedId(created.id)
      setToast({ open: true, message: text.createSuccess, type: 'success' })
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      if (error?.status === 403) {
        setToast({
          open: true,
          message: text.noAdminPerms,
          type: 'error',
        })
        return
      }

      setToast({ open: true, message: error.message || text.createError, type: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleUpdate = async () => {
    if (!selectedProduct || isSaving) {
      return
    }

    setIsSaving(true)

    try {
      const payload = normalizePayload(formData)
      const updated = await updateProductRequest(selectedProduct.id, payload)

      setProducts((prev) =>
        prev.map((item) => (item.id === selectedProduct.id ? updated : item)),
      )

      setToast({ open: true, message: text.updateSuccess, type: 'success' })
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      if (error?.status === 403) {
        setToast({
          open: true,
          message: text.noAdminPerms,
          type: 'error',
        })
        return
      }

      setToast({ open: true, message: error.message || text.updateError, type: 'error' })
    } finally {
      setIsSaving(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedProduct || isDeleting) {
      return
    }

    setIsDeleting(true)

    try {
      await deleteProductRequest(selectedProduct.id)
      setProducts((prev) => prev.filter((item) => item.id !== selectedProduct.id))
      setSelectedId('')
      setToast({ open: true, message: text.deleteSuccess, type: 'success' })
    } catch (error) {
      if (error?.status === 401) {
        navigate('/login', { state: { from: '/admin/configuracion' } })
        return
      }

      if (error?.status === 403) {
        setToast({
          open: true,
          message: text.noAdminPerms,
          type: 'error',
        })
        return
      }

      setToast({ open: true, message: error.message || text.deleteError, type: 'error' })
    } finally {
      setIsDeleting(false)
    }
  }

  return (
    <main className="market-shell">
      <NavigationMenu currentUser={currentUser} onLogout={handleLogout} />

      <section className="admin-shell">
        <article className="admin-panel admin-panel-header">
          <p className="eyebrow">Cuenta admin</p>
          <h1>Configuracion de articulos</h1>
          <p>
            Edita tarjetas, imagenes, precios, descripcion, categorias y features desde un
            panel centralizado.
          </p>
          <p className="auth-nav-text">
            Usuario admin actual: <strong>{currentUser?.email || 'cargando...'}</strong>
          </p>
        </article>

        {!isAdmin ? (
          <article className="admin-panel denied">
            <h2>Acceso restringido</h2>
            <p>Esta vista solo esta disponible para cuentas administradoras.</p>
            <Link to="/tienda" className="cta-btn secondary">
              Volver a tienda
            </Link>
          </article>
        ) : (
          <>
            <article className="admin-panel admin-list-panel">
              <div className="admin-list-head">
                <h2>Articulos ({products.length})</h2>
                <button
                  type="button"
                  className="cta-btn secondary"
                  onClick={() => {
                    setSelectedId('')
                    setFormData(emptyForm)
                  }}
                >
                  {text.new}
                </button>
              </div>

              {isLoading ? <p className="loader">Cargando catalogo...</p> : null}

              <div className="admin-list">
                {products.map((product) => (
                  <button
                    key={product.id}
                    type="button"
                    className={selectedId === product.id ? 'admin-item active' : 'admin-item'}
                    onClick={() => setSelectedId(product.id)}
                  >
                    <span>{product.name}</span>
                    <small>${Number(product.price || 0).toFixed(2)}</small>
                  </button>
                ))}
              </div>
            </article>

            <article className="admin-panel admin-form-panel">
              <h2>{selectedProduct ? 'Editar articulo' : 'Crear articulo'}</h2>

              <div className="admin-form-grid">
                <label className="sort-select" htmlFor="name">
                  <span>Nombre</span>
                  <input id="name" name="name" value={formData.name} onChange={handleChange} className="checkout-input" />
                </label>

                <label className="sort-select" htmlFor="price">
                  <span>Precio</span>
                  <input
                    id="price"
                    name="price"
                    value={formData.price}
                    onChange={handleChange}
                    className="checkout-input"
                    inputMode="decimal"
                  />
                </label>

                <label className="sort-select" htmlFor="discountPercent">
                  <span>Descuento (%)</span>
                  <input
                    id="discountPercent"
                    name="discountPercent"
                    value={formData.discountPercent}
                    onChange={handleChange}
                    className="checkout-input"
                    inputMode="numeric"
                  />
                </label>

                <label className="sort-select" htmlFor="isSponsored">
                  <span>Publicidad patrocinada</span>
                  <select id="isSponsored" name="isSponsored" value={formData.isSponsored} onChange={handleChange}>
                    <option value="false">No</option>
                    <option value="true">Si</option>
                  </select>
                </label>

                <label className="sort-select" htmlFor="category">
                  <span>Categoria</span>
                  <input id="category" name="category" value={formData.category} onChange={handleChange} className="checkout-input" />
                </label>

                <label className="sort-select" htmlFor="subcategory">
                  <span>Subcategoria</span>
                  <input id="subcategory" name="subcategory" value={formData.subcategory} onChange={handleChange} className="checkout-input" />
                </label>

                <label className="sort-select" htmlFor="catalogSize">
                  <span>Tamano de catalogo</span>
                  <select id="catalogSize" name="catalogSize" value={formData.catalogSize} onChange={handleChange}>
                    <option value="small">small</option>
                    <option value="medium">medium</option>
                    <option value="large">large</option>
                  </select>
                </label>

                <label className="sort-select" htmlFor="features">
                  <span>Features (separadas por coma)</span>
                  <input id="features" name="features" value={formData.features} onChange={handleChange} className="checkout-input" />
                </label>

                <label className="sort-select" htmlFor="image">
                  <span>URL de imagen (externa: iCloud, Google Fotos, CDN, etc.)</span>
                  <input id="image" name="image" value={formData.image} onChange={handleChange} className="checkout-input" />
                </label>

                <div className="admin-image-tools">
                  <label className="cta-btn secondary admin-upload-btn" htmlFor="imageFileInput">
                    {isUploadingImage ? text.uploadingImage : text.uploadImage}
                  </label>
                  <input
                    id="imageFileInput"
                    type="file"
                    accept="image/*"
                    className="admin-file-input"
                    onChange={handleImageUpload}
                    disabled={isUploadingImage}
                  />
                  <small>
                    Tambien puedes pegar una URL publica de iCloud o Google Fotos en el campo superior.
                  </small>
                </div>

                {formData.image ? (
                  <div className="admin-image-preview">
                    <p>Vista previa</p>
                    <img src={formData.image} alt="Vista previa del articulo" loading="lazy" />
                  </div>
                ) : null}

                <label className="sort-select" htmlFor="description">
                  <span>Descripcion</span>
                  <textarea
                    id="description"
                    name="description"
                    value={formData.description}
                    onChange={handleChange}
                    className="checkout-input admin-textarea"
                  />
                </label>
              </div>

              <div className="checkout-actions">
                {!selectedProduct ? (
                  <button type="button" className="cta-btn primary" onClick={handleCreate} disabled={isSaving}>
                    {isSaving ? text.saving : text.create}
                  </button>
                ) : (
                  <>
                    <button type="button" className="cta-btn primary" onClick={handleUpdate} disabled={isSaving}>
                      {isSaving ? text.saving : text.saveChanges}
                    </button>
                    <button type="button" className="cta-btn secondary" onClick={handleDelete} disabled={isDeleting}>
                      {isDeleting ? text.deleting : text.delete}
                    </button>
                  </>
                )}
              </div>
            </article>

            <article className="admin-panel admin-tracking-panel">
              <h2>Asignar tracking de orden</h2>
              <p className="admin-tracking-help">
                Pega el <code>order_group_id</code> de la compra y asigna la guia real (UPS/FedEx/otro).
              </p>

              <div className="admin-form-grid admin-tracking-grid">
                <label className="sort-select" htmlFor="orderGroupId">
                  <span>Order Group ID</span>
                  <input
                    id="orderGroupId"
                    name="orderGroupId"
                    value={trackingForm.orderGroupId}
                    onChange={handleTrackingChange}
                    className="checkout-input"
                    placeholder="ord-abc123-xy89"
                  />
                </label>

                <label className="sort-select" htmlFor="shippingCompany">
                  <span>Empresa de envio</span>
                  <select id="shippingCompany" name="shippingCompany" value={trackingForm.shippingCompany} onChange={handleTrackingChange}>
                    <option value="UPS">UPS</option>
                    <option value="FedEx">FedEx</option>
                    <option value="USPS">USPS</option>
                    <option value="DHL">DHL</option>
                    <option value="ServiExpress">ServiExpress</option>
                  </select>
                </label>

                <label className="sort-select" htmlFor="trackingCode">
                  <span>Tracking code</span>
                  <input
                    id="trackingCode"
                    name="trackingCode"
                    value={trackingForm.trackingCode}
                    onChange={handleTrackingChange}
                    className="checkout-input"
                    placeholder="1Z0694EA0319654935"
                  />
                </label>

                <label className="sort-select" htmlFor="estimatedDeliveryAt">
                  <span>ETA (opcional)</span>
                  <input
                    id="estimatedDeliveryAt"
                    name="estimatedDeliveryAt"
                    type="datetime-local"
                    value={trackingForm.estimatedDeliveryAt}
                    onChange={handleTrackingChange}
                    className="checkout-input"
                  />
                </label>
              </div>

              <div className="checkout-actions">
                <button type="button" className="cta-btn primary" onClick={handleTrackingSubmit} disabled={isTrackingSaving}>
                  {isTrackingSaving ? text.savingTracking : text.saveTracking}
                </button>
              </div>
            </article>

            <article className="admin-panel admin-private-panel">
              <div className="admin-list-head">
                <h2>Panel privado</h2>
                <small>Historial y analitica</small>
              </div>

              <div className="admin-private-toolbar">
                <label className="sort-select" htmlFor="privateFromDate">
                  <span>Desde</span>
                  <input
                    id="privateFromDate"
                    type="date"
                    className="checkout-input"
                    value={privateFromDate}
                    onChange={(event) => setPrivateFromDate(event.target.value)}
                  />
                </label>

                <label className="sort-select" htmlFor="privateToDate">
                  <span>Hasta</span>
                  <input
                    id="privateToDate"
                    type="date"
                    className="checkout-input"
                    value={privateToDate}
                    onChange={(event) => setPrivateToDate(event.target.value)}
                  />
                </label>

                <button type="button" className="cta-btn secondary" onClick={handleExportCsv}>
                  {text.exportCsv}
                </button>
                <button type="button" className="cta-btn secondary" onClick={handleExportPdf}>
                  {text.exportPdf}
                </button>
              </div>

              {isPrivateDashboardLoading ? <p className="loader">Cargando metricas privadas...</p> : null}

              {!isPrivateDashboardLoading && privateDashboard?.overview ? (
                <div className="admin-private-stats">
                  <p>
                    <strong>{Number(computedOverview.usersTotal || 0)}</strong>
                    <span>Usuarios registrados</span>
                  </p>
                  <p>
                    <strong>{Number(computedOverview.usersInRange || 0)}</strong>
                    <span>Usuarios en rango</span>
                  </p>
                  <p>
                    <strong>{Number(computedOverview.paidOrdersTotal || 0)}</strong>
                    <span>Ordenes pagadas (rango)</span>
                  </p>
                  <p>
                    <strong>${Number(computedOverview.revenueTotal || 0).toFixed(2)}</strong>
                    <span>Ingresos (rango)</span>
                  </p>
                  <p>
                    <strong>${Number(privateDashboard.overview.revenueToday || 0).toFixed(2)}</strong>
                    <span>Ingresos hoy</span>
                  </p>
                  <p>
                    <strong>${Number(computedOverview.averageTicket || 0).toFixed(2)}</strong>
                    <span>Ticket promedio (rango)</span>
                  </p>
                </div>
              ) : null}

              {!isPrivateDashboardLoading && filteredSalesHistory.length ? (
                <div className="admin-private-table-wrap">
                  <h3>Historial de ventas (30 dias)</h3>
                  <table className="admin-private-table">
                    <thead>
                      <tr>
                        <th>Fecha</th>
                        <th>Ordenes</th>
                        <th>Ingresos</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredSalesHistory.map((item) => (
                        <tr key={item.date}>
                          <td>{item.date}</td>
                          <td>{Number(item.orders || 0)}</td>
                          <td>${Number(item.revenue || 0).toFixed(2)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {!isPrivateDashboardLoading && filteredUserRegistry.length ? (
                <div className="admin-private-table-wrap">
                  <h3>Historial de usuarios (correo y telefono)</h3>
                  <table className="admin-private-table">
                    <thead>
                      <tr>
                        <th>ID</th>
                        <th>Correo</th>
                        <th>Telefono</th>
                        <th>Creado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUserRegistry.map((user) => (
                        <tr key={user.id}>
                          <td>{user.id}</td>
                          <td>{user.email || 'Sin correo'}</td>
                          <td>{user.phone || 'Sin telefono'}</td>
                          <td>{new Date(user.createdAt).toLocaleString('es-ES')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}

              {!isPrivateDashboardLoading && filteredActivityLog.length ? (
                <div className="admin-private-table-wrap">
                  <h3>Historial de actividad</h3>
                  <table className="admin-private-table">
                    <thead>
                      <tr>
                        <th>Evento</th>
                        <th>Cuenta</th>
                        <th>Correo</th>
                        <th>Telefono</th>
                        <th>Fecha</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredActivityLog.map((entry) => (
                        <tr key={entry.id}>
                          <td>{entry.eventType}</td>
                          <td>{entry.accountEmail || 'N/A'}</td>
                          <td>{entry.email || 'N/A'}</td>
                          <td>{entry.phone || 'N/A'}</td>
                          <td>{new Date(entry.createdAt).toLocaleString('es-ES')}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </article>

            <article className="admin-panel admin-orders-panel">
              <div className="admin-list-head">
                <h2>Ordenes recientes</h2>
                <small>{recentOrders.length} grupos</small>
              </div>

              {isRecentOrdersLoading ? <p className="loader">Cargando ordenes...</p> : null}

              {!isRecentOrdersLoading && recentOrders.length === 0 ? (
                <p className="cart-empty">No hay ordenes recientes para mostrar.</p>
              ) : null}

              {!isRecentOrdersLoading && recentOrders.length > 0 ? (
                <div className="admin-orders-list">
                  {recentOrders.map((order) => (
                    <article key={order.order_group_id} className="admin-order-card">
                      <p>
                        <strong>{order.order_group_id}</strong>
                      </p>
                      <small>
                        Cliente: {order.customer_email || 'Sin correo'} | Estado: {order.status}
                      </small>
                      <small>
                        Total: ${Number(order.total_amount || 0).toFixed(2)} | Items: {Number(order.items_count || 0)}
                      </small>
                      <small>
                        Envio: {order.shipping_company || 'Pendiente'} | Guia: {order.tracking_code || 'Pendiente'}
                      </small>
                      <small>{new Date(order.created_at).toLocaleString('es-ES')}</small>

                      <button
                        type="button"
                        className="cta-btn secondary"
                        onClick={() => handleUseRecentOrder(order)}
                      >
                        {text.useTracking}
                      </button>
                    </article>
                  ))}
                </div>
              ) : null}
            </article>
          </>
        )}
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

export default AdminConfigPage
