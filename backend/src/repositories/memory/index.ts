import { randomUUID } from 'node:crypto'
import {
  BudgetRepository, CategoryRepository, GoalRepository, Repositories, SettingsRepository,
  TransactionRepository, UserRepository,
} from '../interfaces'
import { Budget, Category, Goal, Settings, Transaction, User } from '../../types'

class InMemoryUserRepository implements UserRepository {
  private items: User[] = []

  async create(data: Omit<User, 'id' | 'createdAt'>) {
    const user: User = { ...data, id: randomUUID(), createdAt: new Date().toISOString() }
    this.items.push(user)
    return user
  }
  async findByEmail(email: string) {
    return this.items.find((u) => u.email === email) ?? null
  }
  async findById(id: string) {
    return this.items.find((u) => u.id === id) ?? null
  }

    async findAll() {
    return this.items
  }
  async updatePassword(id: string, senhaHash: string) {
    const user = this.items.find((u) => u.id === id)
    if (user) user.senhaHash = senhaHash
  }
}

class InMemoryCategoryRepository implements CategoryRepository {
  private items: Category[] = []

  async create(data: Omit<Category, 'id'>) {
    const category: Category = { ...data, id: randomUUID() }
    this.items.push(category)
    return category
  }
  async findByUser(userId: string) {
    return this.items.filter((c) => c.userId === userId)
  }
  async findById(id: string) {
    return this.items.find((c) => c.id === id) ?? null
  }
  async update(id: string, data: Partial<Pick<Category, 'nome' | 'tipo' | 'cor'>>) {
    const index = this.items.findIndex((c) => c.id === id)
    this.items[index] = { ...this.items[index], ...data }
    return this.items[index]
  }
  async delete(id: string) {
    this.items = this.items.filter((c) => c.id !== id)
  }
}

class InMemoryTransactionRepository implements TransactionRepository {
  private items: Transaction[] = []

  async create(data: Omit<Transaction, 'id' | 'createdAt'>) {
    const t: Transaction = { ...data, id: randomUUID(), createdAt: new Date().toISOString() }
    this.items.push(t)
    return t
  }

  async createMany(data: Omit<Transaction, 'id' | 'createdAt'>[]) {
    return Promise.all(data.map((d) => this.create(d)))
  }

  async findById(id: string) {
    return this.items.find((t) => t.id === id) ?? null
  }
  async findByUser(userId: string, filters: { month?: string; categoryId?: string; q?: string } = {}) {
    const q = filters.q?.toLowerCase()
    return this.items
      .filter((t) => t.userId === userId)
      .filter((t) => !filters.month || t.data.startsWith(filters.month))
      .filter((t) => !filters.categoryId || t.categoryId === filters.categoryId)
      .filter((t) => !q || t.descricao.toLowerCase().includes(q))
      .sort((a, b) => b.data.localeCompare(a.data))
  }
  async update(id: string, data: Partial<Omit<Transaction, 'id' | 'createdAt'>>) {
    const index = this.items.findIndex((t) => t.id === id)
    this.items[index] = { ...this.items[index], ...data }
    return this.items[index]
  }
  async delete(id: string) {
    this.items = this.items.filter((t) => t.id !== id)
  }
  async totalsByCategory(userId: string, month: string, tipo: 'receita' | 'despesa') {
    const totals = new Map<string, number>()
    for (const t of this.items) {
      if (t.userId === userId && t.tipo === tipo && t.data.startsWith(month)) {
        totals.set(t.categoryId, (totals.get(t.categoryId) ?? 0) + t.valorCentavos)
      }
    }
    return [...totals].map(([categoryId, total]) => ({ categoryId, total })).sort((a, b) => b.total - a.total)
  }
  async totalsByMonth(userId: string, year: string) {
    const totals = new Map<number, { receitas: number; despesas: number }>()
    for (const t of this.items) {
      if (t.userId !== userId || !t.data.startsWith(year)) continue
      const month = Number(t.data.slice(5, 7))
      const entry = totals.get(month) ?? { receitas: 0, despesas: 0 }
      if (t.tipo === 'receita') entry.receitas += t.valorCentavos
      else entry.despesas += t.valorCentavos
      totals.set(month, entry)
    }
    return [...totals].map(([month, v]) => ({ month, ...v }))
  }
  async totalsByDay(userId: string, month: string) {
    const totals = new Map<number, number>()
    for (const t of this.items) {
      if (t.userId === userId && t.tipo === 'despesa' && t.data.startsWith(month)) {
        const day = Number(t.data.slice(8, 10))
        totals.set(day, (totals.get(day) ?? 0) + t.valorCentavos)
      }
    }
    return [...totals].map(([day, despesas]) => ({ day, despesas }))
  }
  async countByCategory(categoryId: string) {
    return this.items.filter((t) => t.categoryId === categoryId).length
  }
}

