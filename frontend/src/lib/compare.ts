export interface Delta {
  diff: number
  percent: number | null
  direction: 'up' | 'down' | 'same'
}

export function compare(current: number, previous: number): Delta {
  const diff = current - previous
  return {
    diff,
    percent: previous === 0 ? null : (diff / previous) * 100,
    direction: diff > 0 ? 'up' : diff < 0 ? 'down' : 'same',
  }
}

export function formatDelta(d: Delta): string {
  if (d.direction === 'same') return 'Sem variação'
  if (d.percent === null) return 'Novo neste mês'
  const p = Math.round(d.percent)
  if (p === 0) return 'Praticamente igual'
  return `${p > 0 ? '+' : ''}${p}% vs mês anterior`
}