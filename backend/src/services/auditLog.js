import { run } from '../db.js'
import { encryptField } from '../security/fieldCrypto.js'

const toSafeJson = (value) => {
  try {
    return JSON.stringify(value || {})
  } catch {
    return '{}'
  }
}

export const logUserActivity = async ({
  req,
  userId = null,
  eventType,
  email = '',
  phone = '',
  metadata = {},
}) => {
  if (!eventType) {
    return
  }

  const ipRaw = req.headers['x-forwarded-for'] || req.ip || req.socket?.remoteAddress || ''
  const ip = String(Array.isArray(ipRaw) ? ipRaw[0] : ipRaw)
    .split(',')[0]
    .trim()
    .slice(0, 120)

  const userAgent = String(req.headers['user-agent'] || '').slice(0, 260)

  try {
    await run(
      `
      INSERT INTO user_activity_log (
        user_id,
        event_type,
        email,
        phone,
        metadata_json,
        ip,
        user_agent,
        created_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        userId,
        eventType,
        encryptField(email),
        encryptField(phone),
        toSafeJson(metadata),
        ip,
        userAgent,
        new Date().toISOString(),
      ],
    )
  } catch {
    // Audit logs should never break core auth/checkout flows.
  }
}
