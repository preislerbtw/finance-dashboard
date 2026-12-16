import { TransactionType } from './types'

export interface ParsedRow {
  data: string // YYYY-MM-DD
  descricao: string
  valorCentavos: number // sempre positivo
  tipo: TransactionType
  categoriaNome?: string
  pago: boolean
}

export interface ParseResult {
  rows: ParsedRow[]
  ignoradas: number // linhas que não deu para entender (data ou valor inválido)
  formato: 'ofx' | 'csv'
  // true quando o arquivo diz receita/despesa em uma coluna; false quando o tipo vem do sinal do valor
  temColunaTipo: boolean
}

// ---------- utilidades ----------

// extratos de banco costumam vir em Windows-1252; tenta UTF-8 e, se falhar, cai para ele
export function decodeText(buffer: ArrayBuffer): string {
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(buffer).replace(/^\uFEFF/, '')
  } catch {
    return new TextDecoder('windows-1252').decode(buffer)
  }
}

const semAcento = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')

// "PADARIA 123 - SP" e "padaria" viram a mesma chave
export const normalizeDesc = (s: string) =>
  semAcento(s).toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim()

// "1.234,56" | "45,90" | "-45.90" | "(45,90)" | "R$ 10" -> número com sinal (NaN se inválido)
export function parseAmount(raw: string): number {
  let s = raw.replace(/R\$|\s/g, '')
  let negativo = false
  if (/^\(.*\)$/.test(s)) {
    negativo = true
    s = s.slice(1, -1)
  }
  if (s.startsWith('-')) negativo = true
  if (s.endsWith('-')) negativo = true
  s = s.replace(/^[-+]/, '').replace(/-$/, '')
  if (!/^[\d.,]+$/.test(s)) return NaN

  if (s.includes('.') && s.includes(',')) {
    // o último separador é o decimal; o outro é de milhar
    const decimal = s.lastIndexOf(',') > s.lastIndexOf('.') ? ',' : '.'
    const milhar = decimal === ',' ? '.' : ','
    s = s.split(milhar).join('').replace(decimal, '.')
  } else if (s.includes(',')) {
    s = s.replace(',', '.')
  } else if (/^\d{1,3}(\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '') // "1.234" é mil duzentos e trinta e quatro
  }
  const n = Number(s)
  return Number.isFinite(n) ? (negativo ? -n : n) : NaN
}

const pad = (n: number | string) => String(n).padStart(2, '0')

// aceita DD/MM/AAAA, DD-MM-AAAA, DD/MM/AA, AAAA-MM-DD (com hora ou não) e AAAAMMDD
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let y: number, m: number, d: number
  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s)
  if (match) [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  else if ((match = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{4}|\d{2})/.exec(s))) {
    d = Number(match[1])
    m = Number(match[2])
    y = Number(match[3].length === 2 ? `20${match[3]}` : match[3])
  } else if ((match = /^(\d{4})(\d{2})(\d{2})/.exec(s))) {
    ;[y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  } else return null

  const dt = new Date(Date.UTC(y, m - 1, d))
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null
  return `${y}-${pad(m)}-${pad(d)}`
}

const decodeEntities = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")

