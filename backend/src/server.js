import cookieParser from 'cookie-parser'
import cors from 'cors'
import express from 'express'
import helmet from 'helmet'
import path from 'node:path'
import { config } from './config.js'
import { initializeDb } from './db.js'
import authRoutes from './routes/auth.js'
import adminRoutes from './routes/admin.js'
import ordersRoutes from './routes/orders.js'
import productsRoutes from './routes/products.js'
import profileRoutes from './routes/profile.js'
import uploadsRoutes from './routes/uploads.js'

const app = express()

app.use(
  helmet({
    crossOriginResourcePolicy: false,
  }),
)
app.use(express.json({ limit: '10kb' }))
app.use(cookieParser())
app.use(
  cors({
    origin: true,
    credentials: true,
  }),
)
app.use('/uploads', express.static(path.resolve(process.cwd(), 'backend', 'uploads')))

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', authRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/orders', ordersRoutes)
app.use('/api/products', productsRoutes)
app.use('/api/profile', profileRoutes)
app.use('/api/uploads', uploadsRoutes)

app.use((error, _req, res, _next) => {
  console.error(error)
  res.status(500).json({ message: 'Error interno del servidor' })
})

const start = async () => {
  await initializeDb()

  app.listen(config.port, () => {
    console.log(`Backend listo en http://localhost:${config.port}`)
  })
}

start().catch((error) => {
  console.error('No fue posible iniciar el backend', error)
  process.exit(1)
})
