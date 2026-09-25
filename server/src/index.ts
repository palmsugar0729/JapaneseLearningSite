import express from 'express'
import cors from 'cors'
import authRoutes from './routes/auth.js'
import progressRoutes from './routes/progress.js'

const app = express()
const PORT = process.env.PORT || 3001

app.use(cors({ origin: true, credentials: true }))
app.use(express.json())

// 路由
app.use('/api/auth', authRoutes)
app.use('/api/progress', progressRoutes)

// 健康检查
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, time: new Date().toISOString() })
})

// 兜底错误处理：没有它的话，Express 的默认处理器在 NODE_ENV !== 'production' 时会把
// err.stack（含 SQL 语句与服务器绝对路径）直接写进响应体，而线上是否设了 NODE_ENV
// 并不确定；且 500 会返回 HTML 而非 JSON，前端 res.json() 解析失败只能显示
// 英文的 "Internal Server Error"。
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('[unhandled]', err)
  res.status(500).json({ error: '服务器内部错误' })
})

app.listen(PORT, () => {
  console.log(`[server] running at http://localhost:${PORT}`)
})
