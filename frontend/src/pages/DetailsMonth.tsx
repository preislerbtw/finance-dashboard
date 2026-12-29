import { ArrowDownRight, ArrowUpRight, ChevronDown, ChevronLeft, ChevronRight, Wallet, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { Card, StatCard } from '../components/Card'
import { useChartColors } from '../lib/chartColors'
import { brl, brlShort, currentMonth, formatDate, monthTitle, shiftMonth } from '../lib/format'
import { Category, DayPoint, Summary, Transaction } from '../lib/types'
import { useFetch } from '../lib/useFetch'

type Filtro = 'todas' | 'despesa' | 'receita'

const FILTROS: { value: Filtro; label: string }[] = [
  { value: 'todas', label: 'Todas' },
  { value: 'despesa', label: 'Despesas' },
  { value: 'receita', label: 'Receitas' },
]

// '2026-12-05' -> 'sex., 05/12'
function diaLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const semana = new Date(y, m - 1, d).toLocaleDateString('pt-BR', { weekday: 'short' })
  return `${semana} ${formatDate(iso).slice(0, 5)}`
}

export default function MesDetalhe() {
  const { month = '' } = useParams()
  const valido = /^\d{4}-(0[1-9]|1[0-2])$/.test(month)
  // os hooks precisam rodar sempre; com mês inválido, usamos o atual e redirecionamos abaixo
  const mes = valido ? month : currentMonth()

  const { ink, grid, axis, tooltipStyle } = useChartColors()
  const [filtro, setFiltro] = useState<Filtro>('todas')
  const [diaSelecionado, setDiaSelecionado] = useState<number | null>(null)
  const [abertas, setAbertas] = useState<Set<string>>(new Set()) // categorias com a lista aberta

  const summary = useFetch<Summary>(`/dashboard/summary?month=${mes}`).data
  const dailyRaw = useFetch<DayPoint[]>(`/dashboard/daily?month=${mes}`).data
  const { data: transacoesRaw, loading } = useFetch<Transaction[]>(`/transactions?month=${mes}`)
  const categories = useFetch<Category[]>('/categories').data
  const settings = useFetch<{ limiteMensalCentavos: number }>(`/settings?month=${mes}`).data

  const catById = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])
  const isCurrent = mes === currentMonth()

  const daily = useMemo(() => {
    const hoje = new Date().getDate()
    return (dailyRaw ?? [])
      .filter((d) => !isCurrent || d.dia <= hoje)
      .map((d) => ({ dia: d.dia, label: String(d.dia).padStart(2, '0'), valor: d.despesasCentavos }))
  }, [dailyRaw, isCurrent])

  // compras em ordem cronológica, agrupadas por dia
  const grupos = useMemo(() => {
    const lista = [...(transacoesRaw ?? [])]
      .filter((t) => filtro === 'todas' || t.tipo === filtro)
      .filter((t) => diaSelecionado === null || Number(t.data.slice(8, 10)) === diaSelecionado)
      .sort((a, b) => a.data.localeCompare(b.data))
    const porDia = new Map<string, Transaction[]>()
    for (const t of lista) porDia.set(t.data, [...(porDia.get(t.data) ?? []), t])
    return [...porDia.entries()]
  }, [transacoesRaw, filtro, diaSelecionado])

  // despesas do mês separadas por categoria, da compra mais recente para a mais antiga
  const gastosPorCategoria = useMemo(() => {
    const map = new Map<string, Transaction[]>()
    for (const t of transacoesRaw ?? []) {
      if (t.tipo !== 'despesa') continue
      map.set(t.categoryId, [...(map.get(t.categoryId) ?? []), t])
    }
    for (const lista of map.values()) lista.sort((a, b) => b.data.localeCompare(a.data))
    return map
  }, [transacoesRaw])

  const total = grupos.reduce((s, [, ts]) => s + ts.length, 0)

  if (!valido) return <Navigate to="/" replace />

  const despesas = summary?.totalDespesasCentavos ?? 0
  const receitas = summary?.totalReceitasCentavos ?? 0
  const limite = settings?.limiteMensalCentavos ?? 0
  // com limite definido, o saldo é o que ainda resta dele; sem limite, receitas - despesas
  const saldo = limite > 0 ? limite - despesas : receitas - despesas
  const porCategoria = summary?.despesasPorCategoria ?? []
  const totalCat = porCategoria.reduce((s, c) => s + c.total, 0)

  function alternarCategoria(id: string) {
    setAbertas((atual) => {
      const novo = new Set(atual)
      if (!novo.delete(id)) novo.add(id)
      return novo
    })
  }

  function selecionarDia(index: unknown) {
    const ponto = daily[Number(index)]
    if (!ponto) return
    setDiaSelecionado((atual) => (atual === ponto.dia ? null : ponto.dia))
  }

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link to="/" className="text-xs font-medium text-orange-600 hover:underline">Voltar ao painel</Link>
          <h1 className="text-3xl font-semibold text-neutral-950">{monthTitle(mes)}</h1>
          <p className="text-sm text-neutral-500">Tudo o que entrou e saiu neste mês</p>
        </div>

        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
          <Link
            to={`/mes/${shiftMonth(mes, -1)}`}
            onClick={() => setDiaSelecionado(null)}
            aria-label="Mês anterior"
            className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100"
          >
            <ChevronLeft size={18} />
          </Link>
          <span className="min-w-36 text-center text-sm font-medium text-neutral-900">{monthTitle(mes)}</span>
          {isCurrent ? (
            <span className="p-2 text-neutral-600 opacity-30"><ChevronRight size={18} /></span>
          ) : (
            <Link
              to={`/mes/${shiftMonth(mes, 1)}`}
              onClick={() => setDiaSelecionado(null)}
              aria-label="Próximo mês"
              className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100"
            >
              <ChevronRight size={18} />
            </Link>
          )}
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard highlight label="Despesas do mês" value={brl(despesas)} icon={<ArrowDownRight size={18} />} />
        <StatCard label="Receitas do mês" value={brl(receitas)} icon={<ArrowUpRight size={18} />} />
        <StatCard label="Saldo" value={brl(saldo)} icon={<Wallet size={18} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="Gasto por dia" subtitle="Clique em um dia para ver só as compras dele" className="lg:col-span-3">
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily} onClick={(state) => selecionarDia(state?.activeTooltipIndex)} style={{ cursor: 'pointer' }}>
                <defs>
                  <linearGradient id="fillMes" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#F97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="label" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: axis }} />
                <YAxis axisLine={false} tickLine={false} width={36} tickFormatter={brlShort} tick={{ fontSize: 12, fill: axis }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: ink }}
                  formatter={(v) => brl(Number(v))}
                  labelFormatter={(d) => `Dia ${d}`}
                />
                <Area
                  type="monotone"
                  dataKey="valor"
                  name="Gasto"
                  stroke="#F97316"
                  strokeWidth={2.5}
                  fill="url(#fillMes)"
                  dot={(props: { cx?: number; cy?: number; payload?: { dia: number } }) => (
                    <circle
                      key={props.payload?.dia}
                      cx={props.cx}
                      cy={props.cy}
                      r={props.payload?.dia === diaSelecionado ? 5 : 0}
                      fill="#F97316"
                    />
                  )}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Por categoria" subtitle="Onde o dinheiro foi" className="lg:col-span-2">
          {porCategoria.length === 0 ? (
            <p className="text-sm text-neutral-500">Nenhuma despesa neste mês.</p>
          ) : (
            <ul className="space-y-4">
              {porCategoria.map((c) => {
                const gastos = gastosPorCategoria.get(c.categoryId) ?? []
                const aberta = abertas.has(c.categoryId)
                return (
                  <li key={c.categoryId}>
                    <button
                      onClick={() => alternarCategoria(c.categoryId)}
                      aria-expanded={aberta}
                      className="block w-full text-left"
                    >
                      <span className="flex justify-between text-sm">
                        <span className="flex items-center gap-1.5 font-medium text-neutral-800">
                          <ChevronDown size={14} className={`text-neutral-400 transition ${aberta ? 'rotate-180' : ''}`} />
                          {c.nome}
                          <span className="text-xs font-normal text-neutral-400">{gastos.length}</span>
                        </span>
                        <span className="text-neutral-500">
                          {brl(c.total)} <span className="text-neutral-400">({Math.round((c.total / totalCat) * 100)}%)</span>
                        </span>
                      </span>
                      <span className="mt-1.5 block h-2 rounded-full bg-neutral-100">
                        <span className="block h-2 rounded-full" style={{ width: `${(c.total / totalCat) * 100}%`, background: c.cor }} />
                      </span>
                    </button>

                    {aberta && (
                      <ul className="mt-3 space-y-2.5 border-l-2 pl-3" style={{ borderColor: c.cor }}>
                        {gastos.map((t) => (
                          <li key={t.id} className="flex items-start justify-between gap-3 text-sm">
                            <div className="min-w-0">
                              <p className="truncate text-neutral-800">{t.descricao || 'Sem descrição'}</p>
                              <p className="text-xs text-neutral-500">{formatDate(t.data)}</p>
                            </div>
                            <span className="shrink-0 font-medium text-neutral-950">{brl(t.valorCentavos)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </Card>
      </div>

      <Card
        title="Lançamentos"
        subtitle={`${total} ${total === 1 ? 'lançamento' : 'lançamentos'}${diaSelecionado ? ` no dia ${String(diaSelecionado).padStart(2, '0')}` : ''}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            {diaSelecionado !== null && (
              <button
                onClick={() => setDiaSelecionado(null)}
                className="flex items-center gap-1 rounded-full bg-orange-100 px-3 py-1 text-xs font-medium text-orange-700 hover:bg-orange-100"
              >
                Dia {String(diaSelecionado).padStart(2, '0')} <X size={14} />
              </button>
            )}
            <div className="flex rounded-full bg-neutral-100 p-1">
              {FILTROS.map((f) => (
                <button
                  key={f.value}
                  onClick={() => setFiltro(f.value)}
                  className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                    filtro === f.value ? 'bg-white text-neutral-950 shadow-sm' : 'text-neutral-500 hover:text-neutral-900'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        }
      >
        {loading && !transacoesRaw ? (
          <p className="text-sm text-neutral-500">Carregando…</p>
        ) : grupos.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nenhum lançamento aqui.{' '}
            <Link to="/transacoes" className="font-medium text-orange-600 hover:underline">Ir para Transações</Link>.
          </p>
        ) : (
          <div className="space-y-5">
            {grupos.map(([data, ts]) => {
              const gastoDia = ts.filter((t) => t.tipo === 'despesa').reduce((s, t) => s + t.valorCentavos, 0)
              return (
                <div key={data}>
                  <div className="flex items-baseline justify-between border-b border-neutral-200 pb-1.5">
                    <h3 className="text-sm font-semibold capitalize text-neutral-800">{diaLabel(data)}</h3>
                    {gastoDia > 0 && <span className="text-xs text-neutral-500">{brl(gastoDia)} gastos no dia</span>}
                  </div>
                  <ul className="divide-y divide-neutral-100">
                    {ts.map((t) => {
                      const cat = catById.get(t.categoryId)
                      return (
                        <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                          <div className="flex min-w-0 items-center gap-3">
                            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: cat?.cor ?? '#6b7280' }} />
                            <div className="min-w-0">
                              <p className="truncate text-sm font-medium text-neutral-900">{t.descricao || cat?.nome}</p>
                              <p className="text-xs text-neutral-500">{cat?.nome}</p>
                            </div>
                          </div>
                          <div className="flex items-center gap-3">
                            <span className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${t.pago ? 'bg-neutral-100 text-neutral-600' : 'bg-orange-100 text-orange-700'}`}>
                              {t.pago ? 'Pago' : 'Pendente'}
                            </span>
                            <span className={`w-28 text-right text-sm font-semibold ${t.tipo === 'receita' ? 'text-orange-600' : 'text-neutral-950'}`}>
                              {t.tipo === 'receita' ? '+' : '-'} {brl(t.valorCentavos)}
                            </span>
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                </div>
              )
            })}
          </div>
        )}
      </Card>
    </div>
  )
}