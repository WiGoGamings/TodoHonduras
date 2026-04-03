import { Router } from 'express'
import { all, get } from '../db.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'
import { decryptField } from '../security/fieldCrypto.js'

const router = Router()

const safeJsonParse = (value) => {
  try {
    return JSON.parse(String(value || '{}'))
  } catch {
    return {}
  }
}

router.get('/private-dashboard', requireAuth, requireAdmin, async (_req, res) => {
  try {
    const overviewRaw = await get(
      `
      SELECT
        (SELECT COUNT(*) FROM users) AS users_total,
        (SELECT COUNT(*) FROM users WHERE datetime(created_at) >= datetime('now', '-7 day')) AS users_new_7d,
        (SELECT COUNT(DISTINCT order_group_id) FROM orders WHERE status = 'paid') AS paid_orders_total,
        (SELECT COALESCE(SUM(total_price), 0) FROM orders WHERE status = 'paid') AS revenue_total,
        (SELECT COUNT(DISTINCT order_group_id) FROM orders WHERE status = 'paid' AND date(created_at) = date('now')) AS paid_orders_today,
        (SELECT COALESCE(SUM(total_price), 0) FROM orders WHERE status = 'paid' AND date(created_at) = date('now')) AS revenue_today
      `,
    )

    const salesHistory = await all(
      `
      SELECT
        date(created_at) AS date,
        COUNT(DISTINCT order_group_id) AS orders,
        COALESCE(SUM(total_price), 0) AS revenue
      FROM orders
      WHERE status = 'paid' AND datetime(created_at) >= datetime('now', '-30 day')
      GROUP BY date(created_at)
      ORDER BY date(created_at) DESC
      `,
    )

    const userRegistryRows = await all(
      `
      SELECT id, email, full_name, phone, is_admin, created_at, updated_at
      FROM users
      ORDER BY datetime(created_at) DESC
      LIMIT 120
      `,
    )

    const activityRows = await all(
      `
      SELECT l.id, l.user_id, l.event_type, l.email, l.phone, l.metadata_json, l.ip, l.user_agent, l.created_at, u.email AS account_email
      FROM user_activity_log l
      LEFT JOIN users u ON u.id = l.user_id
      ORDER BY datetime(l.created_at) DESC
      LIMIT 180
      `,
    )

    const paidOrders = Number(overviewRaw?.paid_orders_total || 0)
    const revenueTotal = Number(overviewRaw?.revenue_total || 0)

    return res.json({
      overview: {
        usersTotal: Number(overviewRaw?.users_total || 0),
        usersNew7d: Number(overviewRaw?.users_new_7d || 0),
        paidOrdersTotal: paidOrders,
        revenueTotal,
        paidOrdersToday: Number(overviewRaw?.paid_orders_today || 0),
        revenueToday: Number(overviewRaw?.revenue_today || 0),
        averageTicket: paidOrders > 0 ? revenueTotal / paidOrders : 0,
      },
      salesHistory: salesHistory.map((row) => ({
        date: row.date,
        orders: Number(row.orders || 0),
        revenue: Number(row.revenue || 0),
      })),
      userRegistry: userRegistryRows.map((row) => ({
        id: row.id,
        email: row.email,
        fullName: decryptField(row.full_name),
        phone: decryptField(row.phone),
        isAdmin: Number(row.is_admin) === 1,
        createdAt: row.created_at,
        updatedAt: row.updated_at,
      })),
      activityLog: activityRows.map((row) => ({
        id: row.id,
        userId: row.user_id,
        eventType: row.event_type,
        email: decryptField(row.email),
        phone: decryptField(row.phone),
        accountEmail: row.account_email,
        metadata: safeJsonParse(row.metadata_json),
        ip: row.ip,
        userAgent: row.user_agent,
        createdAt: row.created_at,
      })),
    })
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el panel privado admin' })
  }
})

export default router
