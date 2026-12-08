import { ArrowDownRight, ArrowUpRight, Minus } from 'lucide-react'
import { compare, formatDelta } from '../lib/compare'

interface Props {
  current: number
  previous: number
  /** 'down' para despesas (gastar menos é bom), 'up' para receitas */
  goodWhen?: 'up' | 'down'
  /** true quando está sobre o card laranja */
  onAccent?: boolean
}

export default function DeltaBadge({ current, previous, goodWhen = 'up', onAccent = false }: Props) {
  if (current === 0 && previous === 0) return null

  const d = compare(current, previous)
  const good = d.direction === goodWhen
  const tone = onAccent
    ? 'text-white/90'
    : d.direction === 'same'
      ? 'text-neutral-500'
      : good
        ? 'text-emerald-600 dark:text-emerald-400'
        : 'text-red-600'
  const Icon = d.direction === 'up' ? ArrowUpRight : d.direction === 'down' ? ArrowDownRight : Minus

  return (
    <span className={`mt-1 inline-flex items-center gap-1 text-xs font-medium ${tone}`}>
      <Icon size={14} />
      {formatDelta(d)}
    </span>
  )
}