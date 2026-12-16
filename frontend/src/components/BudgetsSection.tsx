import { ChevronLeft, ChevronRight, Pencil, Plus, Trash2 } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { api } from '../lib/api'
import { brl, currentMonth, fromCentavos, monthTitle, shiftMonth, toCentavos } from '../lib/format'
import { BudgetRow, Category } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { ErrorMessage } from './AuthLayout'
import { Card } from './Card'

// laranja normal, amarelo perto do limite, vermelho depois dele
const corDaBarra = (pct: number) => (pct >= 100 ? '#EF4444' : pct >= 80 ? '#EAB308' : '#F97316')

const input =
  'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'

export default function BudgetsSection() {
  const [month, setMonth] = useState(currentMonth())
  const budgets = useFetch<BudgetRow[]>(`/budgets?month=${month}`)
  const categories = useFetch<Category[]>('/categories')

  // 'novo' = formulário de adicionar; um id = editando o limite daquela categoria
  const [editando, setEditando] = useState<string | null>(null)
  const [categoryId, setCategoryId] = useState('')
  const [valor, setValor] = useState('')
  const [error, setError] = useState('')

  const rows = budgets.data ?? []
  const livres = (categories.data ?? []).filter((c) => c.tipo === 'despesa' && !rows.some((r) => r.categoryId === c.id))
  const isCurrent = month === currentMonth()

  function adicionar() {
    setError('')
    setCategoryId(livres[0]?.id ?? '')
    setValor('')
    setEditando('novo')
  }

  function editar(row: BudgetRow) {
    setError('')
    setCategoryId(row.categoryId)
    setValor(fromCentavos(row.limiteCentavos))
    setEditando(row.categoryId)
  }

  async function salvar(e: FormEvent) {
    e.preventDefault()
    const centavos = toCentavos(valor)
    if (!categoryId) return setError('Escolha uma categoria')
    if (!(centavos > 0)) return setError('Informe um limite maior que zero')
    try {
      await api(`/budgets/${categoryId}`, { method: 'PUT', body: { limiteCentavos: centavos } })
      setEditando(null)
      budgets.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    }
  }

  async function remover(row: BudgetRow) {
    if (!confirm(`Remover o orçamento de "${row.nome}"?`)) return
    try {
      await api(`/budgets/${row.categoryId}`, { method: 'DELETE' })
      budgets.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    }
  }

  const formulario = (
    <form onSubmit={salvar} className="space-y-3 rounded-2xl bg-neutral-100 p-4">
      {editando === 'novo' && (
        <select className={input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)} aria-label="Categoria">
          {livres.map((c) => (
            <option key={c.id} value={c.id}>{c.nome}</option>
          ))}
        </select>
      )}
      <input
        autoFocus
        inputMode="decimal"
        placeholder="Limite por mês. Ex.: 800,00"
        value={valor}
        onChange={(e) => setValor(e.target.value)}
        className={input}
      />
      <div className="flex gap-2">
        <button type="submit" className="flex-1 rounded-xl bg-neutral-950 py-2 text-sm font-medium text-white hover:bg-neutral-800">
          Salvar
        </button>
        <button type="button" onClick={() => setEditando(null)} className="rounded-xl border border-neutral-300 px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-100">
          Cancelar
        </button>
      </div>
    </form>
  )

  return (
    <Card
      title="Orçamento por categoria"
      subtitle="Quanto você quer gastar no máximo em cada categoria, por mês"
      action={
        <div className="flex items-center gap-1 rounded-full bg-neutral-100 p-1">
          <button onClick={() => setMonth(shiftMonth(month, -1))} aria-label="Mês anterior" className="rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100">
            <ChevronLeft size={16} />
          </button>
          <span className="min-w-28 text-center text-xs font-medium text-neutral-900">{monthTitle(month)}</span>
          <button
            onClick={() => setMonth(shiftMonth(month, 1))}
            disabled={isCurrent}
            aria-label="Próximo mês"
            className="rounded-full p-1.5 text-neutral-600 hover:bg-neutral-100 disabled:opacity-30"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <ErrorMessage message={error || budgets.error} />

        {rows.length === 0 && editando !== 'novo' && !budgets.loading && (
          <p className="text-sm text-neutral-500">Nenhum orçamento definido ainda.</p>
        )}

        <ul className="space-y-5">
          {rows.map((row) => {
            const pct = Math.round((row.gastoCentavos / row.limiteCentavos) * 100)
            return (
              <li key={row.categoryId}>
                {editando === row.categoryId ? (
                  <div className="space-y-2">
                    <p className="text-sm font-medium text-neutral-900">{row.nome}</p>
                    {formulario}
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2">
                      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: row.cor }} />
                      <span className="flex-1 truncate text-sm font-medium text-neutral-900">{row.nome}</span>
                      <span className="text-sm font-semibold text-neutral-950">{pct}%</span>
                      <button onClick={() => editar(row)} aria-label="Editar limite" className="rounded-full p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900">
                        <Pencil size={15} />
                      </button>
                      <button onClick={() => remover(row)} aria-label="Remover orçamento" className="rounded-full p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600">
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="mt-2 h-2.5 overflow-hidden rounded-full bg-neutral-100">
                      <div className="h-2.5 rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: corDaBarra(pct) }} />
                    </div>
                    <p className="mt-1.5 text-xs text-neutral-500">
                      {brl(row.gastoCentavos)} de {brl(row.limiteCentavos)} ·{' '}
                      {row.gastoCentavos <= row.limiteCentavos
                        ? `restam ${brl(row.limiteCentavos - row.gastoCentavos)}`
                        : `passou ${brl(row.gastoCentavos - row.limiteCentavos)}`}
                    </p>
                  </>
                )}
              </li>
            )
          })}
        </ul>

        {editando === 'novo' ? (
          formulario
        ) : (
          <button
            onClick={adicionar}
            disabled={livres.length === 0}
            className="flex w-full items-center justify-center gap-2 rounded-xl border border-dashed border-orange-400 bg-orange-50 py-2.5 text-sm font-medium text-orange-700 hover:bg-orange-100 disabled:opacity-50"
          >
            <Plus size={16} /> {livres.length === 0 && rows.length > 0 ? 'Todas as categorias já têm orçamento' : 'Adicionar orçamento'}
          </button>
        )}
      </div>
    </Card>
  )
}