import { Pool } from "pg";
import {
  BudgetRepository,
  CategoryRepository,
  GoalRepository,
  Repositories,
  SettingsRepository,
  TransactionRepository,
  UserRepository,
} from "../interfaces";
import {
  Budget,
  Category,
  CategoryTotal,
  DayTotal,
  Goal,
  MonthTotal,
  NewTransaction,
  Settings,
  Transaction,
  TransactionFilters,
  User,
} from "../../types";

const toIso = (d: Date | string) => (d instanceof Date ? d.toISOString() : d);

const mapUser = (r: any): User => ({
  id: r.id,
  nome: r.nome,
  email: r.email,
  senhaHash: r.senha_hash,
  createdAt: toIso(r.created_at),
});
const mapCategory = (r: any): Category => ({
  id: r.id,
  userId: r.user_id,
  nome: r.nome,
  tipo: r.tipo,
  cor: r.cor,
});
const mapTransaction = (r: any): Transaction => ({
  id: r.id,
  userId: r.user_id,
  categoryId: r.category_id,
  tipo: r.tipo,
  valorCentavos: r.valor_centavos,
  data: r.data,
  descricao: r.descricao,
  pago: r.pago,
  createdAt: toIso(r.created_at),
});

const mapGoal = (r: any): Goal => ({
  id: r.id,
  userId: r.user_id,
  nome: r.nome,
  valorAlvoCentavos: r.valor_alvo_centavos,
  valorAtualCentavos: r.valor_atual_centavos,
  prazo: r.prazo ? toIso(r.prazo).slice(0, 10) : null,
  createdAt: toIso(r.created_at),
});

// monta "SET col = $n, ..." só com os campos enviados (ignora undefined)
function buildSet(
  data: Record<string, unknown>,
  columns: Record<string, string>,
  startAt = 2,
) {
  const sets: string[] = [];
  const values: unknown[] = [];
  for (const [key, column] of Object.entries(columns)) {
    if (data[key] !== undefined) {
      values.push(data[key]);
      sets.push(`${column} = $${startAt + values.length - 1}`);
    }
  }
  return { sets, values };
}

class PgUserRepository implements UserRepository {
  constructor(private db: Pool) {}

  async create(data: Omit<User, "id" | "createdAt">) {
    const { rows } = await this.db.query(
      "INSERT INTO users (nome, email, senha_hash) VALUES ($1, $2, $3) RETURNING *",
      [data.nome, data.email, data.senhaHash],
    );
    return mapUser(rows[0]);
  }
  async findByEmail(email: string) {
    const { rows } = await this.db.query(
      "SELECT * FROM users WHERE email = $1",
      [email],
    );
    return rows[0] ? mapUser(rows[0]) : null;
  }

  async findById(id: string) {
    const { rows } = await this.db.query("SELECT * FROM users WHERE id = $1", [
      id,
    ]);
    return rows[0] ? mapUser(rows[0]) : null;
  }

    async findAll() {
    const { rows } = await this.db.query("SELECT * FROM users");
    return rows.map(mapUser);
  }

  async updatePassword(id: string, senhaHash: string) {
    await this.db.query("UPDATE users SET senha_hash = $2 WHERE id = $1", [id, senhaHash]);
  }
}

class PgCategoryRepository implements CategoryRepository {
  constructor(private db: Pool) {}

