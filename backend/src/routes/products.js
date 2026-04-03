import { Router } from 'express'
import { z } from 'zod'
import { all, get, run } from '../db.js'
import { requireAuth, requireAdmin } from '../middleware/auth.js'

const router = Router()

const isValidImageReference = (value) => {
  const normalized = String(value || '').trim()

  if (!normalized) {
    return false
  }

  if (normalized.startsWith('/uploads/')) {
    return true
  }

  try {
    const parsed = new URL(normalized)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

const productSchema = z.object({
  name: z.string().trim().min(2, 'El nombre es obligatorio').max(120),
  category: z
    .string()
    .trim()
    .min(2, 'La categoria debe tener al menos 2 caracteres')
    .max(60, 'La categoria no puede superar 60 caracteres'),
  subcategory: z
    .string()
    .trim()
    .min(2, 'La subcategoria debe tener al menos 2 caracteres')
    .max(60, 'La subcategoria no puede superar 60 caracteres'),
  catalogSize: z.enum(['small', 'medium', 'large']),
  features: z
    .array(
      z
        .string()
        .trim()
        .min(2, 'Cada feature debe tener al menos 2 caracteres')
        .max(40, 'Cada feature no puede superar 40 caracteres'),
    )
    .max(10, 'No puedes agregar mas de 10 features'),
  description: z
    .string()
    .trim()
    .min(10, 'La descripcion debe tener al menos 10 caracteres')
    .max(400, 'La descripcion no puede superar 400 caracteres'),
  price: z
    .coerce
    .number()
    .min(0, 'El precio no puede ser negativo')
    .max(100000, 'El precio no puede superar 100000'),
  discountPercent: z
    .coerce
    .number()
    .int('El descuento debe ser entero')
    .min(0, 'El descuento no puede ser negativo')
    .max(95, 'El descuento no puede superar 95%')
    .default(0),
  isSponsored: z.coerce.boolean().default(false),
  image: z
    .string()
    .trim()
    .min(1, 'Debes agregar una imagen')
    .refine(
      isValidImageReference,
      'La imagen debe ser una URL valida o una ruta interna de /uploads/',
    ),
})

const parseProductRow = (row) => ({
  id: row.id,
  name: row.name,
  category: row.category,
  subcategory: row.subcategory,
  catalogSize: row.catalog_size,
  features: (() => {
    try {
      const parsed = JSON.parse(row.features_json)
      return Array.isArray(parsed) ? parsed : []
    } catch {
      return []
    }
  })(),
  description: row.description,
  price: String(Number(row.price || 0).toFixed(2)),
  discountPercent: Number(row.discount_percent || 0),
  isSponsored: Number(row.is_sponsored) === 1,
  image: row.image,
  createdAt: row.created_at,
  updatedAt: row.updated_at,
})

const nextProductId = () => `p-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`

router.get('/', async (_req, res) => {
  try {
    const products = await all(
      `
      SELECT id, name, category, subcategory, catalog_size, features_json, description, price, discount_percent, is_sponsored, image, created_at, updated_at
      FROM products
      ORDER BY datetime(updated_at) DESC, id DESC
      `,
    )

    return res.json({ products: products.map(parseProductRow) })
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el catalogo' })
  }
})

router.get('/:id', async (req, res) => {
  try {
    const product = await get(
      `
      SELECT id, name, category, subcategory, catalog_size, features_json, description, price, discount_percent, is_sponsored, image, created_at, updated_at
      FROM products
      WHERE id = ?
      `,
      [req.params.id],
    )

    if (!product) {
      return res.status(404).json({ message: 'Producto no encontrado' })
    }

    return res.json({ product: parseProductRow(product) })
  } catch {
    return res.status(500).json({ message: 'No se pudo cargar el producto' })
  }
})

router.post('/', requireAuth, requireAdmin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Datos invalidos' })
  }

  const product = parsed.data
  const id = nextProductId()
  const now = new Date().toISOString()

  try {
    await run(
      `
      INSERT INTO products (
        id, name, category, subcategory, catalog_size, features_json, description, price, discount_percent, is_sponsored, image, created_at, updated_at
      )
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `,
      [
        id,
        product.name,
        product.category,
        product.subcategory,
        product.catalogSize,
        JSON.stringify(product.features),
        product.description,
        product.price,
        product.discountPercent,
        product.isSponsored ? 1 : 0,
        product.image,
        now,
        now,
      ],
    )

    const created = await get(
      `
      SELECT id, name, category, subcategory, catalog_size, features_json, description, price, discount_percent, is_sponsored, image, created_at, updated_at
      FROM products
      WHERE id = ?
      `,
      [id],
    )

    return res.status(201).json({ message: 'Producto creado', product: parseProductRow(created) })
  } catch {
    return res.status(500).json({ message: 'No se pudo crear el producto' })
  }
})

router.put('/:id', requireAuth, requireAdmin, async (req, res) => {
  const parsed = productSchema.safeParse(req.body)

  if (!parsed.success) {
    return res.status(400).json({ message: parsed.error.issues[0]?.message || 'Datos invalidos' })
  }

  const product = parsed.data

  try {
    const exists = await get('SELECT id FROM products WHERE id = ?', [req.params.id])

    if (!exists) {
      return res.status(404).json({ message: 'Producto no encontrado' })
    }

    await run(
      `
      UPDATE products
      SET name = ?, category = ?, subcategory = ?, catalog_size = ?, features_json = ?, description = ?, price = ?, discount_percent = ?, is_sponsored = ?, image = ?, updated_at = ?
      WHERE id = ?
      `,
      [
        product.name,
        product.category,
        product.subcategory,
        product.catalogSize,
        JSON.stringify(product.features),
        product.description,
        product.price,
        product.discountPercent,
        product.isSponsored ? 1 : 0,
        product.image,
        new Date().toISOString(),
        req.params.id,
      ],
    )

    const updated = await get(
      `
      SELECT id, name, category, subcategory, catalog_size, features_json, description, price, discount_percent, is_sponsored, image, created_at, updated_at
      FROM products
      WHERE id = ?
      `,
      [req.params.id],
    )

    return res.json({ message: 'Producto actualizado', product: parseProductRow(updated) })
  } catch {
    return res.status(500).json({ message: 'No se pudo actualizar el producto' })
  }
})

router.delete('/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    const result = await run('DELETE FROM products WHERE id = ?', [req.params.id])

    if (!result.changes) {
      return res.status(404).json({ message: 'Producto no encontrado' })
    }

    return res.json({ message: 'Producto eliminado' })
  } catch {
    return res.status(500).json({ message: 'No se pudo eliminar el producto' })
  }
})

export default router
