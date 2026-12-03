import express from 'express'
import { config } from './config.js'
import { chatRouter } from './routes/chat.js'

const app = express()
app.disable('x-powered-by')
app.use(express.json({ limit: '100kb' }))

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', demoMode: config.demoMode })
})

app.use('/api/chat', chatRouter)

app.listen(config.port, () => {
  console.log(`[server] http://localhost:${config.port} (${config.demoMode ? '데모 모드' : '실제 API 모드'})`)
})
