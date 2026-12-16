import { AppError } from '../errors'
import { Repositories } from '../repositories/interfaces'

export class BudgetService {
  constructor(private repos: Repositories) {}

  // orçamentos do usuário com quanto já foi gasto na categoria no mês (mais estourados primeiro)
  async list(userId: string, month: string) {
    const [budgets, categories, gastos] = await Promise.all([
      this.repos.budgets.findByUser(userId),
      this.repos.categories.findByUser(userId),
      this.repos.transactions.totalsByCategory(userId, month, 'despesa'),
    ])
    const catById = new Map(categories.map((c) => [c.id, c]))
    const gastoPorCategoria = new Map(gastos.map((g) => [g.categoryId, g.total]))

    return budgets
      .filter((b) => catById.has(b.categoryId))
      .map((b) => ({
        categoryId: b.categoryId,
        nome: catById.get(b.categoryId)!.nome,
        cor: catById.get(b.categoryId)!.cor,
        limiteCentavos: b.limiteCentavos,
        gastoCentavos: gastoPorCategoria.get(b.categoryId) ?? 0,
      }))
      .sort((a, b) => b.gastoCentavos / b.limiteCentavos - a.gastoCentavos / a.limiteCentavos)
  }

  // limite 0 remove o orçamento da categoria
  async set(userId: string, categoryId: string, limiteCentavos: number) {
    const category = await this.repos.categories.findById(categoryId)
    if (!category || category.userId !== userId) throw new AppError(404, 'Categoria não encontrada')
    if (category.tipo !== 'despesa') throw new AppError(400, 'Só categorias de despesa têm orçamento')
    if (limiteCentavos === 0) {
      await this.repos.budgets.delete(userId, categoryId)
      return { categoryId, limiteCentavos: 0 }
    }
    return this.repos.budgets.upsert(userId, categoryId, limiteCentavos)
  }

  remove(userId: string, categoryId: string) {
    return this.repos.budgets.delete(userId, categoryId)
  }
}