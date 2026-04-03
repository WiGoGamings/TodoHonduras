import { config } from '../config.js'

const defaultStatusMap = {
  pre_transit: 'preparing',
  in_transit: 'in-transit',
  out_for_delivery: 'out-for-delivery',
  delivered: 'delivered',
  available_for_pickup: 'out-for-delivery',
  return_to_sender: 'in-transit',
  failure: 'in-transit',
  unknown: 'in-transit',
}

const upsStatusMap = {
  delivered: 'delivered',
  'out for delivery': 'out-for-delivery',
  'on the way': 'in-transit',
  in_transit: 'in-transit',
  shipped: 'picked-up',
  origin_scan: 'picked-up',
  label_created: 'preparing',
}

const fedexStatusMap = {
  delivered: 'delivered',
  'on fedex vehicle for delivery': 'out-for-delivery',
  'at local fedex facility': 'in-transit',
  'in transit': 'in-transit',
  shipment_information_sent_to_fedex: 'preparing',
  picked_up: 'picked-up',
}

let upsTokenCache = {
  token: '',
  expiresAt: 0,
}

let fedexTokenCache = {
  token: '',
  expiresAt: 0,
}

const toIsoString = (value) => {
  if (!value) {
    return ''
  }

  const date = new Date(value)

  if (Number.isNaN(date.getTime())) {
    return ''
  }

  return date.toISOString()
}

const normalizeLocation = (location) => {
  if (!location) {
    return 'Ubicacion no disponible'
  }

  const parts = [location.city, location.state, location.country].filter(Boolean)

  return parts.length > 0 ? parts.join(', ') : 'Ubicacion no disponible'
}

const formatCarrierCode = (shippingCompany) => {
  if (!shippingCompany) {
    return ''
  }

  const normalized = shippingCompany.toLowerCase()

  if (normalized.includes('ups')) return 'ups'
  if (normalized.includes('fedex')) return 'fedex'
  if (normalized.includes('usps')) return 'usps'
  if (normalized.includes('dhl')) return 'dhl'

  return ''
}

const requestJson = async (url, options = {}) => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 5000)

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`HTTP ${response.status}`)
    }

    return await response.json()
  } finally {
    clearTimeout(timeout)
  }
}

const normalizeFreeTextStatus = (value, sourceMap) => {
  const safe = String(value || '').trim().toLowerCase()

  if (!safe) {
    return 'in-transit'
  }

  if (sourceMap[safe]) {
    return sourceMap[safe]
  }

  if (safe.includes('delivered') || safe.includes('entregado')) return 'delivered'
  if (safe.includes('out for delivery') || safe.includes('reparto')) return 'out-for-delivery'
  if (safe.includes('transit') || safe.includes('camino')) return 'in-transit'
  if (safe.includes('pickup') || safe.includes('picked')) return 'picked-up'

  return 'preparing'
}

const progressByStatus = (status) => {
  if (status === 'preparing') return 20
  if (status === 'picked-up') return 40
  if (status === 'in-transit') return 65
  if (status === 'out-for-delivery') return 90
  if (status === 'delivered') return 100
  return 10
}

const fetchEasyPostTracker = async ({ carrier, trackingCode }) => {
  if (!config.easyPostApiKey) {
    throw new Error('EASYPOST_API_KEY no configurada')
  }

  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 4500)

  try {
    const response = await fetch('https://api.easypost.com/v2/trackers', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.easyPostApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        tracker: {
          tracking_code: trackingCode,
          ...(carrier ? { carrier } : {}),
        },
      }),
      signal: controller.signal,
    })

    if (!response.ok) {
      throw new Error(`EasyPost respondio ${response.status}`)
    }

    const payload = await response.json()

    return payload?.tracker || null
  } finally {
    clearTimeout(timeout)
  }
}

const getUpsToken = async () => {
  const now = Date.now()

  if (upsTokenCache.token && upsTokenCache.expiresAt > now + 30000) {
    return upsTokenCache.token
  }

  if (!config.upsClientId || !config.upsClientSecret) {
    throw new Error('UPS credentials no configuradas')
  }

  const basicAuth = Buffer.from(`${config.upsClientId}:${config.upsClientSecret}`).toString('base64')

  const payload = await requestJson('https://onlinetools.ups.com/security/v1/oauth/token', {
    method: 'POST',
    headers: {
      Authorization: `Basic ${basicAuth}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: 'grant_type=client_credentials',
  })

  const expiresIn = Number(payload?.expires_in) || 3600
  upsTokenCache = {
    token: payload?.access_token || '',
    expiresAt: now + expiresIn * 1000,
  }

  return upsTokenCache.token
}

const fetchUpsTracker = async (trackingCode) => {
  const token = await getUpsToken()
  const payload = await requestJson(`https://onlinetools.ups.com/api/track/v1/details/${encodeURIComponent(trackingCode)}`, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${token}`,
      transId: `ventas-edniel-${Date.now()}`,
      transactionSrc: 'ventas-edniel',
    },
  })

  return payload
}

