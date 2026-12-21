import dotenv from 'dotenv'
import path from 'node:path'

dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

const isProd = process.env.NODE_ENV === 'production'
const DEV_SECRET = 'dev-secret-nao-usar-em-producao'
const jwtSecret = process.env.JWT_SECRET

// em produção o servidor se recusa a subir sem um segredo próprio:
// com o segredo público de desenvolvimento, qualquer pessoa poderia forjar um login
if (isProd && (!jwtSecret || jwtSecret === DEV_SECRET)) {
  throw new Error('Defina a variável JWT_SECRET (um texto longo e aleatório) antes de rodar em produção.')
}

export const env = {
  isProd,
  port: Number(process.env.PORT ?? 3333),
  jwtSecret: jwtSecret || DEV_SECRET,
  databaseUrl: process.env.DATABASE_URL ?? '',
  // sites que podem chamar a API direto do navegador, separados por vírgula
  // (ex.: https://meu-app.vercel.app). Chamadas pelo proxy da Vercel não são afetadas.
  corsOrigins: (process.env.CORS_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean),
  // quantos proxies existem na frente da API (para o limite de tentativas ver o IP certo)
  trustProxy: Number(process.env.TRUST_PROXY ?? 0),
  resendApiKey: process.env.RESEND_API_KEY ?? '',
  emailFrom: process.env.EMAIL_FROM || 'Finanças <onboarding@resend.dev>',
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/$/, ''),
  cronSecret: process.env.CRON_SECRET ?? '',
}