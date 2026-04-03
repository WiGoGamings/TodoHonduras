import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  createPaymentMethod,
  deletePaymentMethod,
  fetchMyProfile,
  updateMyProfile,
  uploadProfileImageRequest,
  updatePaymentMethod,
} from './profileClient'
import { useUiLanguage } from './uiLanguage'

const SETTINGS_COPY = {
  es: {
    loadError: 'No se pudo cargar tu perfil',
    saveMethodError: 'No se pudo guardar el metodo de pago',
    deleteMethodError: 'No se pudo eliminar el metodo de pago',
    updateProfileError: 'No se pudo actualizar tu perfil',
    uploadSuccess: 'Foto de perfil cargada correctamente. Ahora guarda los cambios.',
    uploadError: 'No se pudo subir la foto de perfil',
    profileTitle: 'Mi perfil',
    profileSubtitle: 'Actualiza tus datos de contacto e imagen para mantener tu cuenta al dia.',
    loadingProfile: 'Cargando perfil...',
    uploadPhoto: 'Subir foto desde dispositivo',
    uploadingPhoto: 'Subiendo foto...',
    imageHelp: 'Compatible con celular y computador (max 5MB).',
    previewTitle: 'Vista previa de foto de perfil',
    saving: 'Guardando...',
    saveChanges: 'Guardar cambios',
    noMethods: 'Aun no tienes metodos guardados.',
    defaultTag: 'Predeterminado',
    edit: 'Editar',
    delete: 'Eliminar',
    deleting: 'Eliminando...',
    editMethodTitle: 'Editar metodo de pago',
    addMethodTitle: 'Agregar metodo de pago',
    markDefault: 'Marcar como metodo predeterminado',
    updateMethod: 'Actualizar metodo',
    saveMethod: 'Guardar metodo',
    cancelEdit: 'Cancelar edicion',
    backStore: 'Volver a la tienda',
    cardFallback: 'Tarjeta',
    noEmail: 'Sin correo',
    bankFallback: 'Banco',
    accountFallback: 'Cuenta',
    noAccount: 'Sin cuenta',
  },
  en: {
    loadError: 'Unable to load your profile',
    saveMethodError: 'Unable to save payment method',
    deleteMethodError: 'Unable to delete payment method',
    updateProfileError: 'Unable to update your profile',
    uploadSuccess: 'Profile picture uploaded successfully. Save changes now.',
    uploadError: 'Unable to upload profile picture',
    profileTitle: 'My profile',
    profileSubtitle: 'Update your contact details and image to keep your account up to date.',
    loadingProfile: 'Loading profile...',
    uploadPhoto: 'Upload photo from device',
    uploadingPhoto: 'Uploading photo...',
    imageHelp: 'Compatible with phone and computer (max 5MB).',
    previewTitle: 'Profile picture preview',
    saving: 'Saving...',
    saveChanges: 'Save changes',
    noMethods: 'You do not have saved methods yet.',
    defaultTag: 'Default',
    edit: 'Edit',
    delete: 'Delete',
    deleting: 'Deleting...',
    editMethodTitle: 'Edit payment method',
    addMethodTitle: 'Add payment method',
    markDefault: 'Mark as default payment method',
    updateMethod: 'Update method',
    saveMethod: 'Save method',
    cancelEdit: 'Cancel edit',
    backStore: 'Back to store',
    cardFallback: 'Card',
    noEmail: 'No email',
    bankFallback: 'Bank',
    accountFallback: 'Account',
    noAccount: 'No account',
  },
}

const initialForm = {
  fullName: '',
  email: '',
  phone: '',
  address: '',
  profileImage: '',
}

const initialMethodForm = {
  methodType: 'card',
  label: '',
  holderName: '',
  cardBrand: '',
  cardLast4: '',
  bankName: '',
  bankAccountType: 'ahorros',
  bankAccountNumber: '',
  paypalEmail: '',
  isDefault: false,
}

