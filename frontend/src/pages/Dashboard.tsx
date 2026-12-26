import { ArrowDownRight, ArrowUpRight, ChevronLeft, ChevronRight, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { Link, useNavigate } from 'react-router-dom'
import { Card, StatCard } from '../components/Card'
import CategoryDonut from '../components/CategoryDonut'
import DeltaBadge from '../components/DeltaBadge'
import LimitCard from '../components/LimitCard'
import ReportBanner from '../components/ReportBanner'
import { useAuth } from '../context/AuthContext'
import { useChartColors } from '../lib/chartColors'
import { brl, brlShort, currentMonth, formatDate, monthLabel, monthTitle, shiftMonth } from '../lib/format'
import { Category, DayPoint, MonthPoint, Summary, Transaction } from '../lib/types'
import { useFetch } from '../lib/useFetch'

const MESES = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'
}

export default function Dashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [month, setMonth] = useState(currentMonth())
  const year = month.slice(0, 4)
  const isCurrent = month === currentMonth()

  // clicar numa barra abre os lançamentos daquele mês (rota /mes/:month, formato YYYY-MM)
  const goToMonth = (index: unknown) => {
    const i = Number(index)
    if (Number.isInteger(i) && i >= 0 && i < 12) navigate(`/mes/${year}-${String(i + 1).padStart(2, '0')}`)
  }

  const { dark, ink, grid, axis, cursor, tooltipStyle } = useChartColors()

  const summary = useFetch<Summary>(`/dashboard/summary?month=${month}`).data
  const previousMonth = shiftMonth(month, -1)
  const previous = useFetch<Summary>(`/dashboard/summary?month=${previousMonth}`).data
  const monthlyRaw = useFetch<MonthPoint[]>(`/dashboard/monthly?year=${year}`).data
  const dailyRaw = useFetch<DayPoint[]>(`/dashboard/daily?month=${month}`).data
  const recentRaw = useFetch<Transaction[]>(`/transactions?month=${month}`).data
  const categories = useFetch<Category[]>('/categories').data
  const settings = useFetch<{ limiteMensalCentavos: number }>(`/settings?month=${month}`)

  const monthly = useMemo(
    () => (monthlyRaw ?? []).map((m) => ({ mes: MESES[m.mes - 1], despesas: m.despesasCentavos, receitas: m.receitasCentavos })),
    [monthlyRaw],
  )
  const daily = useMemo(() => {
    const hoje = new Date().getDate()
    return (dailyRaw ?? [])
      .filter((d) => !isCurrent || d.dia <= hoje) // no mês atual, não desenha dias futuros
      .map((d) => ({ dia: String(d.dia).padStart(2, '0'), valor: d.despesasCentavos }))
  }, [dailyRaw, isCurrent])
  const catById = useMemo(() => new Map((categories ?? []).map((c) => [c.id, c])), [categories])

  const despesas = summary?.totalDespesasCentavos ?? 0
  const receitas = summary?.totalReceitasCentavos ?? 0
  const limite = settings.data?.limiteMensalCentavos ?? 0
  // com limite definido, o saldo é o que ainda resta dele; sem limite, receitas - despesas
  const saldo = limite > 0 ? limite - despesas : receitas - despesas
  const porCategoria = summary?.despesasPorCategoria ?? []
  const prevDespesas = previous?.totalDespesasCentavos ?? 0
  const prevReceitas = previous?.totalReceitasCentavos ?? 0
  // no mês atual, o "mês anterior" é o relatório que acabou de fechar
  const showReportBanner = isCurrent && new Date().getDate() <= 10 && prevDespesas + prevReceitas > 0
  const recent = (recentRaw ?? []).slice(0, 5)

  const firstName = user?.nome.split(' ')[0]

  return (
    <div className="mx-auto max-w-6xl space-y-4">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-neutral-950">
            {greeting()}, {firstName}
          </h1>
          <p className="text-sm text-neutral-500">Resumo de {monthLabel(month)}</p>
          {!isCurrent && (
            <button onClick={() => setMonth(currentMonth())} className="mt-1 text-xs font-medium text-orange-600 hover:underline">
              Voltar ao mês atual
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
          <button
            onClick={() => setMonth(shiftMonth(month, -1))}
            aria-label="Mês anterior"
            className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100"
          >
            <ChevronLeft size={18} />
          </button>
          <span className="min-w-36 text-center text-sm font-medium text-neutral-900">{monthTitle(month)}</span>
          <button
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={isCurrent}
            aria-label="Próximo mês"
            className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </header>

      {showReportBanner && <ReportBanner month={previousMonth} />}

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard
          highlight
          label="Despesas do mês"
          value={brl(despesas)}
          icon={<ArrowDownRight size={18} />}
          footer={<DeltaBadge current={despesas} previous={prevDespesas} goodWhen="down" onAccent />}
        />
        <StatCard
          label="Receitas do mês"
          value={brl(receitas)}
          icon={<ArrowUpRight size={18} />}
          footer={<DeltaBadge current={receitas} previous={prevReceitas} />}
        />
        <StatCard label="Saldo" value={brl(saldo)} icon={<Wallet size={18} />} />
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="Gasto por mês" subtitle={`Despesas e receitas de ${year}. Clique em um mês para ver os detalhes`} className="lg:col-span-3">
          <div className="mb-2 flex gap-4 text-xs text-neutral-500">
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm" style={{ background: ink }} /> Despesas</span>
            <span className="flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-orange-500" /> Receitas</span>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthly} barGap={4} onClick={(state) => goToMonth(state?.activeTooltipIndex)} style={{ cursor: 'pointer' }}>
                <defs>
                  <pattern id="stripes" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                    <rect width="6" height="6" fill="#FDBA74" />
                    <rect width="3" height="6" fill="#F97316" />
                  </pattern>
                </defs>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="mes" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: axis }} />
                <YAxis axisLine={false} tickLine={false} width={36} tickFormatter={brlShort} tick={{ fontSize: 12, fill: axis }} />
                <Tooltip
                  cursor={{ fill: cursor }}
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: ink }}
                  formatter={(v) => brl(Number(v))}
                />
                <Bar dataKey="despesas" name="Despesas" fill={ink} radius={[6, 6, 0, 0]} />
                <Bar dataKey="receitas" name="Receitas" fill="url(#stripes)" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card title="Por categoria" subtitle="Onde o dinheiro foi neste mês" className="lg:col-span-2">
          <CategoryDonut data={porCategoria} />
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-5">
        <Card title="Evolução do mês" subtitle="Gasto de cada dia, dos pequenos aos grandes" className="lg:col-span-3">
          <div className="h-56">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={daily}>
                <defs>
                  <linearGradient id="fill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F97316" stopOpacity={0.35} />
                    <stop offset="100%" stopColor="#F97316" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke={grid} />
                <XAxis dataKey="dia" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: axis }} />
                <YAxis axisLine={false} tickLine={false} width={36} tickFormatter={brlShort} tick={{ fontSize: 12, fill: axis }} />
                <Tooltip
                  contentStyle={tooltipStyle}
                  labelStyle={{ color: ink }}
                  formatter={(v) => brl(Number(v))}
                  labelFormatter={(d) => `Dia ${d}`}
                />
                <Area type="monotone" dataKey="valor" name="Gasto" stroke="#F97316" strokeWidth={2.5} fill="url(#fill)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <LimitCard despesas={despesas} month={month} limite={limite} onSaved={settings.reload} className="lg:col-span-2" />
      </div>

      <Card title="Últimos lançamentos">
        {recent.length === 0 ? (
          <p className="text-sm text-neutral-500">
            Nada por aqui.{' '}
            <Link to="/transacoes" className="font-medium text-orange-600 hover:underline">Ir para Transações</Link>.
          </p>
        ) : (
          <ul className="divide-y divide-neutral-100">
            {recent.map((t) => (
              <li key={t.id} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-neutral-900">{t.descricao || catById.get(t.categoryId)?.nome}</p>
                  <p className="text-xs text-neutral-500">{catById.get(t.categoryId)?.nome} · {formatDate(t.data)}</p>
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
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}