  async create(data: Omit<Category, "id">) {
    const { rows } = await this.db.query(
      "INSERT INTO categories (user_id, nome, tipo, cor) VALUES ($1, $2, $3, $4) RETURNING *",
      [data.userId, data.nome, data.tipo, data.cor],
    );
    return mapCategory(rows[0]);
  }
  async findByUser(userId: string) {
    const { rows } = await this.db.query(
      "SELECT * FROM categories WHERE user_id = $1 ORDER BY nome",
      [userId],
    );
    return rows.map(mapCategory);
  }
  async findById(id: string) {
    const { rows } = await this.db.query(
      "SELECT * FROM categories WHERE id = $1",
      [id],
    );
    return rows[0] ? mapCategory(rows[0]) : null;
  }
  async update(
    id: string,
    data: Partial<Pick<Category, "nome" | "tipo" | "cor">>,
  ) {
    const { sets, values } = buildSet(data, {
      nome: "nome",
      tipo: "tipo",
      cor: "cor",
    });
    if (sets.length === 0) return (await this.findById(id))!;
    const { rows } = await this.db.query(
      `UPDATE categories SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
      [id, ...values],
    );
    return mapCategory(rows[0]);
  }
  async delete(id: string) {
    await this.db.query("DELETE FROM categories WHERE id = $1", [id]);
  }
}

class PgTransactionRepository implements TransactionRepository {
  constructor(private db: Pool) {}

  async create(data: NewTransaction) {
    const { rows } = await this.db.query(
      `INSERT INTO transactions (user_id, category_id, tipo, valor_centavos, data, descricao, pago)
       VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING *`,
      [
        data.userId,
        data.categoryId,
        data.tipo,
        data.valorCentavos,
        data.data,
        data.descricao ?? "",
        data.pago ?? true,
      ],
    );
    return mapTransaction(rows[0]);
  }

  // um único INSERT: ou entram todos os lançamentos ou nenhum
  async createMany(data: NewTransaction[]) {
    if (data.length === 0) return [];
    const { rows } = await this.db.query(
      `INSERT INTO transactions (user_id, category_id, tipo, valor_centavos, data, descricao, pago)
       SELECT $1, c, t, v, d, s, p
       FROM unnest($2::uuid[], $3::text[], $4::int[], $5::date[], $6::text[], $7::boolean[]) AS x(c, t, v, d, s, p)
       RETURNING *`,
      [
        data[0].userId,
        data.map((i) => i.categoryId),
        data.map((i) => i.tipo),
        data.map((i) => i.valorCentavos),
        data.map((i) => i.data),
        data.map((i) => i.descricao ?? ""),
        data.map((i) => i.pago ?? true),
      ],
    );
    return rows.map(mapTransaction);
  }

  async findById(id: string) {
    const { rows } = await this.db.query(
      "SELECT * FROM transactions WHERE id = $1",
      [id],
    );
    return rows[0] ? mapTransaction(rows[0]) : null;
  }
  async findByUser(userId: string, filters: TransactionFilters = {}) {
    const where = ["user_id = $1"];
    const params: unknown[] = [userId];

    if (filters.month) {
      params.push(`${filters.month}-01`);
      where.push(
        `data >= $${params.length}::date AND data < ($${params.length}::date + interval '1 month')`,
      );
    }
    if (filters.categoryId) {
      params.push(filters.categoryId);
      where.push(`category_id = $${params.length}`);
    }
    if (filters.q) {
      params.push(`%${filters.q.replace(/[\\%_]/g, "\\$&")}%`);
      where.push(`descricao ILIKE $${params.length}`);
    }

    const { rows } = await this.db.query(
      `SELECT * FROM transactions WHERE ${where.join(" AND ")} ORDER BY data DESC, created_at DESC`,
      params,
    );
    return rows.map(mapTransaction);
  }
  async update(id: string, data: Partial<NewTransaction>) {
    const { sets, values } = buildSet(data, {
      categoryId: "category_id",
      tipo: "tipo",
      valorCentavos: "valor_centavos",
      data: "data",
      descricao: "descricao",
      pago: "pago",
    });
    if (sets.length === 0) return (await this.findById(id))!;
    const { rows } = await this.db.query(
      `UPDATE transactions SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
      [id, ...values],
    );
    return mapTransaction(rows[0]);
  }
  async delete(id: string) {
    await this.db.query("DELETE FROM transactions WHERE id = $1", [id]);
  }
  async totalsByCategory(
    userId: string,
    month: string,
    tipo: "receita" | "despesa",
  ): Promise<CategoryTotal[]> {
    const { rows } = await this.db.query(
      `SELECT category_id, SUM(valor_centavos)::int AS total
       FROM transactions
       WHERE user_id = $1 AND tipo = $2
         AND data >= $3::date AND data < ($3::date + interval '1 month')
       GROUP BY category_id
       ORDER BY total DESC`,
      [userId, tipo, `${month}-01`],
    );
    return rows.map((r) => ({ categoryId: r.category_id, total: r.total }));
  }
  async totalsByMonth(userId: string, year: string): Promise<MonthTotal[]> {
    const { rows } = await this.db.query(
      `SELECT EXTRACT(MONTH FROM data)::int AS month,
              COALESCE(SUM(valor_centavos) FILTER (WHERE tipo = 'receita'), 0)::int AS receitas,
              COALESCE(SUM(valor_centavos) FILTER (WHERE tipo = 'despesa'), 0)::int AS despesas
       FROM transactions
       WHERE user_id = $1 AND data >= $2::date AND data < ($2::date + interval '1 year')
       GROUP BY 1
       ORDER BY 1`,
      [userId, `${year}-01-01`],
    );
    return rows.map((r) => ({
      month: r.month,
      receitas: r.receitas,
      despesas: r.despesas,
    }));
  }
  async totalsByDay(userId: string, month: string): Promise<DayTotal[]> {
    const { rows } = await this.db.query(
      `SELECT EXTRACT(DAY FROM data)::int AS day, SUM(valor_centavos)::int AS despesas
       FROM transactions
       WHERE user_id = $1 AND tipo = 'despesa'
         AND data >= $2::date AND data < ($2::date + interval '1 month')
       GROUP BY 1
       ORDER BY 1`,
      [userId, `${month}-01`],
    );
    return rows.map((r) => ({ day: r.day, despesas: r.despesas }));
  }
  async countByCategory(categoryId: string) {
    const { rows } = await this.db.query(
      "SELECT COUNT(*)::int AS n FROM transactions WHERE category_id = $1",
      [categoryId],
    );
    return rows[0].n as number;
  }
}

class PgSettingsRepository implements SettingsRepository {
  constructor(private db: Pool) {}

