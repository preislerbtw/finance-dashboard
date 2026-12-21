import { ChevronLeft, ChevronRight, Printer } from 'lucide-react'
import { ReactNode, useEffect, useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import CategoryDonut from '../components/CategoryDonut'
import DeltaBadge from '../components/DeltaBadge'
import { markReportSeen } from '../components/ReportBanner'
import ReportHistory from '../components/ReportHistory'
import { brl, currentMonth, monthLabel, monthTitle, shiftMonth } from '../lib/format'
import { Summary } from '../lib/types'
import { useFetch } from '../lib/useFetch'

const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/

function Card({ title, subtitle, children, className = '' }: { title: string; subtitle?: string; children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-3xl bg-white p-5 shadow-sm ${className}`}>
      <h2 className="text-base font-semibold text-neutral-950">{title}</h2>
      {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
      <div className="mt-4">{children}</div>
    </section>
  )
}

function Stat({ label, value, children, tone = '' }: { label: string; value: string; children?: ReactNode; tone?: string }) {
  return (
    <div className="flex flex-col rounded-3xl bg-white p-5 shadow-sm">
      <span className="text-sm text-neutral-500">{label}</span>
      <p className={`mt-2 text-2xl font-semibold tracking-tight text-neutral-950 ${tone}`}>{value}</p>
      {children}
    </div>
  )
}

interface Row {
  id: string
  nome: string
  cor: string
  atual: number
  anterior: number
}

export default function Relatorios() {
  const [params, setParams] = useSearchParams()
  const defaultMonth = shiftMonth(currentMonth(), -1) // o mês que acabou de fechar
  const raw = params.get('month')
  const month = raw && MONTH_RE.test(raw) ? raw : defaultMonth
  const previousMonth = shiftMonth(month, -1)
  const isCurrent = month === currentMonth()

  const cur = useFetch<Summary>(`/dashboard/summary?month=${month}`)
  const prev = useFetch<Summary>(`/dashboard/summary?month=${previousMonth}`)

  // abrir o relatório do mês passado dispensa o aviso do dashboard
  useEffect(() => {
    if (month === defaultMonth) markReportSeen(month)
  }, [month, defaultMonth])

  const go = (delta: number) => setParams({ month: shiftMonth(month, delta) })

  const rows = useMemo<Row[]>(() => {
    const map = new Map<string, Row>()
    for (const c of cur.data?.despesasPorCategoria ?? []) {
      map.set(c.categoryId, { id: c.categoryId, nome: c.nome, cor: c.cor, atual: c.total, anterior: 0 })
    }
    for (const p of prev.data?.despesasPorCategoria ?? []) {
      const row = map.get(p.categoryId)
      if (row) row.anterior = p.total
      else map.set(p.categoryId, { id: p.categoryId, nome: p.nome, cor: p.cor, atual: 0, anterior: p.total })
    }
    return [...map.values()].sort((a, b) => b.atual - a.atual || b.anterior - a.anterior)
  }, [cur.data, prev.data])

  const insights = useMemo(() => {
    const list: string[] = []
    const s = cur.data
    if (!s) return list

    const top = s.despesasPorCategoria[0]
    if (top && s.totalDespesasCentavos > 0) {
      const pct = Math.round((top.total / s.totalDespesasCentavos) * 100)
      list.push(`Sua maior despesa foi ${top.nome}: ${brl(top.total)} (${pct}% do total).`)
    }

    const changes = rows.map((r) => ({ ...r, diff: r.atual - r.anterior })).filter((r) => r.anterior > 0 && r.diff !== 0)
    const up = changes.filter((r) => r.diff > 0).sort((a, b) => b.diff - a.diff)[0]
    const down = changes.filter((r) => r.diff < 0).sort((a, b) => a.diff - b.diff)[0]
    if (up) list.push(`${up.nome} foi a categoria que mais subiu: ${brl(up.diff)} a mais que no mês anterior.`)
    if (down) list.push(`${down.nome} foi a que mais caiu: ${brl(-down.diff)} a menos que no mês anterior.`)

    if (s.totalReceitasCentavos > 0 || s.totalDespesasCentavos > 0) {
      list.push(
        s.saldoCentavos >= 0
          ? `O mês fechou com saldo positivo de ${brl(s.saldoCentavos)}.`
          : `O mês fechou no vermelho: ${brl(-s.saldoCentavos)} a mais em despesas do que em receitas.`,
      )
    }
    return list
  }, [cur.data, rows])

  const s = cur.data
  const p = prev.data
  const empty = s && s.totalDespesasCentavos === 0 && s.totalReceitasCentavos === 0

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <header className="mb-2 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold text-neutral-950">Relatório de {monthTitle(month)}</h1>
          <p className="text-sm text-neutral-500">Comparado com {monthLabel(previousMonth)}</p>
        </div>

        <div className="flex items-center gap-2 print:hidden">
          <button
            onClick={() => window.print()}
            className="flex items-center gap-2 rounded-full bg-white px-4 py-2.5 text-sm font-medium text-neutral-800 shadow-sm transition hover:bg-neutral-50"
          >
            <Printer size={16} /> Imprimir / PDF
          </button>
          <div className="flex items-center gap-1 rounded-full bg-white p-1 shadow-sm">
            <button onClick={() => go(-1)} aria-label="Mês anterior" className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100">
              <ChevronLeft size={18} />
            </button>
            <span className="min-w-32 text-center text-sm font-medium text-neutral-900">{monthTitle(month)}</span>
            <button
              onClick={() => go(1)}
              disabled={isCurrent}
              aria-label="Próximo mês"
              className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent"
            >
              <ChevronRight size={18} />
            </button>
          </div>
        </div>
      </header>

      {cur.error && <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700">{cur.error}</p>}
      {!s && !cur.error && <p className="text-sm text-neutral-500">Carregando...</p>}

      {s && empty && (
        <Card title="Sem movimentações">
          <p className="text-sm text-neutral-500">Não há lançamentos em {monthLabel(month)}.</p>
        </Card>
      )}

      {s && !empty && (
        <div className={cur.loading || prev.loading ? 'space-y-4 opacity-60 transition' : 'space-y-4 transition'}>
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat label="Receitas" value={brl(s.totalReceitasCentavos)}>
              <DeltaBadge current={s.totalReceitasCentavos} previous={p?.totalReceitasCentavos ?? 0} />
            </Stat>
            <Stat label="Despesas" value={brl(s.totalDespesasCentavos)}>
              <DeltaBadge current={s.totalDespesasCentavos} previous={p?.totalDespesasCentavos ?? 0} goodWhen="down" />
            </Stat>
            <Stat label="Saldo" value={brl(s.saldoCentavos)} tone={s.saldoCentavos < 0 ? '!text-red-600' : ''} />
          </div>

          {insights.length > 0 && (
            <Card title="Destaques do mês">
              <ul className="space-y-2 text-sm text-neutral-800">
                {insights.map((t) => (
                  <li key={t} className="flex gap-2">
                    <i className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" />
                    {t}
                  </li>
                ))}
              </ul>
            </Card>
          )}

          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Gastos por categoria" subtitle="Distribuição das despesas">
              <CategoryDonut data={s.despesasPorCategoria} />
            </Card>

            <Card title="Mês a mês" subtitle={`${monthTitle(month)} vs ${monthLabel(previousMonth)}`}>
              {rows.length === 0 ? (
                <p className="text-sm text-neutral-500">Nenhuma despesa para comparar.</p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="text-left text-xs text-neutral-500">
                        <th className="pb-2 font-medium">Categoria</th>
                        <th className="pb-2 text-right font-medium">Atual</th>
                        <th className="pb-2 text-right font-medium">Anterior</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-100">
                      {rows.map((r) => (
                        <tr key={r.id}>
                          <td className="py-2.5">
                            <span className="flex items-center gap-2 font-medium text-neutral-800">
                              <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: r.cor }} />
                              {r.nome}
                            </span>
                            <DeltaBadge current={r.atual} previous={r.anterior} goodWhen="down" />
                          </td>
                          <td className="py-2.5 text-right font-semibold text-neutral-950">{brl(r.atual)}</td>
                          <td className="py-2.5 text-right text-neutral-500">{brl(r.anterior)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </Card>
          </div>
        </div>
      )}

      <ReportHistory month={month} onSelect={(m) => setParams({ month: m })} />
    </div>
  )
}