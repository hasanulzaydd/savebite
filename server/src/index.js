import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDB } from './config/db.js'
import authRoutes from './routes/auth.routes.js'
import partnerRoutes from './routes/partner.routes.js'
import adminRoutes from './routes/admin.routes.js'
import listingRoutes from './routes/listing.routes.js'
import customerRoutes, { reportUploads } from './routes/customer.routes.js'
import qualityReportRoutes from './routes/qualityReport.routes.js'
import subscriptionRoutes from './routes/subscription.routes.js'
import notificationRoutes from './routes/notification.routes.js'
import chatRoutes from './routes/chat.routes.js'
import { EmailMessage } from './models/EmailMessage.js'
import { notFound, errorHandler } from './middleware/error.js'
import { startListingExpiryWorker } from './services/listingLifecycle.js'
import { startPickupReminderWorker } from './services/notifications.js'

const app = express()
const PORT = process.env.PORT || 5000

// Railway sits behind a proxy; needed so rate limiting sees the real client IP
app.set('trust proxy', 1)
const configuredClientOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)
const localClientOrigins = process.env.NODE_ENV === 'production'
  ? []
  : ['localhost', '127.0.0.1'].flatMap((host) =>
      Array.from({ length: 8 }, (_, index) => `http://${host}:${5173 + index}`),
    )
const allowedClientOrigins = new Set([...configuredClientOrigins, ...localClientOrigins])
app.use(cors({
  origin: (origin, callback) => {
    if (!origin || allowedClientOrigins.has(origin)) return callback(null, true)
    return callback(new Error('Origin is not allowed by CORS'))
  },
}))
// The authenticated photo route needs a larger JSON limit for base64.
app.use('/api/customer', reportUploads)
app.use(express.json())
app.use('/api/quality-reports', qualityReportRoutes)

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

app.use('/api/auth', authRoutes)
app.use('/api/partner', partnerRoutes)
app.use('/api/admin', adminRoutes)
app.use('/api/listings', listingRoutes)
app.use('/api/customer', customerRoutes)
app.use('/api/subscriptions', subscriptionRoutes)
app.use('/api/customer/notifications', notificationRoutes)
app.use('/api/notifications', notificationRoutes) // the bell, for customers and admins
app.use('/api/chat', chatRoutes)

app.use(notFound)
app.use(errorHandler)

async function start() {
  if (!process.env.JWT_SECRET) {
    throw new Error('JWT_SECRET is missing. Run `npm run setup` from server/ to create server/.env safely.')
  }
  if (!process.env.MONGODB_URI) {
    throw new Error('MONGODB_URI is missing. Run `npm run setup` from server/ to create server/.env.')
  }
  await connectDB(process.env.MONGODB_URI)
  await EmailMessage.syncIndexes()
  startListingExpiryWorker()
  await startPickupReminderWorker()
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
