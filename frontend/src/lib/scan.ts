import { ApiError, tokenStorage } from './api'

export interface ReceiptItem {
  descricao: string
  quantidade: number
  valorCentavos: number
}

export interface ReceiptScan {
  estabelecimento: string | null
  data: string | null // YYYY-MM-DD
  totalCentavos: number | null
  categoria: string | null
  itens: ReceiptItem[]
}

// diminui a foto antes de enviar: foto de celular pesa vários MB e a leitura fica igual
async function comprimir(file: File, maxLado = 1600): Promise<Blob> {
  const bitmap = await createImageBitmap(file)
  const escala = Math.min(1, maxLado / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * escala)
  canvas.height = Math.round(bitmap.height * escala)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  bitmap.close()
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Não consegui processar a foto'))), 'image/jpeg', 0.85),
  )
}

export async function lerRecibo(file: File, categorias: string[]): Promise<ReceiptScan> {
  const form = new FormData()
  form.append('foto', await comprimir(file), 'recibo.jpg')
  form.append('categorias', JSON.stringify(categorias))

  const token = tokenStorage.get()
  let res: Response
  try {
    res = await fetch('/scan/receipt', {
      method: 'POST',
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: form,
    })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao leitor de recibos')
  }
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(res.status, typeof data.detail === 'string' ? data.detail : 'Não consegui ler o recibo')
  return data as ReceiptScan
}