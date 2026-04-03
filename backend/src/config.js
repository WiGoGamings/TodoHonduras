import dotenv from 'dotenv'

dotenv.config()

const isProduction = process.env.NODE_ENV === 'production'

const jwtSecret = String(process.env.JWT_SECRET || '').trim()
const adminPassword = String(process.env.ADMIN_PASSWORD || '').trim()
const fieldEncryptionKey = String(process.env.FIELD_ENCRYPTION_KEY || '').trim()

const missingVars = []

if (!jwtSecret) {
  missingVars.push('JWT_SECRET')
}

if (!adminPassword) {
  missingVars.push('ADMIN_PASSWORD')
}

if (!fieldEncryptionKey) {
  missingVars.push('FIELD_ENCRYPTION_KEY')
}

if (missingVars.length > 0) {
  throw new Error(`Faltan variables de entorno requeridas: ${missingVars.join(', ')}`)
}

if (jwtSecret.length < 32) {
  throw new Error('JWT_SECRET debe tener al menos 32 caracteres')
}

if (adminPassword.length < 12) {
  throw new Error('ADMIN_PASSWORD debe tener al menos 12 caracteres')
}

const encryptionKeyBuffer = Buffer.from(fieldEncryptionKey, 'base64')

if (encryptionKeyBuffer.length !== 32) {
  throw new Error('FIELD_ENCRYPTION_KEY debe ser Base64 de 32 bytes (AES-256-GCM)')
}

export const config = {
  port: Number(process.env.PORT) || 5000,
  jwtSecret,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  cookieName: 'session_token',
  cookieMaxAgeMs: 7 * 24 * 60 * 60 * 1000,
  adminEmail: process.env.ADMIN_EMAIL || 'admin@ventas-edniel.com',
  adminPassword,
  fieldEncryptionKey,
  carrierTrackingEnabled: process.env.CARRIER_TRACKING_ENABLED === 'true',
  carrierProvider: process.env.CARRIER_PROVIDER || 'mock',
  easyPostApiKey: process.env.EASYPOST_API_KEY || '',
  upsClientId: process.env.UPS_CLIENT_ID || '',
  upsClientSecret: process.env.UPS_CLIENT_SECRET || '',
  fedexClientId: process.env.FEDEX_CLIENT_ID || '',
  fedexClientSecret: process.env.FEDEX_CLIENT_SECRET || '',
  isProduction,
}
