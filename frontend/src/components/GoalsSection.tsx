import { Pencil, Plus, Trash2, X } from 'lucide-react'
import { FormEvent, useState } from 'react'
import { api } from '../lib/api'
import { brl, formatDate, fromCentavos, today, toCentavos } from '../lib/format'
import { Goal } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { ErrorMessage } from './AuthLayout'
import { Card } from './Card'

const input =
  'w-full rounded-xl border border-neutral-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-orange-500 focus:ring-2 focus:ring-orange-500/20'

const DIA_MS = 24 * 60 * 60 * 1000

// quanto guardar por mês para chegar na meta até o prazo (null se não há prazo futuro ou já bateu a meta)
function porMes(goal: Goal): { meses: number; valor: number } | null {
  const falta = goal.valorAlvoCentavos - goal.valorAtualCentavos
  if (!goal.prazo || falta <= 0) return null
  const dias = (new Date(`${goal.prazo}T00:00:00`).getTime() - new Date(`${today()}T00:00:00`).getTime()) / DIA_MS
  if (dias <= 0) return null
  const meses = Math.max(1, Math.round(dias / 30.44))
  return { meses, valor: Math.ceil(falta / meses) }
}

function GoalModal({ initial, onClose, onSaved }: { initial: Goal | null; onClose: () => void; onSaved: () => void }) {
  const [nome, setNome] = useState(initial?.nome ?? '')
  const [alvo, setAlvo] = useState(initial ? fromCentavos(initial.valorAlvoCentavos) : '')
  const [atual, setAtual] = useState('')
  const [prazo, setPrazo] = useState(initial?.prazo ?? '')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    const valorAlvoCentavos = toCentavos(alvo)
    const valorAtualCentavos = atual.trim() === '' ? 0 : toCentavos(atual)
    if (!nome.trim()) return setError('Dê um nome para a meta')
    if (!(valorAlvoCentavos > 0)) return setError('Informe o valor que quer juntar')
    if (Number.isNaN(valorAtualCentavos) || valorAtualCentavos < 0) return setError('Valor já guardado inválido')

    setLoading(true)
    setError('')
    try {
      if (initial) {
        await api(`/goals/${initial.id}`, {
          method: 'PUT',
          body: { nome: nome.trim(), valorAlvoCentavos, prazo: prazo || null },
        })
      } else {
        await api('/goals', {
          method: 'POST',
          body: { nome: nome.trim(), valorAlvoCentavos, valorAtualCentavos, prazo: prazo || null },
        })
      }
      onSaved()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="w-full max-w-sm space-y-4 rounded-t-3xl bg-white p-6 shadow-xl sm:rounded-3xl">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold">{initial ? 'Editar meta' : 'Nova meta'}</h2>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700">Nome</span>
          <input autoFocus className={input} placeholder="Ex.: Viagem" value={nome} onChange={(e) => setNome(e.target.value)} />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700">Quanto quer juntar (R$)</span>
          <input className={input} inputMode="decimal" placeholder="3.000,00" value={alvo} onChange={(e) => setAlvo(e.target.value)} />
        </label>
        {!initial && (
          <label className="block">
            <span className="mb-1.5 block text-sm font-medium text-neutral-700">Já guardado (R$, opcional)</span>
            <input className={input} inputMode="decimal" placeholder="0,00" value={atual} onChange={(e) => setAtual(e.target.value)} />
          </label>
        )}
        <label className="block">
          <span className="mb-1.5 block text-sm font-medium text-neutral-700">Prazo (opcional)</span>
          <input className={input} type="date" min={today()} value={prazo} onChange={(e) => setPrazo(e.target.value)} />
        </label>

        <ErrorMessage message={error} />
        <button type="submit" disabled={loading} className="w-full rounded-xl bg-neutral-950 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60">
          {loading ? 'Salvando...' : 'Salvar'}
        </button>
      </form>
    </div>
  )
}

