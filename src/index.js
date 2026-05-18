import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { rateLimit } from 'express-rate-limit'

import categoriesRouter from './routes/categories.js'
import productsRouter   from './routes/products.js'
import ordersRouter     from './routes/orders.js'
import profileRouter    from './routes/profile.js'
import couponsRouter    from './routes/coupons.js'
import reviewsRouter    from './routes/reviews.js'
import { errorHandler } from './middleware/errorHandler.js'

const app  = express()
const PORT = process.env.PORT || 3000

// ── Security & parsing ────────────────────────────────────
app.use(helmet())
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') ?? '*',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization']
}))
app.use(express.json({ limit: '50kb' }))

// ── Rate limiting ─────────────────────────────────────────
app.use('/api', rateLimit({
  windowMs: 60_000,  // 1 min
  max: 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many requests — slow down' }
}))

// ── Health check ──────────────────────────────────────────
app.get('/health', (req, res) => {
  res.json({ status: 'ok', app: 'Summer Chillaao API', ts: new Date().toISOString() })
})

// ── Routes ────────────────────────────────────────────────
app.use('/api/categories', categoriesRouter)
app.use('/api/products',   productsRouter)
app.use('/api/orders',     ordersRouter)
app.use('/api/profile',    profileRouter)
app.use('/api/coupons',    couponsRouter)
app.use('/api/reviews',    reviewsRouter)

// ── 404 ───────────────────────────────────────────────────
app.use((req, res) => res.status(404).json({ error: `Route ${req.method} ${req.path} not found` }))

// ── Error handler ─────────────────────────────────────────
app.use(errorHandler)

app.listen(PORT, () => console.log(`Summer Chillaao API running on port ${PORT}`))
