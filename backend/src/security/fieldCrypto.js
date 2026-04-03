import crypto from 'node:crypto'
import { config } from '../config.js'

const ENCRYPTION_PREFIX = 'enc:v1:'

const decodeKey = () => {
  const raw = String(config.fieldEncryptionKey || '').trim()

  if (!raw) {
    return null
  }

  try {
    const key = Buffer.from(raw, 'base64')
    return key.length === 32 ? key : null
  } catch {
    return null
  }
}

const encryptionKey = decodeKey()

export const encryptField = (value) => {
  const plain = String(value || '')

  if (!plain || !encryptionKey) {
    return plain
  }

  if (plain.startsWith(ENCRYPTION_PREFIX)) {
    return plain
  }

  const iv = crypto.randomBytes(12)
  const cipher = crypto.createCipheriv('aes-256-gcm', encryptionKey, iv)
  const encrypted = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()

  return `${ENCRYPTION_PREFIX}${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`
}

export const decryptField = (value) => {
  const input = String(value || '')

  if (!input || !encryptionKey || !input.startsWith(ENCRYPTION_PREFIX)) {
    return input
  }

  const payload = input.slice(ENCRYPTION_PREFIX.length)
  const parts = payload.split(':')

  if (parts.length !== 3) {
    return input
  }

  try {
    const [ivB64, tagB64, encryptedB64] = parts
    const iv = Buffer.from(ivB64, 'base64')
    const tag = Buffer.from(tagB64, 'base64')
    const encrypted = Buffer.from(encryptedB64, 'base64')

    const decipher = crypto.createDecipheriv('aes-256-gcm', encryptionKey, iv)
    decipher.setAuthTag(tag)

    const decrypted = Buffer.concat([decipher.update(encrypted), decipher.final()])
    return decrypted.toString('utf8')
  } catch {
    return input
  }
}
