import { Router } from 'express'
import { env } from '../config/env'
import { AppError } from '../errors'
import { requireAuth } from '../middleware/auth'
import { createAuthLimiters } from '../middleware/rateLimit'
import { Repositories } from '../repositories/interfaces'
import {
  budgetQuerySchema, budgetSchema, categorySchema, categoryUpdateSchema, depositSchema,
  exportQuerySchema, forgotPasswordSchema, goalSchema, goalUpdateSchema, importSchema,
  listQuerySchema, loginSchema, monthlyQuerySchema, registerSchema, resetPasswordSchema,
  settingsQuerySchema, settingsSchema, settingsAddSchema, summaryQuerySchema, transactionSchema, transactionUpdateSchema,
} from '../schemas'
import { AuthService } from '../services/auth.service'
import { BudgetService } from '../services/budget.service'
import { CategoryService } from '../services/category.service'
import { CsvService } from '../services/csv.service'
import { GoalService } from '../services/goal.service'
import { PasswordService } from '../services/password.service'
import { ReportService } from '../services/report.service'
import { TransactionService } from '../services/transaction.service'

export function createRoutes(repos: Repositories) {
  const router = Router()
  const auth = new AuthService(repos)
  const transactions = new TransactionService(repos)
  const categories = new CategoryService(repos)
  const budgets = new BudgetService(repos)
  const goals = new GoalService(repos)
  const csv = new CsvService(repos)
  const limiters = createAuthLimiters()
  const password = new PasswordService(repos)
  const reports = new ReportService(repos)

  // auth
  router.post('/auth/register', limiters.porIp, async (req, res) => {
    const result = await auth.register(registerSchema.parse(req.body))
    res.status(201).json(result)
  })
  router.post('/auth/login', limiters.porIp, limiters.falhasDeLogin, async (req, res) => {
    res.json(await auth.login(loginSchema.parse(req.body)))
  })

  // e-mail
  router.post('/auth/forgot-password', limiters.recuperacao, async (req, res) => {
    await password.solicitar(forgotPasswordSchema.parse(req.body).email)
    res.json({ message: 'Se o e-mail estiver cadastrado, você receberá um link.' })
  })
  router.post('/auth/reset-password', limiters.porIp, async (req, res) => {
    const { token, senha } = resetPasswordSchema.parse(req.body)
    await password.redefinir(token, senha)
    res.status(204).send()
  })

  // relatório
  router.post('/cron/monthly-report', async (req, res) => {
    if (!env.cronSecret || req.headers.authorization !== `Bearer ${env.cronSecret}`) {
      throw new AppError(401, 'Não autorizado')
    }
    res.json(await reports.enviarMensal(req.query.force === '1'))
  })

  // rotas protegidas
  router.use(requireAuth)
  // token válido mas usuário inexistente (ex.: servidor reiniciou com dados em memória)
  router.use(async (req, _res, next) => {
    if (!(await repos.users.findById(req.userId))) throw new AppError(401, 'Sessão inválida. Entre novamente.')
    next()
  })

  router.get('/categories', async (req, res) => {
    res.json(await repos.categories.findByUser(req.userId))
  })
  router.post('/categories', async (req, res) => {
    res.status(201).json(await categories.create(req.userId, categorySchema.parse(req.body)))
  })
  router.put('/categories/:id', async (req, res) => {
    const data = categoryUpdateSchema.parse(req.body)
    res.json(await categories.update(req.userId, String(req.params.id), data))
  })
  router.delete('/categories/:id', async (req, res) => {
    await categories.remove(req.userId, String(req.params.id))
    res.status(204).send()
  })

  // limite de gastos de um mês (cada mês começa sem limite)
  router.get('/settings', async (req, res) => {
    const { month } = settingsQuerySchema.parse(req.query)
    res.json(await repos.settings.get(req.userId, month))
  })
  router.put('/settings', async (req, res) => {
    const { month, limiteMensalCentavos } = settingsSchema.parse(req.body)
    res.json(await repos.settings.save(req.userId, month, limiteMensalCentavos))
  })
  // soma um valor ao limite que já existe no mês
  router.post('/settings/add', async (req, res) => {
    const { month, valorCentavos } = settingsAddSchema.parse(req.body)
    res.json(await repos.settings.add(req.userId, month, valorCentavos))
  })

  router.get('/transactions/export', async (req, res) => {
    const { month } = exportQuerySchema.parse(req.query)
    res.setHeader('Content-Type', 'text/csv; charset=utf-8')
    res.setHeader('Content-Disposition', `attachment; filename="lancamentos-${month ?? 'todos'}.csv"`)
    res.send(await csv.exportTransactions(req.userId, month))
  })
  router.post('/transactions/import', async (req, res) => {
    const { items } = importSchema.parse(req.body)
    res.status(201).json(await transactions.importMany(req.userId, items))
  })

  router.get('/transactions', async (req, res) => {
    res.json(await transactions.list(req.userId, listQuerySchema.parse(req.query)))
  })
  router.post('/transactions', async (req, res) => {
    const data = transactionSchema.parse(req.body)
    res.status(201).json(await transactions.create(req.userId, data))
  })
  router.put('/transactions/:id', async (req, res) => {
    const data = transactionUpdateSchema.parse(req.body)
    res.json(await transactions.update(req.userId, String(req.params.id), data))
  })
  router.delete('/transactions/:id', async (req, res) => {
    await transactions.remove(req.userId, String(req.params.id))
    res.status(204).send()
  })

  router.get('/budgets', async (req, res) => {
    const { month } = budgetQuerySchema.parse(req.query)
    res.json(await budgets.list(req.userId, month))
  })
  router.put('/budgets/:categoryId', async (req, res) => {
    const { limiteCentavos } = budgetSchema.parse(req.body)
    res.json(await budgets.set(req.userId, String(req.params.categoryId), limiteCentavos))
  })
  router.delete('/budgets/:categoryId', async (req, res) => {
    await budgets.remove(req.userId, String(req.params.categoryId))
    res.status(204).send()
  })

  router.get('/goals', async (req, res) => {
    res.json(await goals.list(req.userId))
  })
  router.post('/goals', async (req, res) => {
    res.status(201).json(await goals.create(req.userId, goalSchema.parse(req.body)))
  })
  router.put('/goals/:id', async (req, res) => {
    res.json(await goals.update(req.userId, String(req.params.id), goalUpdateSchema.parse(req.body)))
  })
  router.post('/goals/:id/deposit', async (req, res) => {
    const { valorCentavos } = depositSchema.parse(req.body)
    res.json(await goals.deposit(req.userId, String(req.params.id), valorCentavos))
  })
  router.delete('/goals/:id', async (req, res) => {
    await goals.remove(req.userId, String(req.params.id))
    res.status(204).send()
  })

  router.get('/dashboard/summary', async (req, res) => {
    const { month } = summaryQuerySchema.parse(req.query)
    res.json(await transactions.summary(req.userId, month))
  })

  router.get('/dashboard/monthly', async (req, res) => {
    const { year } = monthlyQuerySchema.parse(req.query)
    res.json(await transactions.monthly(req.userId, year))
  })
  router.get('/dashboard/daily', async (req, res) => {
    const { month } = summaryQuerySchema.parse(req.query)
    res.json(await transactions.daily(req.userId, month))
  })

  return router
}