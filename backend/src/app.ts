import cors from 'cors'
import express from 'express'
import { env } from './config/env'
import { errorHandler } from './middleware/error'
import { Repositories } from './repositories/interfaces'
import { createRoutes } from './routes'

export function createApp(repos: Repositories) {
  const app = express()
  if (env.trustProxy > 0) app.set('trust proxy', env.trustProxy)
  // com CORS_ORIGINS: só esses sites. Sem ele: libera tudo no desenvolvimento e bloqueia em produção
  app.use(cors({ origin: env.corsOrigins.length ? env.corsOrigins : !env.isProd }))
  app.use(express.json({ limit: '1mb' }))
  app.get('/health', (_req, res) => res.json({ status: 'ok' }))
  app.use('/api', createRoutes(repos))
  app.use(errorHandler)
  return app
}