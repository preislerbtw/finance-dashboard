import { Repositories } from '../repositories/interfaces'

// planilhas do Excel em português usam ; como separador e vírgula nos decimais
const SEP = ';'

// células de texto que começam com = + - @ viram fórmula quando abertas no Excel.
// O apóstrofo na frente impede isso (a importação remove de volta).
function texto(value: string) {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[;"\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe
}

const valor = (centavos: number) => (centavos / 100).toFixed(2).replace('.', ',')

export class CsvService {
  constructor(private repos: Repositories) {}

  async exportTransactions(userId: string, month?: string) {
    const [transactions, categories] = await Promise.all([
      this.repos.transactions.findByUser(userId, { month }),
      this.repos.categories.findByUser(userId),
    ])
    const nomes = new Map(categories.map((c) => [c.id, c.nome]))

    const linhas = [['data', 'tipo', 'categoria', 'descricao', 'valor', 'pago'].join(SEP)]
    // do mais antigo para o mais novo, como num extrato
    for (const t of [...transactions].reverse()) {
      linhas.push(
        [
          t.data,
          t.tipo,
          texto(nomes.get(t.categoryId) ?? ''),
          texto(t.descricao),
          valor(t.valorCentavos),
          t.pago ? 'sim' : 'não',
        ].join(SEP),
      )
    }
    // bom no começo: faz o Excel abrir os acentos corretamente
    return '\uFEFF' + linhas.join('\r\n') + '\r\n'
  }
}