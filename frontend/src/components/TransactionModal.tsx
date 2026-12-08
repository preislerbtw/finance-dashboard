import { X } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { api } from '../lib/api'
import { brl, fromCentavos, toCentavos, today } from '../lib/format'
import { ReceiptItem } from '../lib/scan'
import { Category, Transaction, TransactionType } from '../lib/types'
import { ErrorMessage } from './AuthLayout'

interface Props {
  categories: Category[]
  initial: Transaction | null
  preset?: Partial<Pick<Transaction, 'valorCentavos' | 'categoryId' | 'data' | 'descricao'>> // valores já preenchidos para um lançamento novo (ex.: lidos de um recibo)
  itens?: ReceiptItem[]
  onClose: () => void
  onSaved: () => void
}

export default function TransactionModal({ categories, initial, preset, itens = [], onClose, onSaved }: Props) {
  const base = initial ?? preset
  const [tipo, setTipo] = useState<TransactionType>(initial?.tipo ?? 'despesa')
  const [valor, setValor] = useState(base?.valorCentavos ? fromCentavos(base.valorCentavos) : '')
  const [categoryId, setCategoryId] = useState(
    base?.categoryId ?? categories.find((c) => c.tipo === 'despesa')?.id ?? '',
  )
  const [data, setData] = useState(base?.data ?? today())
  const [descricao, setDescricao] = useState(base?.descricao ?? '')
  const [pago, setPago] = useState(initial?.pago ?? true)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const options = categories.filter((c) => c.tipo === tipo)

  function changeTipo(novo: TransactionType) {
    setTipo(novo)
    setCategoryId(categories.find((c) => c.tipo === novo)?.id ?? '')
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError('')
    const valorCentavos = toCentavos(valor)
    if (!(valorCentavos > 0)) return setError('Informe um valor maior que zero')
    if (!categoryId) return setError('Escolha uma categoria')

    setLoading(true)
    try {
      const body = { tipo, valorCentavos, categoryId, data, descricao, pago }
      if (initial) await api(`/transactions/${initial.id}`, { method: 'PUT', body })
      else await api('/transactions', { method: 'POST', body })
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
      setLoading(false)
    }
  }

  const input =
    'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none transition focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-md space-y-4 overflow-y-auto rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">
            {initial ? 'Editar lançamento' : preset ? 'Confira os dados do recibo' : 'Novo lançamento'}
          </h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-neutral-100 p-1">
          {(['despesa', 'receita'] as const).map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => changeTipo(t)}
              className={`rounded-lg py-2 text-sm font-medium capitalize transition ${
                tipo === t ? 'bg-neutral-950 text-white' : 'text-neutral-600'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700">Valor (R$)</span>
          <input
            className={input}
            inputMode="decimal"
            placeholder="0,00"
            autoFocus
            value={valor}
            onChange={(e) => setValor(e.target.value)}
          />
        </label>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700">Categoria</span>
          <select className={input} value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
            {options.map((c) => (
              <option key={c.id} value={c.id}>{c.nome}</option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Data</span>
            <input className={input} type="date" value={data} onChange={(e) => setData(e.target.value)} required />
          </label>
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Descrição</span>
            <input className={input} placeholder="Ex.: Mercado" value={descricao} onChange={(e) => setDescricao(e.target.value)} />
          </label>
        </div>

        {itens.length > 0 && (
          <details className="rounded-xl bg-neutral-100 px-3.5 py-2.5 text-sm">
            <summary className="cursor-pointer font-medium text-neutral-700">
              {itens.length} {itens.length === 1 ? 'item lido' : 'itens lidos'} do recibo
            </summary>
            <ul className="mt-2 space-y-1">
              {itens.map((item, i) => (
                <li key={i} className="flex justify-between gap-3 text-neutral-600">
                  <span className="truncate">
                    {item.quantidade !== 1 && `${item.quantidade}x `}{item.descricao}
                  </span>
                  <span className="shrink-0">{brl(item.valorCentavos)}</span>
                </li>
              ))}
            </ul>
          </details>
        )}

        <label className="flex items-center gap-2 text-sm text-neutral-700">
          <input type="checkbox" checked={pago} onChange={(e) => setPago(e.target.checked)} className="h-4 w-4 accent-orange-500" />
          Já foi pago
        </label>

        <ErrorMessage message={error} />

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded-xl bg-neutral-950 py-2.5 text-sm font-medium text-white transition hover:bg-neutral-800 disabled:opacity-60"
        >
          {loading ? 'Salvando...' : 'Salvar'}
        </button>
      </form>
    </div>
  )
}