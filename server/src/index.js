import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import { connectDB } from './config/db.js'

const app = express()
const PORT = process.env.PORT || 5000

app.use(cors({ origin: process.env.CLIENT_URL || 'http://localhost:5173' }))
app.use(express.json())

app.get('/api/health', (req, res) => {
  res.json({ status: 'ok' })
})

async function start() {
  if (process.env.MONGODB_URI) {
    await connectDB(process.env.MONGODB_URI)
  } else {
    console.warn('MONGODB_URI not set, skipping database connection')
  }
  app.listen(PORT, () => console.log(`Server running on port ${PORT}`))
}

start().catch((err) => {
  console.error(err)
  process.exit(1)
})
