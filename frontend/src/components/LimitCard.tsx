import { Pencil, Plus } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { api } from '../lib/api'
import { brl, fromCentavos, monthLabel, toCentavos } from '../lib/format'

type Mode = 'set' | 'add' | null

// o limite é de cada mês: todo mês começa sem valor e você define de novo.
// "adicionar" soma um valor extra ao limite que já está no mês.
interface Props {
  despesas: number
  month: string
  limite: number // limite do mês, vindo do dashboard
  onSaved: () => void // pede ao dashboard para recarregar o limite
  className?: string
}

export default function LimitCard({ despesas, month, limite, onSaved, className = '' }: Props) {
  const [mode, setMode] = useState<Mode>(null)
  const [valor, setValor] = useState('')
  const [error, setError] = useState('')

  const pct = limite > 0 ? Math.min(100, Math.round((despesas / limite) * 100)) : 0

  function open(next: Mode) {
    setValor(next === 'set' && limite > 0 ? fromCentavos(limite) : '')
    setError('')
    setMode(next)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const centavos = valor.trim() === '' ? 0 : toCentavos(valor)
    if (Number.isNaN(centavos) || centavos < 0) return setError('Valor inválido')
    if (mode === 'add' && centavos === 0) return setError('Informe um valor maior que zero')
    try {
      if (mode === 'add') {
        await api('/settings/add', { method: 'POST', body: { month, valorCentavos: centavos } })
      } else {
        await api('/settings', { method: 'PUT', body: { month, limiteMensalCentavos: centavos } })
      }
      setMode(null)
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    }
  }

  return (
    <section className={`rounded-3xl bg-white p-5 shadow-sm ${className}`}>
      <div className="flex items-start justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-neutral-950">Limite mensal</h2>
          <p className="text-sm text-neutral-500">
            {limite > 0 ? `${brl(despesas)} de ${brl(limite)}` : 'Defina quanto quer gastar neste mês'}
          </p>
        </div>
        {!mode && limite > 0 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => open('add')}
              className="flex items-center gap-1 rounded-full px-3 py-1.5 text-xs font-medium text-orange-600 hover:bg-orange-50"
            >
              <Plus size={14} /> Adicionar
            </button>
            <button onClick={() => open('set')} aria-label="Editar limite" className="rounded-full p-2 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-900">
              <Pencil size={16} />
            </button>
          </div>
        )}
      </div>

      {mode ? (
        <form onSubmit={save} className="mt-4 space-y-3">
          <p className="text-sm text-neutral-600">
            {mode === 'add' ? 'Quanto você recebeu a mais? O valor é somado ao limite do mês.' : 'Novo limite para este mês.'}
          </p>
          <input
            autoFocus
            inputMode="decimal"
            placeholder={mode === 'add' ? 'Ex.: 200,00' : 'Ex.: 1.500,00 (vazio = sem limite)'}
            value={valor}
            onChange={(e) => setValor(e.target.value)}
            className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20"
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" className="flex-1 rounded-xl bg-neutral-950 py-2 text-sm font-medium text-white hover:bg-neutral-800">
              {mode === 'add' ? 'Somar ao limite' : 'Salvar'}
            </button>
            <button type="button" onClick={() => setMode(null)} className="rounded-xl border border-neutral-200 px-4 py-2 text-sm text-neutral-600 hover:bg-neutral-50">
              Cancelar
            </button>
          </div>
        </form>
      ) : limite > 0 ? (
        <div className="mt-4">
          <p className="text-4xl font-semibold tracking-tight">{pct}%</p>
          <div className="mt-3 h-3 overflow-hidden rounded-full bg-neutral-100">
            <div className="h-3 rounded-full bg-orange-500" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-3 text-sm text-neutral-500">
            {despesas <= limite ? `Restam ${brl(limite - despesas)} para gastar neste mês.` : `Você passou ${brl(despesas - limite)} do limite.`}
          </p>
        </div>
      ) : (
        <button onClick={() => open('set')} className="mt-4 w-full rounded-xl border border-dashed border-orange-400 bg-orange-50 py-3 text-sm font-medium text-orange-700 hover:bg-orange-100">
          Definir limite de {monthLabel(month)}
        </button>
      )}
    </section>
  )
}