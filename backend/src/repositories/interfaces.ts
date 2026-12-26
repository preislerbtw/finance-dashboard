import {
  Budget, Category, CategoryTotal, DayTotal, Goal, MonthTotal, NewTransaction, Transaction,
  Settings, TransactionFilters, User,
} from '../types'

export interface UserRepository {
  create(data: Omit<User, 'id' | 'createdAt'>): Promise<User>
  findByEmail(email: string): Promise<User | null>
  findById(id: string): Promise<User | null>
  findAll(): Promise<User[]>
  updatePassword(id: string, senhaHash: string): Promise<void>
}

export interface CategoryRepository {
  create(data: Omit<Category, 'id'>): Promise<Category>
  findByUser(userId: string): Promise<Category[]>
  findById(id: string): Promise<Category | null>
  update(id: string, data: Partial<Pick<Category, 'nome' | 'tipo' | 'cor'>>): Promise<Category>
  delete(id: string): Promise<void>
}

export interface TransactionRepository {
  create(data: NewTransaction): Promise<Transaction>
  createMany(data: NewTransaction[]): Promise<Transaction[]>
  findById(id: string): Promise<Transaction | null>
  findByUser(userId: string, filters?: TransactionFilters): Promise<Transaction[]>
  update(id: string, data: Partial<NewTransaction>): Promise<Transaction>
  delete(id: string): Promise<void>
  totalsByCategory(userId: string, month: string, tipo: 'receita' | 'despesa'): Promise<CategoryTotal[]>
  totalsByMonth(userId: string, year: string): Promise<MonthTotal[]>
  totalsByDay(userId: string, month: string): Promise<DayTotal[]>
  countByCategory(categoryId: string): Promise<number>
}

export interface SettingsRepository {
  get(userId: string, month: string): Promise<Settings>
  save(userId: string, month: string, limiteCentavos: number): Promise<Settings>
  add(userId: string, month: string, valorCentavos: number): Promise<Settings>
}

export interface BudgetRepository {
  findByUser(userId: string): Promise<Budget[]>
  upsert(userId: string, categoryId: string, limiteCentavos: number): Promise<Budget>
  delete(userId: string, categoryId: string): Promise<void>
}

export interface GoalRepository {
  create(data: Omit<Goal, 'id' | 'createdAt'>): Promise<Goal>
  findByUser(userId: string): Promise<Goal[]>
  findById(id: string): Promise<Goal | null>
  update(id: string, data: Partial<Pick<Goal, 'nome' | 'valorAlvoCentavos' | 'prazo'>>): Promise<Goal>
  // soma (ou subtrai) do valor guardado; devolve null se o resultado ficaria negativo ou grande demais
  addToCurrent(id: string, delta: number): Promise<Goal | null>
  delete(id: string): Promise<void>
}

export interface Repositories {
  users: UserRepository
  categories: CategoryRepository
  transactions: TransactionRepository
  settings: SettingsRepository
  budgets: BudgetRepository
  goals: GoalRepository
}

