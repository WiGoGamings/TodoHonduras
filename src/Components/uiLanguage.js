import { useCallback, useEffect, useState } from 'react'

export const UI_LANGUAGE_KEY = 'ventas-edniel:ui-language'

export const normalizeLanguage = (value) => (value === 'en' ? 'en' : 'es')

export const getStoredLanguage = () => {
  const stored = localStorage.getItem(UI_LANGUAGE_KEY)
  return normalizeLanguage(stored)
}

export const setStoredLanguage = (value) => {
  const next = normalizeLanguage(value)
  localStorage.setItem(UI_LANGUAGE_KEY, next)
  window.dispatchEvent(new Event('ui-language-change'))
  return next
}

export const useUiLanguage = () => {
  const [language, setLanguageState] = useState(() => getStoredLanguage())

  useEffect(() => {
    const syncLanguage = () => {
      setLanguageState(getStoredLanguage())
    }

    window.addEventListener('ui-language-change', syncLanguage)
    window.addEventListener('storage', syncLanguage)

    return () => {
      window.removeEventListener('ui-language-change', syncLanguage)
      window.removeEventListener('storage', syncLanguage)
    }
  }, [])

  const setLanguage = useCallback((value) => {
    const next = setStoredLanguage(value)
    setLanguageState(next)
  }, [])

  return { language, setLanguage }
}
