import path from 'node:path'
import fs from 'node:fs'
import { Router } from 'express'
import multer from 'multer'
import { requireAuth, requireAdmin } from '../middleware/auth.js'

const router = Router()
const allowedImageExtensions = new Set([
  '.jpg',
  '.jpeg',
  '.png',
  '.webp',
  '.gif',
  '.svg',
  '.heic',
  '.heif',
  '.avif',
])

const uploadsDir = path.resolve(process.cwd(), 'backend', 'uploads')

if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true })
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadsDir),
  filename: (_req, file, cb) => {
    const extension = path.extname(file.originalname || '').toLowerCase() || '.jpg'
    const safeBase = path
      .basename(file.originalname || 'image', extension)
      .toLowerCase()
      .replace(/[^a-z0-9-_]/g, '-')
      .slice(0, 36)
    const timestamp = Date.now()
    cb(null, `${safeBase || 'image'}-${timestamp}${extension}`)
  },
})

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const mimetype = String(file.mimetype || '').toLowerCase()
    const extension = path.extname(file.originalname || '').toLowerCase()
    const isImageByMime = mimetype.startsWith('image/')
    const isImageByExtension = allowedImageExtensions.has(extension)

    if (!isImageByMime && !isImageByExtension) {
      cb(new Error('Solo se permiten archivos de imagen'))
      return
    }

    cb(null, true)
  },
})

router.post('/image', requireAuth, requireAdmin, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No se envio ninguna imagen' })
  }

  const imageUrl = `/uploads/${req.file.filename}`

  return res.status(201).json({
    message: 'Imagen subida correctamente',
    url: imageUrl,
  })
})

router.post('/profile-image', requireAuth, upload.single('image'), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: 'No se envio ninguna imagen' })
  }

  const imageUrl = `/uploads/${req.file.filename}`

  return res.status(201).json({
    message: 'Foto de perfil subida correctamente',
    url: imageUrl,
  })
})

router.use((error, _req, res, next) => {
  if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ message: 'La imagen supera el maximo permitido (5MB).' })
  }

  if (error instanceof Error && error.message) {
    return res.status(400).json({ message: error.message })
  }

  return next(error)
})

export default router
