import { ChevronLeft, ChevronRight } from 'lucide-react'
import { useEffect, useState } from 'react'
import { brl, currentMonth } from '../lib/format'
import { MonthPoint } from '../lib/types'
import { useFetch } from '../lib/useFetch'

const nomeDoMes = (mes: number) =>
  new Date(2000, mes - 1, 1).toLocaleDateString('pt-BR', { month: 'long' })

// lista os 12 meses do ano; clicar abre o relatório daquele mês
export default function ReportHistory({ month, onSelect }: { month: string; onSelect: (m: string) => void }) {
  const [year, setYear] = useState(month.slice(0, 4))
  useEffect(() => setYear(month.slice(0, 4)), [month])

  const { data, error } = useFetch<MonthPoint[]>(`/dashboard/monthly?year=${year}`)
  const now = currentMonth()
  const thisYear = now.slice(0, 4)

  return (
    <section className="rounded-3xl bg-white p-5 shadow-sm print:hidden">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-950">Histórico de relatórios</h2>
          <p className="text-sm text-neutral-500">Toque em um mês para abrir o relatório</p>
        </div>
        <div className="flex items-center gap-1 rounded-full bg-neutral-50 p-1">
          <button onClick={() => setYear(String(Number(year) - 1))} aria-label="Ano anterior"
            className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-12 text-center text-sm font-medium text-neutral-900">{year}</span>
          <button onClick={() => setYear(String(Number(year) + 1))} disabled={year >= thisYear} aria-label="Próximo ano"
            className="rounded-full p-2 text-neutral-600 transition hover:bg-neutral-100 disabled:opacity-30 disabled:hover:bg-transparent">
            <ChevronRight size={16} />
          </button>
        </div>
      </div>

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
      {!data && !error && <p className="mt-4 text-sm text-neutral-500">Carregando...</p>}

      {data && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.map((p) => {
            const key = `${year}-${String(p.mes).padStart(2, '0')}`
            const saldo = p.receitasCentavos - p.despesasCentavos
            const vazio = p.receitasCentavos === 0 && p.despesasCentavos === 0
            if (key > now) return null
            return (
              <button
                key={key}
                onClick={() => {
                  onSelect(key)
                  window.scrollTo({ top: 0, behavior: 'smooth' })
                }}
                className={`rounded-2xl border p-4 text-left transition hover:bg-neutral-50 ${
                  key === month ? 'border-orange-500 ring-1 ring-orange-500' : 'border-neutral-200'
                } ${vazio ? 'opacity-50' : ''}`}
              >
                <span className="text-sm font-medium capitalize text-neutral-900">{nomeDoMes(p.mes)}</span>
                {vazio ? (
                  <p className="mt-1 text-sm text-neutral-500">Sem movimentações</p>
                ) : (
                  <>
                    <p className={`mt-1 text-lg font-semibold ${saldo < 0 ? 'text-red-600' : 'text-neutral-950'}`}>
                      {brl(saldo)}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {brl(p.receitasCentavos)} entrou · {brl(p.despesasCentavos)} saiu
                    </p>
                  </>
                )}
              </button>
            )
          })}
        </div>
      )}
    </section>
  )
}