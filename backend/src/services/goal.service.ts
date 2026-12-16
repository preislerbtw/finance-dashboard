import { AppError } from '../errors'
import { Repositories } from '../repositories/interfaces'
import { Goal } from '../types'

export class GoalService {
  constructor(private repos: Repositories) {}

  private async getOwned(userId: string, id: string) {
    const goal = await this.repos.goals.findById(id)
    if (!goal || goal.userId !== userId) throw new AppError(404, 'Meta não encontrada')
    return goal
  }

  list(userId: string) {
    return this.repos.goals.findByUser(userId)
  }

  create(userId: string, data: Pick<Goal, 'nome' | 'valorAlvoCentavos' | 'valorAtualCentavos' | 'prazo'>) {
    return this.repos.goals.create({ ...data, userId })
  }

  async update(userId: string, id: string, data: Partial<Pick<Goal, 'nome' | 'valorAlvoCentavos' | 'prazo'>>) {
    await this.getOwned(userId, id)
    return this.repos.goals.update(id, data)
  }

  async remove(userId: string, id: string) {
    await this.getOwned(userId, id)
    await this.repos.goals.delete(id)
  }

  // delta positivo = guardar dinheiro; negativo = retirar
  async deposit(userId: string, id: string, delta: number) {
    await this.getOwned(userId, id)
    const goal = await this.repos.goals.addToCurrent(id, delta)
    if (!goal) throw new AppError(400, 'O valor guardado não pode ficar negativo nem passar do limite permitido')
    return goal
  }
}