    async get(userId: string, month: string): Promise<Settings> {
    const { rows } = await this.db.query(
      "SELECT limite_centavos FROM monthly_limits WHERE user_id = $1 AND month = $2",
      [userId, month],
    );
    return { limiteMensalCentavos: rows[0]?.limite_centavos ?? 0 };
  }
  async save(userId: string, month: string, limiteCentavos: number): Promise<Settings> {
    const { rows } = await this.db.query(
      `INSERT INTO monthly_limits (user_id, month, limite_centavos) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, month) DO UPDATE SET limite_centavos = EXCLUDED.limite_centavos
       RETURNING limite_centavos`,
      [userId, month, limiteCentavos],
    );
    return { limiteMensalCentavos: rows[0].limite_centavos };
  }
  // soma ao valor que já existe no mês (cria o mês se ainda não houver limite)
  async add(userId: string, month: string, valorCentavos: number): Promise<Settings> {
    const { rows } = await this.db.query(
      `INSERT INTO monthly_limits (user_id, month, limite_centavos) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, month)
       DO UPDATE SET limite_centavos = LEAST(monthly_limits.limite_centavos + EXCLUDED.limite_centavos, 1000000000)
       RETURNING limite_centavos`,
      [userId, month, valorCentavos],
    );
    return { limiteMensalCentavos: rows[0].limite_centavos };
  }
}

class PgBudgetRepository implements BudgetRepository {
  constructor(private db: Pool) {}

  async findByUser(userId: string): Promise<Budget[]> {
    const { rows } = await this.db.query(
      "SELECT category_id, limite_centavos FROM budgets WHERE user_id = $1",
      [userId],
    );
    return rows.map((r) => ({
      categoryId: r.category_id,
      limiteCentavos: r.limite_centavos,
    }));
  }
  async upsert(
    userId: string,
    categoryId: string,
    limiteCentavos: number,
  ): Promise<Budget> {
    const { rows } = await this.db.query(
      `INSERT INTO budgets (user_id, category_id, limite_centavos) VALUES ($1, $2, $3)
       ON CONFLICT (user_id, category_id) DO UPDATE SET limite_centavos = EXCLUDED.limite_centavos
       RETURNING category_id, limite_centavos`,
      [userId, categoryId, limiteCentavos],
    );
    return {
      categoryId: rows[0].category_id,
      limiteCentavos: rows[0].limite_centavos,
    };
  }
  async delete(userId: string, categoryId: string) {
    await this.db.query(
      "DELETE FROM budgets WHERE user_id = $1 AND category_id = $2",
      [userId, categoryId],
    );
  }
}

class PgGoalRepository implements GoalRepository {
  constructor(private db: Pool) {}

  async create(data: Omit<Goal, "id" | "createdAt">) {
    const { rows } = await this.db.query(
      `INSERT INTO goals (user_id, nome, valor_alvo_centavos, valor_atual_centavos, prazo)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [
        data.userId,
        data.nome,
        data.valorAlvoCentavos,
        data.valorAtualCentavos,
        data.prazo,
      ],
    );
    return mapGoal(rows[0]);
  }
  async findByUser(userId: string) {
    const { rows } = await this.db.query(
      "SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at",
      [userId],
    );
    return rows.map(mapGoal);
  }
  async findById(id: string) {
    const { rows } = await this.db.query("SELECT * FROM goals WHERE id = $1", [
      id,
    ]);
    return rows[0] ? mapGoal(rows[0]) : null;
  }
  async update(
    id: string,
    data: Partial<Pick<Goal, "nome" | "valorAlvoCentavos" | "prazo">>,
  ) {
    const { sets, values } = buildSet(data, {
      nome: "nome",
      valorAlvoCentavos: "valor_alvo_centavos",
      prazo: "prazo",
    });
    if (sets.length === 0) return (await this.findById(id))!;
    const { rows } = await this.db.query(
      `UPDATE goals SET ${sets.join(", ")} WHERE id = $1 RETURNING *`,
      [id, ...values],
    );
    return mapGoal(rows[0]);
  }
  // atômico: a conta é feita dentro do UPDATE, então dois depósitos ao mesmo tempo não se perdem
  async addToCurrent(id: string, delta: number) {
    const { rows } = await this.db.query(
      `UPDATE goals SET valor_atual_centavos = valor_atual_centavos + $2
       WHERE id = $1 AND valor_atual_centavos + $2 BETWEEN 0 AND 2000000000
       RETURNING *`,
      [id, delta],
    );
    return rows[0] ? mapGoal(rows[0]) : null;
  }
  async delete(id: string) {
    await this.db.query("DELETE FROM goals WHERE id = $1", [id]);
  }
}

export function createPostgresRepositories(db: Pool): Repositories {
  return {
    users: new PgUserRepository(db),
    categories: new PgCategoryRepository(db),
    transactions: new PgTransactionRepository(db),
    settings: new PgSettingsRepository(db),
    budgets: new PgBudgetRepository(db),
    goals: new PgGoalRepository(db),
  };
}