function SettingsPage() {
  const { language } = useUiLanguage()
  const text = SETTINGS_COPY[language] || SETTINGS_COPY.es
  const [formData, setFormData] = useState(initialForm)
  const [paymentMethods, setPaymentMethods] = useState([])
  const [methodForm, setMethodForm] = useState(initialMethodForm)
  const [editingMethodId, setEditingMethodId] = useState(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSaving, setIsSaving] = useState(false)
  const [isSavingMethod, setIsSavingMethod] = useState(false)
  const [isUploadingProfileImage, setIsUploadingProfileImage] = useState(false)
  const [deletingMethodId, setDeletingMethodId] = useState(null)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [methodError, setMethodError] = useState('')
  const [methodSuccess, setMethodSuccess] = useState('')

  useEffect(() => {
    let active = true

    const loadProfile = async () => {
      setIsLoading(true)
      setError('')

      try {
        const payload = await fetchMyProfile()

        if (!active || !payload.profile) {
          return
        }

        const profile = payload.profile

        setFormData({
          fullName: profile.fullName || '',
          email: profile.email || '',
          phone: profile.phone || '',
          address: profile.address || '',
          profileImage: profile.profileImage || '',
        })
        setPaymentMethods(payload.paymentMethods || [])
      } catch (loadError) {
        if (active) {
          setError(loadError.message || text.loadError)
        }
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    loadProfile()

    return () => {
      active = false
    }
  }, [text.loadError])

  const handleInputChange = (event) => {
    const { name, value } = event.target
    setFormData((prev) => ({ ...prev, [name]: value }))
  }

  const resetMethodForm = () => {
    setMethodForm(initialMethodForm)
    setEditingMethodId(null)
  }

  const handleMethodInputChange = (event) => {
    const { name, type, checked, value } = event.target
    setMethodForm((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
    }))
  }

  const normalizeMethodForForm = (method) => {
    const isPayPal = method.methodType === 'wallet' && String(method.walletProvider || '').toLowerCase() === 'paypal'
    const isBankLike = method.methodType === 'transfer'

    return {
      methodType: isPayPal ? 'paypal' : isBankLike ? 'transfer' : 'card',
      label: method.label || '',
      holderName: method.holderName || '',
      cardBrand: method.methodType === 'card' ? method.cardBrand || '' : '',
      cardLast4: method.methodType === 'card' ? method.cardLast4 || '' : '',
      bankName: isBankLike ? method.walletProvider || '' : '',
      bankAccountType: isBankLike ? method.cardBrand || 'ahorros' : 'ahorros',
      bankAccountNumber: isBankLike ? method.walletAccount || '' : '',
      paypalEmail: isPayPal ? method.walletAccount || '' : '',
      isDefault: Boolean(method.isDefault),
    }
  }

  const buildMethodPayload = (source) => {
    if (source.methodType === 'card') {
      return {
        methodType: 'card',
        label: source.label,
        holderName: source.holderName,
        cardBrand: source.cardBrand,
        cardLast4: source.cardLast4,
        walletProvider: '',
        walletAccount: '',
        isDefault: source.isDefault,
      }
    }

    if (source.methodType === 'paypal') {
      return {
        methodType: 'wallet',
        label: source.label,
        holderName: source.holderName,
        cardBrand: '',
        cardLast4: '',
        walletProvider: 'PayPal',
        walletAccount: source.paypalEmail,
        isDefault: source.isDefault,
      }
    }

    return {
      methodType: 'transfer',
      label: source.label,
      holderName: source.holderName,
      cardBrand: source.bankAccountType,
      cardLast4: '',
      walletProvider: source.bankName,
      walletAccount: source.bankAccountNumber,
      isDefault: source.isDefault,
    }
  }

  const getMethodSummary = (method) => {
    if (method.methodType === 'card') {
      return `${method.cardBrand || text.cardFallback} • **** ${method.cardLast4}`
    }

    if (method.methodType === 'wallet') {
      return `PayPal • ${method.walletAccount || text.noEmail}`
    }

    return `${method.walletProvider || text.bankFallback} • ${method.cardBrand || text.accountFallback} • ${method.walletAccount || text.noAccount}`
  }

  const handleMethodSubmit = async (event) => {
    event.preventDefault()

    setIsSavingMethod(true)
    setMethodError('')
    setMethodSuccess('')

    try {
      const payload = buildMethodPayload(methodForm)

      if (editingMethodId) {
        const { paymentMethod, message } = await updatePaymentMethod(editingMethodId, payload)

        setPaymentMethods((prev) =>
          prev.map((item) => (item.id === editingMethodId ? paymentMethod : item)),
        )
        setMethodSuccess(message)
      } else {
        const { paymentMethod, message } = await createPaymentMethod(payload)

        setPaymentMethods((prev) => [paymentMethod, ...prev])
        setMethodSuccess(message)
      }

      resetMethodForm()
    } catch (saveMethodError) {
      setMethodError(saveMethodError.message || text.saveMethodError)
    } finally {
      setIsSavingMethod(false)
    }
  }

  const handleEditMethod = (method) => {
    setEditingMethodId(method.id)
    setMethodError('')
    setMethodSuccess('')
    setMethodForm(normalizeMethodForForm(method))
  }

  const handleDeleteMethod = async (methodId) => {
    setDeletingMethodId(methodId)
    setMethodError('')
    setMethodSuccess('')

    try {
      const message = await deletePaymentMethod(methodId)
      setPaymentMethods((prev) => prev.filter((item) => item.id !== methodId))

      if (editingMethodId === methodId) {
        resetMethodForm()
      }

      setMethodSuccess(message)
    } catch (deleteError) {
      setMethodError(deleteError.message || text.deleteMethodError)
    } finally {
      setDeletingMethodId(null)
    }
  }

  const handleSubmit = async (event) => {
    event.preventDefault()

    setIsSaving(true)
    setError('')
    setSuccess('')

    try {
      const { profile, message } = await updateMyProfile(formData)

      setFormData({
        fullName: profile?.fullName || '',
        email: profile?.email || '',
        phone: profile?.phone || '',
        address: profile?.address || '',
        profileImage: profile?.profileImage || '',
      })

      setSuccess(message)
    } catch (saveError) {
      setError(saveError.message || text.updateProfileError)
    } finally {
      setIsSaving(false)
    }
  }

  const handleProfileImageUpload = async (event) => {
    const file = event.target.files?.[0]

    if (!file || isUploadingProfileImage) {
      return
    }

    setIsUploadingProfileImage(true)
    setError('')
    setSuccess('')

    try {
      const imageUrl = await uploadProfileImageRequest(file)
      setFormData((prev) => ({ ...prev, profileImage: imageUrl }))
      setSuccess(text.uploadSuccess)
    } catch (uploadError) {
      setError(uploadError.message || text.uploadError)
    } finally {
      setIsUploadingProfileImage(false)
      event.target.value = ''
    }
  }

  return (
    <main className="simple-page">
      <section className="simple-card">
        <h1>{text.profileTitle}</h1>
        <p>{text.profileSubtitle}</p>

        {isLoading ? <p className="loader">{text.loadingProfile}</p> : null}

        {!isLoading ? (
          <>
            <form className="auth-form" onSubmit={handleSubmit}>
              <label htmlFor="fullName">Nombre completo</label>
              <input
                id="fullName"
                name="fullName"
                value={formData.fullName}
                onChange={handleInputChange}
                autoComplete="name"
                required
              />

              <label htmlFor="email">Correo</label>
              <input
                id="email"
                name="email"
                type="email"
                value={formData.email}
                onChange={handleInputChange}
                autoComplete="email"
                required
              />

              <label htmlFor="phone">Telefono</label>
              <input
                id="phone"
                name="phone"
                type="tel"
                value={formData.phone}
                onChange={handleInputChange}
                autoComplete="tel"
                required
              />

              <label htmlFor="address">Direccion</label>
              <input
                id="address"
                name="address"
                value={formData.address}
                onChange={handleInputChange}
                autoComplete="street-address"
              />

              <label htmlFor="profileImage">Imagen de perfil (URL o /uploads/...)</label>
              <input
                id="profileImage"
                name="profileImage"
                value={formData.profileImage}
                onChange={handleInputChange}
                placeholder="https://... o /uploads/mi-foto.jpg"
              />

              <div className="settings-image-tools">
                <label htmlFor="profileImageFile" className="cta-btn secondary admin-upload-btn">
                  {isUploadingProfileImage ? text.uploadingPhoto : text.uploadPhoto}
                </label>
                <input
                  id="profileImageFile"
                  type="file"
                  accept="image/*"
                  className="admin-file-input"
                  onChange={handleProfileImageUpload}
                  disabled={isUploadingProfileImage}
                />
                <small>{text.imageHelp}</small>
              </div>

              {formData.profileImage ? (
                <div className="settings-image-preview">
                  <p>{text.previewTitle}</p>
                  <img src={formData.profileImage} alt="Foto de perfil" loading="lazy" />
                </div>
              ) : null}

              {error ? <p className="feedback error">{error}</p> : null}
              {success ? <p className="feedback success">{success}</p> : null}

              <button type="submit" className="submit-btn" disabled={isSaving}>
                {isSaving ? text.saving : text.saveChanges}
              </button>
            </form>

            <section className="settings-payment-section" aria-label="Metodos de pago">
              <header>
                <h2>Metodos de pago</h2>
                <p>Administra tus tarjetas y cuentas bancarias para checkout rapido.</p>
              </header>

              <div className="settings-methods-list">
                {paymentMethods.length === 0 ? (
                  <p className="cart-empty">{text.noMethods}</p>
                ) : (
                  paymentMethods.map((method) => (
                    <article key={method.id} className="settings-method-card">
                      <div>
                        <p>
                          <strong>{method.label}</strong>{' '}
                          {method.isDefault ? <span className="default-chip">{text.defaultTag}</span> : null}
                        </p>
                        <small>{method.holderName}</small>
                        <small>{getMethodSummary(method)}</small>
                      </div>

                      <div className="settings-method-actions">
                        <button
                          type="button"
                          className="cta-btn secondary"
                          onClick={() => handleEditMethod(method)}
                        >
                          {text.edit}
                        </button>
                        <button
                          type="button"
                          className="cta-btn secondary"
                          onClick={() => handleDeleteMethod(method.id)}
                          disabled={deletingMethodId === method.id}
                        >
                          {deletingMethodId === method.id ? text.deleting : text.delete}
                        </button>
                      </div>
                    </article>
                  ))
                )}
              </div>

              <form className="auth-form settings-method-form" onSubmit={handleMethodSubmit}>
                <h3>{editingMethodId ? text.editMethodTitle : text.addMethodTitle}</h3>

                <label htmlFor="methodType">Tipo</label>
                <select
                  id="methodType"
                  name="methodType"
                  className="checkout-input"
                  value={methodForm.methodType}
                  onChange={handleMethodInputChange}
                >
                  <option value="card">Tarjeta</option>
                  <option value="transfer">Cuenta bancaria</option>
                  <option value="paypal">PayPal</option>
                </select>

                <label htmlFor="label">Alias</label>
                <input
                  id="label"
                  name="label"
                  value={methodForm.label}
                  onChange={handleMethodInputChange}
                  placeholder="Ej: Personal, Empresa"
                  required
                />

                <label htmlFor="holderName">Titular</label>
                <input
                  id="holderName"
                  name="holderName"
                  value={methodForm.holderName}
                  onChange={handleMethodInputChange}
                  required
                />

                {methodForm.methodType === 'card' ? (
                  <>
                    <label htmlFor="cardBrand">Marca tarjeta</label>
                    <input
                      id="cardBrand"
                      name="cardBrand"
                      value={methodForm.cardBrand}
                      onChange={handleMethodInputChange}
                      placeholder="Visa, MasterCard"
                    />

                    <label htmlFor="cardLast4">Ultimos 4 digitos</label>
                    <input
                      id="cardLast4"
                      name="cardLast4"
                      value={methodForm.cardLast4}
                      onChange={handleMethodInputChange}
                      inputMode="numeric"
                      pattern="[0-9]{4}"
                      maxLength={4}
                      required
                    />
                  </>
                ) : null}

                {methodForm.methodType === 'transfer' ? (
                  <>
                    <label htmlFor="bankName">Nombre del banco</label>
                    <input
                      id="bankName"
                      name="bankName"
                      value={methodForm.bankName}
                      onChange={handleMethodInputChange}
                      placeholder="Banco de Bogota, Bancolombia, etc"
                      required
                    />

                    <label htmlFor="bankAccountType">Tipo de cuenta</label>
                    <select
                      id="bankAccountType"
                      name="bankAccountType"
                      className="checkout-input"
                      value={methodForm.bankAccountType}
                      onChange={handleMethodInputChange}
                    >
                      <option value="ahorros">Ahorros</option>
                      <option value="corriente">Corriente</option>
                    </select>
                  </>
                ) : null}

                {methodForm.methodType === 'paypal' ? (
                  <>
                    <label htmlFor="paypalEmail">Correo de PayPal</label>
                    <input
                      id="paypalEmail"
                      name="paypalEmail"
                      type="email"
                      value={methodForm.paypalEmail}
                      onChange={handleMethodInputChange}
                      placeholder="correo@paypal.com"
                      required
                    />
                  </>
                ) : null}

                {methodForm.methodType === 'transfer' ? (
                  <>
                    <label htmlFor="bankAccountNumber">Numero de cuenta bancaria</label>
                    <input
                      id="bankAccountNumber"
                      name="bankAccountNumber"
                      value={methodForm.bankAccountNumber}
                      onChange={handleMethodInputChange}
                      placeholder="000123456789"
                      required
                    />
                  </>
                ) : null}

                <label className="check-row" htmlFor="isDefault">
                  <input
                    id="isDefault"
                    name="isDefault"
                    type="checkbox"
                    checked={methodForm.isDefault}
                    onChange={handleMethodInputChange}
                  />
                  {text.markDefault}
                </label>

                {methodError ? <p className="feedback error">{methodError}</p> : null}
                {methodSuccess ? <p className="feedback success">{methodSuccess}</p> : null}

                <div className="settings-method-form-actions">
                  <button type="submit" className="submit-btn" disabled={isSavingMethod}>
                    {isSavingMethod
                      ? text.saving
                      : editingMethodId
                        ? text.updateMethod
                        : text.saveMethod}
                  </button>

                  {editingMethodId ? (
                    <button
                      type="button"
                      className="cta-btn secondary"
                      onClick={resetMethodForm}
                    >
                      {text.cancelEdit}
                    </button>
                  ) : null}
                </div>
              </form>
            </section>
          </>
        ) : null}

        <Link to="/tienda" className="cta-btn secondary">
          {text.backStore}
        </Link>
      </section>
    </main>
  )
}

export default SettingsPage