// desfaz o apóstrofo que a exportação coloca antes de = + - @ (proteção contra fórmulas do Excel)
const unescapeFormula = (s: string) => s.replace(/^'(?=[=+\-@])/, '')

// ---------- OFX ----------

function parseOfx(text: string): ParseResult {
  const blocks = text.match(/<STMTTRN>[\s\S]*?(?=<\/STMTTRN>|<STMTTRN>|<\/BANKTRANLIST>|$)/gi) ?? []
  const tag = (block: string, name: string) =>
    new RegExp(`<${name}>([^<\\r\\n]*)`, 'i').exec(block)?.[1]?.trim() ?? ''

  const rows: ParsedRow[] = []
  let ignoradas = 0
  for (const block of blocks) {
    const data = parseDate(tag(block, 'DTPOSTED'))
    const valor = parseAmount(tag(block, 'TRNAMT'))
    const centavos = Math.round(Math.abs(valor) * 100)
    if (!data || !Number.isFinite(valor) || centavos === 0) {
      ignoradas++
      continue
    }
    const descricao = decodeEntities(tag(block, 'MEMO') || tag(block, 'NAME')).slice(0, 200)
    rows.push({ data, descricao, valorCentavos: centavos, tipo: valor < 0 ? 'despesa' : 'receita', pago: true })
  }
  return { rows, ignoradas, formato: 'ofx', temColunaTipo: false }
}

// ---------- CSV ----------

function tokenizeCsv(text: string, delimiter: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (quoted) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"'
        i++
      } else if (c === '"') quoted = false
      else cell += c
    } else if (c === '"') quoted = true
    else if (c === delimiter) {
      row.push(cell)
      cell = ''
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      cell = ''
      if (row.some((x) => x.trim() !== '')) rows.push(row)
      row = []
    } else cell += c
  }
  row.push(cell)
  if (row.some((x) => x.trim() !== '')) rows.push(row)
  return rows
}

function parseCsv(text: string): ParseResult {
  const firstLine = text.split(/\r?\n/, 1)[0] ?? ''
  const delimiter = [';', ',', '\t'].reduce((best, d) =>
    firstLine.split(d).length > firstLine.split(best).length ? d : best,
  )
  const table = tokenizeCsv(text, delimiter)
  if (table.length < 2) throw new Error('O arquivo está vazio ou só tem o cabeçalho.')

  const header = table[0].map((h) => semAcento(h).toLowerCase().trim())
  const find = (pred: (h: string) => boolean) => header.findIndex(pred)
  const col = {
    data: find((h) => h.includes('data') || h === 'date'),
    descricao: find((h) => /descri|hist|memo|estabelec|lancamento|title|name/.test(h)),
    valor: find((h) => /valor|amount|value|quantia/.test(h)),
    tipo: find((h) => h === 'tipo' || h === 'type'),
    categoria: find((h) => h === 'categoria' || h === 'category'),
    pago: find((h) => h === 'pago'),
  }
  if (col.data < 0 || col.valor < 0) {
    throw new Error('Não reconheci as colunas. O cabeçalho precisa ter pelo menos "data" e "valor".')
  }

  const rows: ParsedRow[] = []
  let ignoradas = 0
  for (const cells of table.slice(1)) {
    const get = (i: number) => (i >= 0 ? (cells[i] ?? '').trim() : '')
    const data = parseDate(get(col.data))
    const valor = parseAmount(get(col.valor))
    const centavos = Math.round(Math.abs(valor) * 100)
    if (!data || !Number.isFinite(valor) || centavos === 0) {
      ignoradas++
      continue
    }

    let tipo: TransactionType = valor < 0 ? 'despesa' : 'receita'
    if (col.tipo >= 0) {
      const t = semAcento(get(col.tipo)).toLowerCase()
      if (/^(receita|entrada|credito|income)/.test(t)) tipo = 'receita'
      else if (/^(despesa|saida|debito|expense)/.test(t)) tipo = 'despesa'
    }
    const pagoTexto = semAcento(get(col.pago)).toLowerCase()
    rows.push({
      data,
      descricao: unescapeFormula(get(col.descricao)).slice(0, 200),
      valorCentavos: centavos,
      tipo,
      categoriaNome: unescapeFormula(get(col.categoria)) || undefined,
      pago: !/^(nao|n|false|0|pendente)$/.test(pagoTexto),
    })
  }
  return { rows, ignoradas, formato: 'csv', temColunaTipo: col.tipo >= 0 }
}

export function parseStatement(text: string): ParseResult {
  if (/<OFX|<STMTTRN/i.test(text)) return parseOfx(text)
  return parseCsv(text.replace(/^\uFEFF/, ''))
}