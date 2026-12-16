import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createApp } from '../src/app'
import { createInMemoryRepositories } from '../src/repositories/memory'

async function novoUsuario(app: ReturnType<typeof createApp>, email: string) {
  const reg = await request(app).post('/api/auth/register').send({ nome: 'Teste', email, senha: '123456' })
  const auth = { Authorization: `Bearer ${reg.body.token}` }
  const cats = (await request(app).get('/api/categories').set(auth)).body as { id: string; nome: string; tipo: string }[]
  return { auth, cats, mercado: cats.find((c) => c.nome === 'Mercado')!, salario: cats.find((c) => c.nome === 'Salário')! }
}

describe('segurança', () => {
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.resetModules()
  })

  it('bloqueia o login depois de várias senhas erradas', async () => {
    const app = createApp(createInMemoryRepositories())
    await novoUsuario(app, 'a@teste.com')
    for (let i = 0; i < 8; i++) {
      const r = await request(app).post('/api/auth/login').send({ email: 'a@teste.com', senha: 'errada' })
      expect(r.status).toBe(401)
    }
    const bloqueado = await request(app).post('/api/auth/login').send({ email: 'a@teste.com', senha: 'errada' })
    expect(bloqueado.status).toBe(429)
    // outro e-mail não é afetado
    const outro = await request(app).post('/api/auth/login').send({ email: 'b@teste.com', senha: 'errada' })
    expect(outro.status).toBe(401)
  })

  it('login correto não gasta o limite de tentativas', async () => {
    const app = createApp(createInMemoryRepositories())
    await novoUsuario(app, 'c@teste.com')
    for (let i = 0; i < 12; i++) {
      const r = await request(app).post('/api/auth/login').send({ email: 'c@teste.com', senha: '123456' })
      expect(r.status).toBe(200)
    }
  })

  it('em produção não sobe sem JWT_SECRET', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('JWT_SECRET', '')
    await expect(import('../src/config/env')).rejects.toThrow('JWT_SECRET')
  })

  it('em produção não aceita o segredo de desenvolvimento', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('JWT_SECRET', 'dev-secret-nao-usar-em-producao')
    await expect(import('../src/config/env')).rejects.toThrow('JWT_SECRET')
  })

  it('em produção sobe com um segredo próprio', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    vi.stubEnv('JWT_SECRET', 'um-segredo-bem-longo-e-aleatorio-123')
    const { env } = await import('../src/config/env')
    expect(env.isProd).toBe(true)
  })
})

describe('orçamento por categoria', () => {
  const app = createApp(createInMemoryRepositories())

  it('define o limite e mostra o gasto do mês', async () => {
    const { auth, mercado, salario } = await novoUsuario(app, 'orc@teste.com')
    await request(app).post('/api/transactions').set(auth).send({
      categoryId: mercado.id, tipo: 'despesa', valorCentavos: 45000, data: '2026-12-05' })
    await request(app).post('/api/transactions').set(auth).send({
      categoryId: mercado.id, tipo: 'despesa', valorCentavos: 9000, data: '2026-11-05' })

    const put = await request(app).put(`/api/budgets/${mercado.id}`).set(auth).send({ limiteCentavos: 60000 })
    expect(put.status).toBe(200)

    const dez = await request(app).get('/api/budgets?month=2026-12').set(auth)
    expect(dez.body).toEqual([expect.objectContaining({ nome: 'Mercado', limiteCentavos: 60000, gastoCentavos: 45000 })])
    const nov = await request(app).get('/api/budgets?month=2026-11').set(auth)
    expect(nov.body[0].gastoCentavos).toBe(9000)

    // receita não tem orçamento
    const rec = await request(app).put(`/api/budgets/${salario.id}`).set(auth).send({ limiteCentavos: 1000 })
    expect(rec.status).toBe(400)

    // limite 0 remove
    await request(app).put(`/api/budgets/${mercado.id}`).set(auth).send({ limiteCentavos: 0 })
    expect((await request(app).get('/api/budgets?month=2026-12').set(auth)).body).toEqual([])
  })

  it('não deixa mexer na categoria de outro usuário', async () => {
    const a = await novoUsuario(app, 'a1@teste.com')
    const b = await novoUsuario(app, 'b1@teste.com')
    const r = await request(app).put(`/api/budgets/${a.mercado.id}`).set(b.auth).send({ limiteCentavos: 1000 })
    expect(r.status).toBe(404)
  })
})

