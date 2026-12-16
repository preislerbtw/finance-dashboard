import { FileUp, X } from 'lucide-react'
import { ChangeEvent, useMemo, useState } from 'react'
import { api } from '../lib/api'
import { brl, formatDate } from '../lib/format'
import { decodeText, normalizeDesc, ParsedRow, ParseResult, parseStatement } from '../lib/importers'
import { Category, Transaction, TransactionType } from '../lib/types'
import { useFetch } from '../lib/useFetch'
import { ErrorMessage } from './AuthLayout'

interface Row extends ParsedRow {
  categoryId: string
  include: boolean
  duplicada: boolean
}

const flip = (t: TransactionType): TransactionType => (t === 'receita' ? 'despesa' : 'receita')

export default function ImportModal({ categories, onClose, onImported }: {
  categories: Category[]
  onClose: () => void
  onImported: () => void
}) {
  // todos os lançamentos já existentes: servem para achar duplicados e aprender as categorias
  const existing = useFetch<Transaction[]>('/transactions')

  const [fileName, setFileName] = useState('')
  const [parsed, setParsed] = useState<ParseResult | null>(null)
  const [invertido, setInvertido] = useState(false)
  const [edits, setEdits] = useState<Record<number, { categoryId?: string; include?: boolean }>>({})
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const [done, setDone] = useState<number | null>(null)

  // descrição parecida -> categoria mais usada nela
  const memoria = useMemo(() => {
    const counts = new Map<string, Map<string, number>>()
    for (const t of existing.data ?? []) {
      const key = normalizeDesc(t.descricao)
      if (!key) continue
      const byCat = counts.get(key) ?? new Map<string, number>()
      byCat.set(t.categoryId, (byCat.get(t.categoryId) ?? 0) + 1)
      counts.set(key, byCat)
    }
    const best = new Map<string, string>()
    for (const [key, byCat] of counts) best.set(key, [...byCat].sort((a, b) => b[1] - a[1])[0][0])
    return best
  }, [existing.data])

  const jaExistem = useMemo(
    () => new Set((existing.data ?? []).map((t) => `${t.data}|${t.valorCentavos}|${t.tipo}`)),
    [existing.data],
  )

  const base: Row[] = useMemo(() => {
    if (!parsed) return []
    return parsed.rows.map((r) => {
      const tipo = invertido ? flip(r.tipo) : r.tipo
      const options = categories.filter((c) => c.tipo === tipo)
      const porNome = r.categoriaNome
        ? options.find((c) => c.nome.toLowerCase() === r.categoriaNome!.toLowerCase())
        : undefined
      const lembrada = options.find((c) => c.id === memoria.get(normalizeDesc(r.descricao)))
      const outros = options.find((c) => c.nome === 'Outros')
      const categoryId = (porNome ?? lembrada ?? outros ?? options[0])?.id ?? ''
      const duplicada = jaExistem.has(`${r.data}|${r.valorCentavos}|${tipo}`)
      return { ...r, tipo, categoryId, duplicada, include: categoryId !== '' && !duplicada }
    })
  }, [parsed, invertido, categories, memoria, jaExistem])

  const rows = base.map((r, i) => ({ ...r, ...edits[i] }))
  const selecionadas = rows.filter((r) => r.include)
  const totalDespesas = selecionadas.filter((r) => r.tipo === 'despesa').reduce((s, r) => s + r.valorCentavos, 0)
  const totalReceitas = selecionadas.filter((r) => r.tipo === 'receita').reduce((s, r) => s + r.valorCentavos, 0)

  async function escolherArquivo(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    setError('')
    setEdits({})
    try {
      const result = parseStatement(decodeText(await file.arrayBuffer()))
      if (result.rows.length === 0) throw new Error('Não encontrei nenhum lançamento nesse arquivo.')
      setParsed(result)
      setFileName(file.name)
      setInvertido(false)
    } catch (err) {
      setParsed(null)
      setError(err instanceof Error ? err.message : 'Não consegui ler o arquivo')
    }
  }

  function setEdit(i: number, patch: { categoryId?: string; include?: boolean }) {
    setEdits((prev) => ({ ...prev, [i]: { ...prev[i], ...patch } }))
  }

  function toggleTodas(marcar: boolean) {
    setEdits(Object.fromEntries(rows.map((r, i) => [i, { ...edits[i], include: marcar && r.categoryId !== '' }])))
  }

  async function importar() {
    setLoading(true)
    setError('')
    try {
      const items = selecionadas.map((r) => ({
        categoryId: r.categoryId, tipo: r.tipo, valorCentavos: r.valorCentavos,
        data: r.data, descricao: r.descricao, pago: r.pago,
      }))
      // a API aceita até 500 por vez
      for (let i = 0; i < items.length; i += 500) {
        await api('/transactions/import', { method: 'POST', body: { items: items.slice(i, i + 500) } })
      }
      setDone(items.length)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erro inesperado')
    } finally {
      setLoading(false)
    }
  }

  const input = 'rounded-lg border border-neutral-300 bg-white px-2 py-1.5 text-xs outline-none focus:border-orange-500'

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 sm:items-center sm:p-4" onClick={onClose}>
      <div
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-3xl flex-col rounded-t-3xl bg-white shadow-xl sm:rounded-3xl"
      >
        <div className="flex items-center justify-between p-6 pb-3">
          <div>
            <h2 className="text-lg font-semibold">Importar lançamentos</h2>
            <p className="text-sm text-neutral-500">Extrato do banco (OFX) ou planilha (CSV)</p>
          </div>
          <button type="button" onClick={onClose} aria-label="Fechar" className="rounded-full p-1.5 text-neutral-500 hover:bg-neutral-100">
            <X size={18} />
          </button>
        </div>

        {done !== null ? (
          <div className="space-y-4 p-6 pt-3 text-center">
            <p className="text-sm text-neutral-700">
              {done} {done === 1 ? 'lançamento importado' : 'lançamentos importados'} com sucesso.
            </p>
            <button
              onClick={onImported}
              className="rounded-xl bg-neutral-950 px-6 py-2.5 text-sm font-medium text-white hover:bg-neutral-800"
            >
              Concluir
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-3 px-6 pb-3">
              <label className="flex cursor-pointer items-center gap-3 rounded-2xl border border-dashed border-neutral-300 px-4 py-3 text-sm text-neutral-600 hover:bg-neutral-100">
                <FileUp size={20} />
                <span className="min-w-0 flex-1 truncate">{fileName || 'Escolher arquivo .ofx ou .csv'}</span>
                <input type="file" accept=".ofx,.csv,.txt" className="hidden" onChange={escolherArquivo} />
              </label>

              {parsed && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500">
                  <span>
                    {parsed.rows.length} lidos
                    {parsed.ignoradas > 0 && ` · ${parsed.ignoradas} linhas ignoradas (data ou valor inválido)`}
                    {rows.some((r) => r.duplicada) && ' · os que parecem já existir vêm desmarcados'}
                  </span>
                  {!parsed.temColunaTipo && (
                    <label className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={invertido}
                        onChange={(e) => {
                          setInvertido(e.target.checked)
                          setEdits({})
                        }}
                        className="h-4 w-4 accent-orange-500"
                      />
                      Valores positivos são despesas (fatura de cartão)
                    </label>
                  )}
                </div>
              )}
              <ErrorMessage message={error} />
            </div>

            {parsed && (
              <>
                <div className="flex items-center gap-3 border-y border-neutral-200 px-6 py-2 text-xs text-neutral-500">
                  <input
                    type="checkbox"
                    aria-label="Marcar todas"
                    checked={selecionadas.length === rows.length}
                    onChange={(e) => toggleTodas(e.target.checked)}
                    className="h-4 w-4 accent-orange-500"
                  />
                  <span>Marcar todas</span>
                </div>
                <ul className="min-h-0 flex-1 divide-y divide-neutral-100 overflow-y-auto px-6">
                  {rows.map((r, i) => (
                    <li key={i} className="flex items-center gap-3 py-2.5">
                      <input
                        type="checkbox"
                        checked={r.include}
                        disabled={r.categoryId === ''}
                        onChange={(e) => setEdit(i, { include: e.target.checked })}
                        aria-label="Importar este lançamento"
                        className="h-4 w-4 shrink-0 accent-orange-500"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-medium text-neutral-900">{r.descricao || 'Sem descrição'}</p>
                        <p className="text-xs text-neutral-500">
                          {formatDate(r.data)}
                          {r.duplicada && <span className="ml-2 rounded-full bg-orange-100 px-2 py-0.5 text-orange-700">já existe?</span>}
                        </p>
                      </div>
                      <select
                        value={r.categoryId}
                        onChange={(e) => setEdit(i, { categoryId: e.target.value })}
                        className={`${input} w-32 sm:w-40`}
                        aria-label="Categoria"
                      >
                        {categories.filter((c) => c.tipo === r.tipo).map((c) => (
                          <option key={c.id} value={c.id}>{c.nome}</option>
                        ))}
                      </select>
                      <span className={`w-24 shrink-0 text-right text-sm font-semibold ${r.tipo === 'receita' ? 'text-orange-600' : 'text-neutral-950'}`}>
                        {r.tipo === 'receita' ? '+' : '-'} {brl(r.valorCentavos)}
                      </span>
                    </li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center justify-between gap-3 p-6 pt-4">
                  <p className="text-xs text-neutral-500">
                    {selecionadas.length} de {rows.length} selecionados · despesas {brl(totalDespesas)} · receitas {brl(totalReceitas)}
                  </p>
                  <button
                    onClick={importar}
                    disabled={loading || selecionadas.length === 0}
                    className="rounded-xl bg-neutral-950 px-5 py-2.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-50"
                  >
                    {loading ? 'Importando...' : `Importar ${selecionadas.length}`}
                  </button>
                </div>
              </>
            )}
          </>
        )}
      </div>
    </div>
  )
}