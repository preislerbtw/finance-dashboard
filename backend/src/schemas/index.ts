import { z } from 'zod'

const month = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/, 'Use o formato YYYY-MM')
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use o formato YYYY-MM-DD')

export const registerSchema = z.object({
  nome: z.string().min(2),
  email: z.string().email().transform((v) => v.toLowerCase()),
  senha: z.string().min(6),
})

export const loginSchema = z.object({
  email: z.string().email().transform((v) => v.toLowerCase()),
  senha: z.string().min(1),
})

const categoryFields = {
  nome: z.string().trim().min(1),
  tipo: z.enum(['receita', 'despesa']),
}

export const categorySchema = z.object({ ...categoryFields, cor: z.string().default('#6b7280') })
// na atualização não pode haver defaults, senão campos não enviados seriam sobrescritos
export const categoryUpdateSchema = z.object({ ...categoryFields, cor: z.string() }).partial()

const transactionFields = {
  categoryId: z.string().min(1),
  tipo: z.enum(['receita', 'despesa']),
  valorCentavos: z.number().int().positive(),
  data: date,
}

export const transactionSchema = z.object({
  ...transactionFields,
  descricao: z.string().default(''),
  pago: z.boolean().default(true),
})

// Atualização parcial SEM defaults: só muda o que foi enviado
export const transactionUpdateSchema = z
  .object({ ...transactionFields, descricao: z.string(), pago: z.boolean() })
  .partial()

export const settingsQuerySchema = z.object({ month })
export const settingsSchema = z.object({
  month,
  limiteMensalCentavos: z.number().int().min(0).max(1_000_000_000),
})
export const settingsAddSchema = z.object({
  month,
  valorCentavos: z.number().int().positive().max(1_000_000_000),
})

export const listQuerySchema = z.object({
  month: month.optional(),
  categoryId: z.string().optional(),
  q: z.string().optional(),
})

export const summaryQuerySchema = z.object({ month })

export const monthlyQuerySchema = z.object({
  year: z.string().regex(/^\d{4}$/, 'Use o formato YYYY'),
})

// data de calendário que realmente existe (2026-02-31 não passa)
const realDate = date.refine((v) => {
  const [y, m, d] = v.split('-').map(Number)
  const dt = new Date(Date.UTC(y, m - 1, d))
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d
}, 'Data inválida')

const MAX_CENTAVOS = 1_000_000_000 // R$ 10 milhões

export const budgetSchema = z.object({ limiteCentavos: z.number().int().min(0).max(MAX_CENTAVOS) })
export const budgetQuerySchema = z.object({ month })

export const goalSchema = z.object({
  nome: z.string().trim().min(1).max(80),
  valorAlvoCentavos: z.number().int().positive().max(MAX_CENTAVOS),
  valorAtualCentavos: z.number().int().min(0).max(MAX_CENTAVOS).default(0),
  prazo: realDate.nullable().default(null),
})
export const goalUpdateSchema = z
  .object({
    nome: z.string().trim().min(1).max(80),
    valorAlvoCentavos: z.number().int().positive().max(MAX_CENTAVOS),
    prazo: realDate.nullable(),
  })
  .partial()
export const depositSchema = z.object({
  valorCentavos: z.number().int().min(-MAX_CENTAVOS).max(MAX_CENTAVOS).refine((v) => v !== 0, 'Informe um valor diferente de zero'),
})

export const exportQuerySchema = z.object({ month: month.optional() })

export const importSchema = z.object({
  items: z
    .array(
      z.object({
        categoryId: z.string().min(1),
        tipo: z.enum(['receita', 'despesa']),
        valorCentavos: z.number().int().positive().max(MAX_CENTAVOS),
        data: realDate,
        descricao: z.string().max(200).default(''),
        pago: z.boolean().default(true),
      }),
    )
    .min(1, 'Nenhum lançamento para importar')
    .max(500, 'Importe no máximo 500 lançamentos por vez'),
})
export const forgotPasswordSchema = loginSchema.pick({ email: true })
export const resetPasswordSchema = z.object({ token: z.string().min(1), senha: z.string().min(6) })