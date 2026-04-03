import path from 'node:path'
import { readFile } from 'node:fs/promises'
import bcrypt from 'bcrypt'
import sqlite3 from 'sqlite3'
import { config } from './config.js'

const dbPath = path.resolve(process.cwd(), 'backend', 'data', 'app.db')
const sqlite = sqlite3.verbose()

const db = new sqlite.Database(dbPath)

export const run = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.run(sql, params, function onRun(error) {
      if (error) {
        reject(error)
        return
      }

      resolve({ id: this.lastID, changes: this.changes })
    })
  })

export const get = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.get(sql, params, (error, row) => {
      if (error) {
        reject(error)
        return
      }

      resolve(row)
    })
  })

export const all = (sql, params = []) =>
  new Promise((resolve, reject) => {
    db.all(sql, params, (error, rows) => {
      if (error) {
        reject(error)
        return
      }

      resolve(rows)
    })
  })

export const initializeDb = async () => {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      is_admin INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    )
  `)

  const userColumns = await all('PRAGMA table_info(users)')
  const hasAdminColumn = userColumns.some((column) => column.name === 'is_admin')
  const hasFullNameColumn = userColumns.some((column) => column.name === 'full_name')
  const hasPhoneColumn = userColumns.some((column) => column.name === 'phone')
  const hasAddressColumn = userColumns.some((column) => column.name === 'address')
  const hasProfileImageColumn = userColumns.some((column) => column.name === 'profile_image')
  const hasUpdatedAtColumn = userColumns.some((column) => column.name === 'updated_at')

  if (!hasAdminColumn) {
    await run('ALTER TABLE users ADD COLUMN is_admin INTEGER NOT NULL DEFAULT 0')
  }

  if (!hasFullNameColumn) {
    await run("ALTER TABLE users ADD COLUMN full_name TEXT NOT NULL DEFAULT ''")
  }

  if (!hasPhoneColumn) {
    await run("ALTER TABLE users ADD COLUMN phone TEXT NOT NULL DEFAULT ''")
  }

  if (!hasAddressColumn) {
    await run("ALTER TABLE users ADD COLUMN address TEXT NOT NULL DEFAULT ''")
  }

  if (!hasProfileImageColumn) {
    await run("ALTER TABLE users ADD COLUMN profile_image TEXT NOT NULL DEFAULT ''")
  }

  if (!hasUpdatedAtColumn) {
    await run("ALTER TABLE users ADD COLUMN updated_at TEXT NOT NULL DEFAULT ''")
  }

  await run(
    `
    UPDATE users
    SET updated_at = CASE
      WHEN updated_at = '' THEN created_at
      ELSE updated_at
    END
    `,
  )

  await run(`
    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      order_group_id TEXT NOT NULL DEFAULT '',
      product_id TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      unit_price REAL NOT NULL,
      total_price REAL NOT NULL,
      status TEXT NOT NULL,
      payment_method TEXT NOT NULL DEFAULT '',
      payment_reference TEXT NOT NULL DEFAULT '',
      payment_verified_at TEXT NOT NULL DEFAULT '',
      shipping_company TEXT NOT NULL DEFAULT '',
      tracking_code TEXT NOT NULL DEFAULT '',
      tracking_status TEXT NOT NULL DEFAULT 'pending-payment',
      estimated_delivery_at TEXT NOT NULL DEFAULT '',
      package_weight_kg REAL NOT NULL DEFAULT 0,
      package_dimensions TEXT NOT NULL DEFAULT '',
      delivery_address TEXT NOT NULL DEFAULT '',
      last_tracking_update TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `)

  const orderColumns = await all('PRAGMA table_info(orders)')
  const hasOrderGroupColumn = orderColumns.some((column) => column.name === 'order_group_id')
  const hasPaymentMethodColumn = orderColumns.some((column) => column.name === 'payment_method')
  const hasPaymentReferenceColumn = orderColumns.some((column) => column.name === 'payment_reference')
  const hasPaymentVerifiedAtColumn = orderColumns.some((column) => column.name === 'payment_verified_at')
  const hasShippingCompanyColumn = orderColumns.some((column) => column.name === 'shipping_company')
  const hasTrackingCodeColumn = orderColumns.some((column) => column.name === 'tracking_code')
  const hasTrackingStatusColumn = orderColumns.some((column) => column.name === 'tracking_status')
  const hasEstimatedDeliveryColumn = orderColumns.some((column) => column.name === 'estimated_delivery_at')
  const hasPackageWeightColumn = orderColumns.some((column) => column.name === 'package_weight_kg')
  const hasPackageDimensionsColumn = orderColumns.some((column) => column.name === 'package_dimensions')
  const hasDeliveryAddressColumn = orderColumns.some((column) => column.name === 'delivery_address')
  const hasLastTrackingUpdateColumn = orderColumns.some((column) => column.name === 'last_tracking_update')

  if (!hasOrderGroupColumn) {
    await run("ALTER TABLE orders ADD COLUMN order_group_id TEXT NOT NULL DEFAULT ''")
  }

  if (!hasPaymentMethodColumn) {
    await run("ALTER TABLE orders ADD COLUMN payment_method TEXT NOT NULL DEFAULT ''")
  }

  if (!hasPaymentReferenceColumn) {
    await run("ALTER TABLE orders ADD COLUMN payment_reference TEXT NOT NULL DEFAULT ''")
  }

  if (!hasPaymentVerifiedAtColumn) {
    await run("ALTER TABLE orders ADD COLUMN payment_verified_at TEXT NOT NULL DEFAULT ''")
  }

  if (!hasShippingCompanyColumn) {
    await run("ALTER TABLE orders ADD COLUMN shipping_company TEXT NOT NULL DEFAULT ''")
  }

  if (!hasTrackingCodeColumn) {
    await run("ALTER TABLE orders ADD COLUMN tracking_code TEXT NOT NULL DEFAULT ''")
  }

  if (!hasTrackingStatusColumn) {
    await run("ALTER TABLE orders ADD COLUMN tracking_status TEXT NOT NULL DEFAULT 'pending-payment'")
  }

  if (!hasEstimatedDeliveryColumn) {
    await run("ALTER TABLE orders ADD COLUMN estimated_delivery_at TEXT NOT NULL DEFAULT ''")
  }

  if (!hasPackageWeightColumn) {
    await run('ALTER TABLE orders ADD COLUMN package_weight_kg REAL NOT NULL DEFAULT 0')
  }

  if (!hasPackageDimensionsColumn) {
    await run("ALTER TABLE orders ADD COLUMN package_dimensions TEXT NOT NULL DEFAULT ''")
  }

  if (!hasDeliveryAddressColumn) {
    await run("ALTER TABLE orders ADD COLUMN delivery_address TEXT NOT NULL DEFAULT ''")
  }

  if (!hasLastTrackingUpdateColumn) {
    await run("ALTER TABLE orders ADD COLUMN last_tracking_update TEXT NOT NULL DEFAULT ''")
  }

  await run(`
    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      subcategory TEXT NOT NULL,
      catalog_size TEXT NOT NULL,
      features_json TEXT NOT NULL,
      description TEXT NOT NULL,
      price REAL NOT NULL,
      discount_percent INTEGER NOT NULL DEFAULT 0,
      is_sponsored INTEGER NOT NULL DEFAULT 0,
      image TEXT NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    )
  `)

  const productColumns = await all('PRAGMA table_info(products)')
  const hasDiscountPercentColumn = productColumns.some((column) => column.name === 'discount_percent')
  const hasIsSponsoredColumn = productColumns.some((column) => column.name === 'is_sponsored')

  if (!hasDiscountPercentColumn) {
    await run('ALTER TABLE products ADD COLUMN discount_percent INTEGER NOT NULL DEFAULT 0')
  }

  if (!hasIsSponsoredColumn) {
    await run('ALTER TABLE products ADD COLUMN is_sponsored INTEGER NOT NULL DEFAULT 0')
  }

  await run(`
    UPDATE products
    SET discount_percent = CASE
      WHEN discount_percent > 0 THEN discount_percent
      WHEN price <= 0 THEN 0
      WHEN price < 50 THEN 10
      WHEN price < 200 THEN 15
      ELSE 20
    END
  `)

  await run(
    "UPDATE products SET is_sponsored = 1 WHERE id IN ('p-102', 'p-108', 'p-115')",
  )

  await run(`
    CREATE TABLE IF NOT EXISTS user_payment_methods (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL,
      method_type TEXT NOT NULL,
      label TEXT NOT NULL,
      holder_name TEXT NOT NULL,
      card_brand TEXT NOT NULL DEFAULT '',
      card_last4 TEXT NOT NULL DEFAULT '',
      wallet_provider TEXT NOT NULL DEFAULT '',
      wallet_account TEXT NOT NULL DEFAULT '',
      is_default INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `)

  await run(`
    CREATE TABLE IF NOT EXISTS user_activity_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      event_type TEXT NOT NULL,
      email TEXT NOT NULL DEFAULT '',
      phone TEXT NOT NULL DEFAULT '',
      metadata_json TEXT NOT NULL DEFAULT '{}',
      ip TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id)
    )
  `)

  const adminUser = await get('SELECT id, is_admin FROM users WHERE email = ?', [config.adminEmail])

  if (!adminUser) {
    const passwordHash = await bcrypt.hash(config.adminPassword, 12)

    await run(
      'INSERT INTO users (email, password_hash, is_admin, created_at) VALUES (?, ?, ?, ?)',
      [config.adminEmail, passwordHash, 1, new Date().toISOString()],
    )
  } else if (!Number(adminUser.is_admin)) {
    await run('UPDATE users SET is_admin = 1 WHERE id = ?', [adminUser.id])
  }

  const productCount = await get('SELECT COUNT(*) as count FROM products')

  if (!productCount || Number(productCount.count) === 0) {
    const seedPath = path.resolve(process.cwd(), 'public', 'mock', 'products.json')
    const raw = await readFile(seedPath, 'utf8')
    const seedProducts = JSON.parse(raw)
    const createdAt = new Date().toISOString()

    if (Array.isArray(seedProducts)) {
      for (const product of seedProducts) {
        if (!product?.id) {
          continue
        }

        await run(
          `
          INSERT INTO products (
            id,
            name,
            category,
            subcategory,
            catalog_size,
            features_json,
            description,
            price,
            discount_percent,
            is_sponsored,
            image,
            created_at,
            updated_at
          )
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          `,
          [
            product.id,
            String(product.name || '').trim(),
            String(product.category || 'electronica').trim(),
            String(product.subcategory || 'General').trim(),
            String(product.catalogSize || 'medium').trim(),
            JSON.stringify(Array.isArray(product.features) ? product.features : []),
            String(product.description || '').trim(),
            Number(product.price) || 0,
            Number(product.discountPercent) || 0,
            Number(product.isSponsored) ? 1 : 0,
            String(product.image || '').trim(),
            createdAt,
            createdAt,
          ],
        )
      }
    }
  }
}
