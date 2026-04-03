import { useEffect } from 'react'
import { useUiLanguage } from './uiLanguage'

function ToastMessage({ open, type = 'success', message, onClose, duration = 2800 }) {
  const { language } = useUiLanguage()
  const closeLabel = language === 'en' ? 'Close notification' : 'Cerrar notificacion'

  useEffect(() => {
    if (!open || !message) {
      return undefined
    }

    const timeoutId = window.setTimeout(() => {
      onClose?.()
    }, duration)

    return () => window.clearTimeout(timeoutId)
  }, [open, message, onClose, duration])

  if (!open || !message) {
    return null
  }

  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      <div className={type === 'error' ? 'toast-card error' : 'toast-card success'}>
        <span>{message}</span>
        <button type="button" onClick={onClose} aria-label={closeLabel}>
          x
        </button>
      </div>
    </div>
  )
}

export default ToastMessage