const getFedExToken = async () => {
  const now = Date.now()

  if (fedexTokenCache.token && fedexTokenCache.expiresAt > now + 30000) {
    return fedexTokenCache.token
  }

  if (!config.fedexClientId || !config.fedexClientSecret) {
    throw new Error('FedEx credentials no configuradas')
  }

  const body = new URLSearchParams()
  body.set('grant_type', 'client_credentials')
  body.set('client_id', config.fedexClientId)
  body.set('client_secret', config.fedexClientSecret)

  const payload = await requestJson('https://apis.fedex.com/oauth/token', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body.toString(),
  })

  const expiresIn = Number(payload?.expires_in) || 3600
  fedexTokenCache = {
    token: payload?.access_token || '',
    expiresAt: now + expiresIn * 1000,
  }

  return fedexTokenCache.token
}

const fetchFedExTracker = async (trackingCode) => {
  const token = await getFedExToken()

  return await requestJson('https://apis.fedex.com/track/v1/trackingnumbers', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      includeDetailedScans: true,
      trackingInfo: [
        {
          trackingNumberInfo: {
            trackingNumber: trackingCode,
          },
        },
      ],
    }),
  })
}

const normalizeEasyPostTracker = (tracker) => {
  if (!tracker) {
    return null
  }

  const details = Array.isArray(tracker.tracking_details) ? tracker.tracking_details : []
  const sorted = details
    .map((item) => ({
      ...item,
      datetime_iso: toIsoString(item.datetime),
    }))
    .sort((a, b) => {
      const dateA = new Date(a.datetime_iso || 0).getTime()
      const dateB = new Date(b.datetime_iso || 0).getTime()
      return dateA - dateB
    })

  const events = sorted.map((item, index) => {
    const mappedKey = defaultStatusMap[item.status] || 'in-transit'

    return {
      key: `${mappedKey}-${index}`,
      label: item.message || 'Actualizacion de rastreo',
      location: normalizeLocation(item.tracking_location),
      completed: true,
      occurred_at: item.datetime_iso,
      planned_for: item.datetime_iso,
    }
  })

  const latest = sorted.length > 0 ? sorted[sorted.length - 1] : null
  const currentStatus = defaultStatusMap[tracker.status] || 'in-transit'
  const currentLocation = normalizeLocation(latest?.tracking_location)
  const currentLabel = latest?.message || tracker.status_detail || 'En seguimiento'

  return {
    currentStatus,
    currentLabel,
    currentLocation,
    progress: currentStatus === 'delivered' ? 100 : 70,
    carrierName: tracker.carrier || '',
    trackingCode: tracker.tracking_code || '',
    estimatedDeliveryAt: toIsoString(tracker.est_delivery_date),
    events,
    source: 'easypost',
  }
}

const normalizeUpsTracker = (payload, trackingCode) => {
  const shipment = payload?.trackResponse?.shipment?.[0]
  const packageInfo = shipment?.package?.[0]
  const activities = Array.isArray(packageInfo?.activity) ? packageInfo.activity : []
  const sorted = [...activities].sort((a, b) => {
    const dateA = new Date(`${a.date || ''}T${a.time || '00:00:00'}`).getTime()
    const dateB = new Date(`${b.date || ''}T${b.time || '00:00:00'}`).getTime()
    return dateA - dateB
  })

  const events = sorted.map((item, index) => {
    const statusText = item?.status?.description || item?.status?.type || ''
    const mapped = normalizeFreeTextStatus(statusText, upsStatusMap)
    const city = item?.location?.address?.city
    const state = item?.location?.address?.stateProvince
    const country = item?.location?.address?.country
    const location = [city, state, country].filter(Boolean).join(', ') || 'Ubicacion no disponible'
    const dateIso = toIsoString(`${item.date || ''}T${item.time || '00:00:00'}`)

    return {
      key: `${mapped}-${index}`,
      label: statusText || 'Actualizacion UPS',
      location,
      completed: true,
      occurred_at: dateIso,
      planned_for: dateIso,
    }
  })

  const latest = events.length > 0 ? events[events.length - 1] : null
  const latestStatus = latest ? normalizeFreeTextStatus(latest.label, upsStatusMap) : 'in-transit'

  return {
    currentStatus: latestStatus,
    currentLabel: latest?.label || 'En seguimiento UPS',
    currentLocation: latest?.location || 'Ubicacion no disponible',
    progress: progressByStatus(latestStatus),
    carrierName: 'UPS',
    trackingCode,
    estimatedDeliveryAt: '',
    events,
    source: 'ups',
  }
}

