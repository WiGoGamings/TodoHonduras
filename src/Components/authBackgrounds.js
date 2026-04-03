const FALLBACK_SLIDES = [
  {
    image:
      'https://images.unsplash.com/photo-1496181133206-80ce9b88a853?auto=format&fit=crop&w=1800&q=80',
    title: 'Electronica premium para tu tienda',
    tagline: 'Campana oficial ventas-edniel',
  },
  {
    image:
      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=1800&q=80',
    title: 'Coleccion hogar con alto rendimiento comercial',
    tagline: 'Catalogo profesional y escalable',
  },
  {
    image:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=1800&q=80',
    title: 'Moda y deportiva para conversion constante',
    tagline: 'Publicidad estacional inteligente',
  },
]

const PRIORITY_CATEGORIES = ['electronica', 'ropa', 'hogar', 'electrodomesticos']

const toPriorityScore = (item) => {
  const category = String(item?.category || '').trim().toLowerCase()
  const priorityIndex = PRIORITY_CATEGORIES.indexOf(category)
  const categoryScore = priorityIndex === -1 ? PRIORITY_CATEGORIES.length : priorityIndex
  const priceScore = Number(item?.price || 0)

  return { categoryScore, priceScore }
}

const normalizeSlide = ({ image, title, subtitle, tagline }) => {
  const normalizedImage = String(image || '').trim()

  if (!normalizedImage) {
    return null
  }

  return {
    image: normalizedImage,
    title: String(title || 'Publicidad de productos').trim(),
    tagline: String(tagline || subtitle || 'Campana oficial ventas-edniel').trim(),
  }
}

const getJson = async (url) => {
  const response = await fetch(url)

  if (!response.ok) {
    throw new Error(`No se pudo cargar ${url}`)
  }

  return response.json()
}

export const loadAuthMarketingSlides = async () => {
  try {
    const [promotions, ads, products] = await Promise.all([
      getJson('/mock/promotions.json').catch(() => []),
      getJson('/mock/ads.json').catch(() => []),
      getJson('/mock/products.json').catch(() => []),
    ])

    const promotionSlides = Array.isArray(promotions)
      ? promotions.map((item) => normalizeSlide(item)).filter(Boolean)
      : []

    const adSlides = Array.isArray(ads)
      ? ads.map((item) => normalizeSlide(item)).filter(Boolean)
      : []

    const productSlides = Array.isArray(products)
      ? [...products]
          .sort((a, b) => {
            const aScore = toPriorityScore(a)
            const bScore = toPriorityScore(b)

            if (aScore.categoryScore !== bScore.categoryScore) {
              return aScore.categoryScore - bScore.categoryScore
            }

            return bScore.priceScore - aScore.priceScore
          })
          .slice(0, 6)
          .map((item) =>
            normalizeSlide({
              image: item.image,
              title: item.name,
              tagline: `Articulo premium ${String(item.category || 'catalogo').trim()} en ventas-edniel`,
            }),
          )
          .filter(Boolean)
      : []

    const slides = [...promotionSlides, ...adSlides, ...productSlides]

    return slides.length > 0 ? slides : FALLBACK_SLIDES
  } catch {
    return FALLBACK_SLIDES
  }
}

export const AUTH_SLIDE_INTERVAL_MS = 6000
