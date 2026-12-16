import { ApiError, tokenStorage } from './api'

// baixa um arquivo da API (precisa do token, então não dá para ser um link simples)
export async function downloadFile(path: string, filename: string) {
  const token = tokenStorage.get()
  let res: Response
  try {
    res = await fetch(`/api${path}`, { headers: token ? { Authorization: `Bearer ${token}` } : {} })
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor')
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}))
    throw new ApiError(res.status, data.error ?? 'Não foi possível baixar o arquivo')
  }
  const url = URL.createObjectURL(await res.blob())
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}