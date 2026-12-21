import { rateLimit } from 'express-rate-limit'
import { AppError } from '../errors'

const common = {
  windowMs: 15 * 60 * 1000,
  standardHeaders: 'draft-8' as const,
  legacyHeaders: false,
  handler: (_req: unknown, _res: unknown, next: (err: unknown) => void) =>
    next(new AppError(429, 'Muitas tentativas. Aguarde alguns minutos e tente de novo.')),
  // a configuração do proxy vem de TRUST_PROXY
  validate: { trustProxy: false, xForwardedForHeader: false },
}

// criados dentro de uma função: cada createApp() (inclusive nos testes) tem seus próprios contadores
export function createAuthLimiters() {
  return {
    // teto geral por IP para login e cadastro
    porIp: rateLimit({ ...common, limit: 100 }),
    recuperacao: rateLimit({ ...common, limit: 5 }),
    // só tentativas de login que falharam, contadas por e-mail: barra força bruta na senha
    falhasDeLogin: rateLimit({
      ...common,
      limit: 8,
      skipSuccessfulRequests: true,
      keyGenerator: (req) => String(req.body?.email ?? '').trim().toLowerCase() || 'sem-email',
    }),
  }
}