describe('metas de economia', () => {
  const app = createApp(createInMemoryRepositories())

  it('cria, guarda, retira e exclui', async () => {
    const { auth } = await novoUsuario(app, 'meta@teste.com')
    const criada = await request(app).post('/api/goals').set(auth)
      .send({ nome: 'Viagem', valorAlvoCentavos: 300000, prazo: '2027-07-01' })
    expect(criada.status).toBe(201)
    expect(criada.body.valorAtualCentavos).toBe(0)
    const id = criada.body.id

    const dep = await request(app).post(`/api/goals/${id}/deposit`).set(auth).send({ valorCentavos: 50000 })
    expect(dep.body.valorAtualCentavos).toBe(50000)

    const saque = await request(app).post(`/api/goals/${id}/deposit`).set(auth).send({ valorCentavos: -20000 })
    expect(saque.body.valorAtualCentavos).toBe(30000)

    const demais = await request(app).post(`/api/goals/${id}/deposit`).set(auth).send({ valorCentavos: -40000 })
    expect(demais.status).toBe(400)

    const edit = await request(app).put(`/api/goals/${id}`).set(auth).send({ prazo: null })
    expect(edit.body.prazo).toBeNull()
    expect(edit.body.nome).toBe('Viagem')

    expect((await request(app).delete(`/api/goals/${id}`).set(auth)).status).toBe(204)
    expect((await request(app).get('/api/goals').set(auth)).body).toEqual([])
  })

  it('rejeita data inexistente e isola usuários', async () => {
    const a = await novoUsuario(app, 'ga@teste.com')
    const b = await novoUsuario(app, 'gb@teste.com')
    const ruim = await request(app).post('/api/goals').set(a.auth)
      .send({ nome: 'X', valorAlvoCentavos: 1000, prazo: '2027-02-31' })
    expect(ruim.status).toBe(400)

    const meta = await request(app).post('/api/goals').set(a.auth).send({ nome: 'Carro', valorAlvoCentavos: 1000 })
    expect((await request(app).post(`/api/goals/${meta.body.id}/deposit`).set(b.auth).send({ valorCentavos: 100 })).status).toBe(404)
    expect((await request(app).delete(`/api/goals/${meta.body.id}`).set(b.auth)).status).toBe(404)
    expect((await request(app).get('/api/goals').set(b.auth)).body).toEqual([])
  })
})

describe('exportar e importar', () => {
  const app = createApp(createInMemoryRepositories())

  it('exporta CSV com separador ; e protege contra fórmulas', async () => {
    const { auth, mercado, salario } = await novoUsuario(app, 'csv@teste.com')
    await request(app).post('/api/transactions').set(auth).send({
      categoryId: salario.id, tipo: 'receita', valorCentavos: 300000, data: '2026-12-01', descricao: 'Salário' })
    await request(app).post('/api/transactions').set(auth).send({
      categoryId: mercado.id, tipo: 'despesa', valorCentavos: 4590, data: '2026-12-08', descricao: '=SOMA(A1)' })
    await request(app).post('/api/transactions').set(auth).send({
      categoryId: mercado.id, tipo: 'despesa', valorCentavos: 1000, data: '2026-11-08', descricao: 'Pão; "bom"' })

    const res = await request(app).get('/api/transactions/export?month=2026-12').set(auth)
    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('text/csv')
    expect(res.headers['content-disposition']).toContain('lancamentos-2026-12.csv')
    const linhas = res.text.replace('\uFEFF', '').trim().split('\r\n')
    expect(linhas[0]).toBe('data;tipo;categoria;descricao;valor;pago')
    expect(linhas[1]).toBe('2026-12-01;receita;Salário;Salário;3000,00;sim')
    expect(linhas[2]).toBe("2026-12-08;despesa;Mercado;'=SOMA(A1);45,90;sim")
    expect(linhas).toHaveLength(3)

    const todos = await request(app).get('/api/transactions/export').set(auth)
    expect(todos.text).toContain('"Pão; ""bom"""')
  })

  it('importa em lote, valida categoria e é tudo-ou-nada', async () => {
    const a = await novoUsuario(app, 'imp@teste.com')
    const b = await novoUsuario(app, 'imp2@teste.com')

    const ok = await request(app).post('/api/transactions/import').set(a.auth).send({ items: [
      { categoryId: a.mercado.id, tipo: 'despesa', valorCentavos: 1500, data: '2026-12-02', descricao: 'Padaria' },
      { categoryId: a.salario.id, tipo: 'receita', valorCentavos: 200000, data: '2026-12-05' },
    ] })
    expect(ok.status).toBe(201)
    expect(ok.body.imported).toBe(2)
    expect((await request(app).get('/api/transactions?month=2026-12').set(a.auth)).body).toHaveLength(2)

    // categoria de outro usuário
    const alheia = await request(app).post('/api/transactions/import').set(b.auth).send({ items: [
      { categoryId: a.mercado.id, tipo: 'despesa', valorCentavos: 100, data: '2026-12-02' } ] })
    expect(alheia.status).toBe(400)

    // uma linha ruim derruba o lote inteiro
    const antes = (await request(app).get('/api/transactions').set(a.auth)).body.length
    const misto = await request(app).post('/api/transactions/import').set(a.auth).send({ items: [
      { categoryId: a.mercado.id, tipo: 'despesa', valorCentavos: 100, data: '2026-12-03' },
      { categoryId: a.mercado.id, tipo: 'receita', valorCentavos: 100, data: '2026-12-03' },
    ] })
    expect(misto.status).toBe(400)
    expect(misto.body.error).toContain('Linha 2')
    expect((await request(app).get('/api/transactions').set(a.auth)).body.length).toBe(antes)

    const dataRuim = await request(app).post('/api/transactions/import').set(a.auth).send({ items: [
      { categoryId: a.mercado.id, tipo: 'despesa', valorCentavos: 100, data: '2026-02-31' } ] })
    expect(dataRuim.status).toBe(400)
    const vazio = await request(app).post('/api/transactions/import').set(a.auth).send({ items: [] })
    expect(vazio.status).toBe(400)
  })
})