export default function GoalsSection() {
  const goals = useFetch<Goal[]>('/goals')
  const [modal, setModal] = useState<{ item: Goal | null } | null>(null)
  // guardar/retirar dinheiro de uma meta
  const [acao, setAcao] = useState<{ id: string; sinal: 1 | -1 } | null>(null)
  const [valorAcao, setValorAcao] = useState('')
  const [error, setError] = useState('')

  async function movimentar(e: FormEvent) {
    e.preventDefault()
    if (!acao) return
    const centavos = toCentavos(valorAcao)
    if (!(centavos > 0)) return setError('Informe um valor maior que zero')
    setError('')
    try {
      await api(`/goals/${acao.id}/deposit`, { method: 'POST', body: { valorCentavos: acao.sinal * centavos } })
      setAcao(null)
      setValorAcao('')
      goals.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    }
  }

  async function remover(goal: Goal) {
    if (!confirm(`Excluir a meta "${goal.nome}"?`)) return
    try {
      await api(`/goals/${goal.id}`, { method: 'DELETE' })
      goals.reload()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    }
  }

  const lista = goals.data ?? []

  return (
    <Card
      title="Metas de economia"
      subtitle="Junte dinheiro para o que importa, aos poucos"
      action={
        <button
          onClick={() => setModal({ item: null })}
          className="flex items-center gap-2 rounded-xl bg-neutral-950 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-800"
        >
          <Plus size={16} /> Nova meta
        </button>
      }
    >
      <div className="space-y-4">
        <ErrorMessage message={error || goals.error} />
        {lista.length === 0 && !goals.loading && <p className="text-sm text-neutral-500">Nenhuma meta criada ainda.</p>}

        <ul className="space-y-4">
          {lista.map((goal) => {
            const pct = Math.round((goal.valorAtualCentavos / goal.valorAlvoCentavos) * 100)
            const atingida = goal.valorAtualCentavos >= goal.valorAlvoCentavos
            const sugestao = porMes(goal)
            const emAcao = acao?.id === goal.id
            return (
              <li key={goal.id} className="rounded-2xl bg-neutral-100 p-4">
                <div className="flex items-start gap-2">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-semibold text-neutral-950">{goal.nome}</p>
                    <p className="text-xs text-neutral-500">
                      {brl(goal.valorAtualCentavos)} de {brl(goal.valorAlvoCentavos)}
                      {goal.prazo && ` · até ${formatDate(goal.prazo)}`}
                    </p>
                  </div>
                  <span className="text-lg font-semibold text-neutral-950">{pct}%</span>
                  <button onClick={() => setModal({ item: goal })} aria-label="Editar meta" className="rounded-full p-1.5 text-neutral-400 hover:bg-white hover:text-neutral-900">
                    <Pencil size={15} />
                  </button>
                  <button onClick={() => remover(goal)} aria-label="Excluir meta" className="rounded-full p-1.5 text-neutral-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 size={15} />
                  </button>
                </div>

                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-white">
                  <div className="h-2.5 rounded-full" style={{ width: `${Math.min(100, pct)}%`, background: atingida ? '#22C55E' : '#F97316' }} />
                </div>

                <p className="mt-2 text-xs text-neutral-500">
                  {atingida
                    ? 'Meta atingida!'
                    : sugestao
                      ? `Faltam ${brl(goal.valorAlvoCentavos - goal.valorAtualCentavos)}. Guardando ${brl(sugestao.valor)} por mês você chega lá em ${sugestao.meses} ${sugestao.meses === 1 ? 'mês' : 'meses'}.`
                      : goal.prazo && goal.prazo <= today()
                        ? `O prazo passou e ainda faltam ${brl(goal.valorAlvoCentavos - goal.valorAtualCentavos)}.`
                        : `Faltam ${brl(goal.valorAlvoCentavos - goal.valorAtualCentavos)}.`}
                </p>

                {emAcao ? (
                  <form onSubmit={movimentar} className="mt-3 flex gap-2">
                    <input
                      autoFocus
                      inputMode="decimal"
                      placeholder={acao.sinal === 1 ? 'Quanto guardar? Ex.: 200,00' : 'Quanto retirar? Ex.: 50,00'}
                      value={valorAcao}
                      onChange={(e) => setValorAcao(e.target.value)}
                      className={input}
                    />
                    <button type="submit" className="rounded-xl bg-neutral-950 px-4 text-sm font-medium text-white hover:bg-neutral-800">
                      OK
                    </button>
                    <button type="button" onClick={() => setAcao(null)} className="rounded-xl border border-neutral-300 px-3 text-sm text-neutral-600 hover:bg-white">
                      Cancelar
                    </button>
                  </form>
                ) : (
                  <div className="mt-3 flex gap-2">
                    <button
                      onClick={() => { setError(''); setValorAcao(''); setAcao({ id: goal.id, sinal: 1 }) }}
                      className="rounded-xl bg-orange-500 px-4 py-1.5 text-sm font-medium text-white hover:bg-orange-600"
                    >
                      Guardar
                    </button>
                    <button
                      onClick={() => { setError(''); setValorAcao(''); setAcao({ id: goal.id, sinal: -1 }) }}
                      disabled={goal.valorAtualCentavos === 0}
                      className="rounded-xl border border-neutral-300 px-4 py-1.5 text-sm text-neutral-700 hover:bg-white disabled:opacity-40"
                    >
                      Retirar
                    </button>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      </div>

      {modal && (
        <GoalModal
          initial={modal.item}
          onClose={() => setModal(null)}
          onSaved={() => {
            setModal(null)
            goals.reload()
          }}
        />
      )}
    </Card>
  )
}