class InMemorySettingsRepository implements SettingsRepository {
  private items = new Map<string, number>()
  private key = (userId: string, month: string) => `${userId}:${month}`

  async get(userId: string, month: string): Promise<Settings> {
    return { limiteMensalCentavos: this.items.get(this.key(userId, month)) ?? 0 }
  }
  async save(userId: string, month: string, limiteCentavos: number): Promise<Settings> {
    this.items.set(this.key(userId, month), limiteCentavos)
    return { limiteMensalCentavos: limiteCentavos }
  }
  async add(userId: string, month: string, valorCentavos: number): Promise<Settings> {
    const total = Math.min((this.items.get(this.key(userId, month)) ?? 0) + valorCentavos, 1_000_000_000)
    this.items.set(this.key(userId, month), total)
    return { limiteMensalCentavos: total }
  }
}

class InMemoryBudgetRepository implements BudgetRepository {
  private items = new Map<string, Budget & { userId: string }>()

  async findByUser(userId: string) {
    return [...this.items.values()]
      .filter((b) => b.userId === userId)
      .map(({ categoryId, limiteCentavos }) => ({ categoryId, limiteCentavos }))
  }
  async upsert(userId: string, categoryId: string, limiteCentavos: number) {
    this.items.set(`${userId}:${categoryId}`, { userId, categoryId, limiteCentavos })
    return { categoryId, limiteCentavos }
  }
  async delete(userId: string, categoryId: string) {
    this.items.delete(`${userId}:${categoryId}`)
  }
}

const MAX_GOAL_CENTAVOS = 2_000_000_000

class InMemoryGoalRepository implements GoalRepository {
  private items: Goal[] = []

  async create(data: Omit<Goal, 'id' | 'createdAt'>) {
    const goal: Goal = { ...data, id: randomUUID(), createdAt: new Date().toISOString() }
    this.items.push(goal)
    return goal
  }
  async findByUser(userId: string) {
    return this.items.filter((g) => g.userId === userId).sort((a, b) => a.createdAt.localeCompare(b.createdAt))
  }
  async findById(id: string) {
    return this.items.find((g) => g.id === id) ?? null
  }
  async update(id: string, data: Partial<Pick<Goal, 'nome' | 'valorAlvoCentavos' | 'prazo'>>) {
    const index = this.items.findIndex((g) => g.id === id)
    this.items[index] = { ...this.items[index], ...data }
    return this.items[index]
  }
  async addToCurrent(id: string, delta: number) {
    const index = this.items.findIndex((g) => g.id === id)
    const novo = this.items[index].valorAtualCentavos + delta
    if (novo < 0 || novo > MAX_GOAL_CENTAVOS) return null
    this.items[index] = { ...this.items[index], valorAtualCentavos: novo }
    return this.items[index]
  }
  async delete(id: string) {
    this.items = this.items.filter((g) => g.id !== id)
  }
}

export function createInMemoryRepositories(): Repositories {
  return {
    users: new InMemoryUserRepository(),
    categories: new InMemoryCategoryRepository(),
    transactions: new InMemoryTransactionRepository(),
    settings: new InMemorySettingsRepository(),
    budgets: new InMemoryBudgetRepository(),
    goals: new InMemoryGoalRepository(),
  }
}