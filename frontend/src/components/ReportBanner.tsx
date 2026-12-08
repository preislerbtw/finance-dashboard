import { FileText, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { monthLabel } from '../lib/format'

const key = (month: string) => `finance:report-seen:${month}`

function wasSeen(month: string) {
  try {
    return localStorage.getItem(key(month)) === '1'
  } catch {
    return false
  }
}

export function markReportSeen(month: string) {
  try {
    localStorage.setItem(key(month), '1')
  } catch {
    /* sem localStorage: o aviso só reaparece */
  }
}

// Aviso no início do mês: "seu relatório de <mês anterior> está pronto"
export default function ReportBanner({ month }: { month: string }) {
  const [hidden, setHidden] = useState(() => wasSeen(month))
  if (hidden) return null

  const dismiss = () => {
    markReportSeen(month)
    setHidden(true)
  }

  return (
    <div className="flex items-center justify-between gap-3 rounded-3xl bg-orange-50 p-4 text-orange-700">
      <Link to={`/relatorios?month=${month}`} onClick={dismiss} className="flex min-w-0 items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-orange-100">
          <FileText size={18} />
        </span>
        <span className="text-sm">
          <strong className="font-semibold">Seu relatório de {monthLabel(month)} está pronto.</strong>{' '}
          <span className="underline">Ver agora</span>
        </span>
      </Link>
      <button onClick={dismiss} aria-label="Dispensar" className="rounded-full p-2 transition hover:bg-orange-100">
        <X size={16} />
      </button>
    </div>
  )
}