const normalizeFedExTracker = (payload, trackingCode) => {
  const result = payload?.output?.completeTrackResults?.[0]
  const detail = result?.trackResults?.[0]
  const scans = Array.isArray(detail?.scanEvents) ? detail.scanEvents : []
  const sorted = [...scans].sort((a, b) => new Date(a.date || 0).getTime() - new Date(b.date || 0).getTime())

  const events = sorted.map((item, index) => {
    const statusText = item.eventDescription || item.derivedStatus || ''
    const mapped = normalizeFreeTextStatus(statusText || item.eventType, fedexStatusMap)
    const location = normalizeLocation(item.scanLocation || item.location)
    const dateIso = toIsoString(item.date)

    return {
      key: `${mapped}-${index}`,
      label: statusText || 'Actualizacion FedEx',
      location,
      completed: true,
      occurred_at: dateIso,
      planned_for: dateIso,
    }
  })

  const statusText = detail?.latestStatusDetail?.description || detail?.latestStatusDetail?.statusByLocale || ''
  const latestStatus = normalizeFreeTextStatus(statusText, fedexStatusMap)
  const latest = events.length > 0 ? events[events.length - 1] : null

  return {
    currentStatus: latestStatus,
    currentLabel: statusText || latest?.label || 'En seguimiento FedEx',
    currentLocation: latest?.location || 'Ubicacion no disponible',
    progress: progressByStatus(latestStatus),
    carrierName: 'FedEx',
    trackingCode,
    estimatedDeliveryAt: toIsoString(detail?.estimatedDeliveryTimeWindow?.window?.ends),
    events,
    source: 'fedex',
  }
}

const detectProviderByCarrier = (shippingCompany, trackingCode) => {
  const carrierCode = formatCarrierCode(shippingCompany)

  if (carrierCode === 'ups') {
    return 'ups'
  }

  if (carrierCode === 'fedex') {
    return 'fedex'
  }

  if (/^1Z/i.test(trackingCode || '')) {
    return 'ups'
  }

  if (/^\d{12,20}$/.test(trackingCode || '')) {
    return 'fedex'
  }

  return 'easypost'
}

const resolveByProvider = async ({ provider, shippingCompany, trackingCode }) => {
  if (provider === 'easypost') {
    const carrierCode = formatCarrierCode(shippingCompany)
    const tracker = await fetchEasyPostTracker({
      carrier: carrierCode,
      trackingCode,
    })

    return normalizeEasyPostTracker(tracker)
  }

  if (provider === 'ups') {
    const payload = await fetchUpsTracker(trackingCode)
    return normalizeUpsTracker(payload, trackingCode)
  }

  if (provider === 'fedex') {
    const payload = await fetchFedExTracker(trackingCode)
    return normalizeFedExTracker(payload, trackingCode)
  }

  return null
}

export const canUseLiveTracking = () =>
  config.carrierTrackingEnabled && ['easypost', 'ups', 'fedex', 'auto'].includes(config.carrierProvider)

export const resolveLiveTracking = async ({ shippingCompany, trackingCode }) => {
  if (!canUseLiveTracking()) {
    return null
  }

  if (!trackingCode || trackingCode.startsWith('TRK-')) {
    return null
  }

  const configuredProvider = config.carrierProvider
  const dynamicProvider = detectProviderByCarrier(shippingCompany, trackingCode)

  const providerChain =
    configuredProvider === 'auto'
      ? [dynamicProvider, 'easypost']
      : [configuredProvider]

  for (const provider of providerChain) {
    try {
      const normalized = await resolveByProvider({ provider, shippingCompany, trackingCode })

      if (normalized) {
        return normalized
      }
    } catch {
      // Continue to next provider in chain.
    }
  }

  return null
}
