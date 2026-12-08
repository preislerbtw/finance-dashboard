import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { useTheme } from '../context/ThemeContext'
import { brl } from '../lib/format'
import { CategoryTotal } from '../lib/types'

export default function CategoryDonut({ data }: { data: CategoryTotal[] }) {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const total = data.reduce((s, c) => s + c.total, 0)

  if (total === 0) {
    return <p className="text-sm text-neutral-500">Nenhuma despesa neste mês.</p>
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="relative h-52">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="total"
              nameKey="nome"
              innerRadius="66%"
              outerRadius="92%"
              paddingAngle={data.length > 1 ? 2 : 0}
              stroke="none"
            >
              {data.map((c) => (
                <Cell key={c.categoryId} fill={c.cor} />
              ))}
            </Pie>
            <Tooltip
              formatter={(v) => brl(Number(v))}
              contentStyle={{
                background: dark ? '#27272a' : '#ffffff',
                border: `1px solid ${dark ? '#3f3f46' : '#e5e5e5'}`,
                borderRadius: 12,
                color: dark ? '#fafafa' : '#111111',
              }}
              itemStyle={{ color: dark ? '#fafafa' : '#111111' }}
            />
          </PieChart>
        </ResponsiveContainer>

        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs text-neutral-500">Total</span>
          <span className="text-lg font-semibold text-neutral-950">{brl(total)}</span>
        </div>
      </div>

      <ul className="space-y-2.5">
        {data.map((c) => (
          <li key={c.categoryId} className="flex items-center justify-between gap-3 text-sm">
            <span className="flex min-w-0 items-center gap-2">
              <i className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: c.cor }} />
              <span className="truncate font-medium text-neutral-800">{c.nome}</span>
            </span>
            <span className="shrink-0 text-neutral-500">
              {brl(c.total)} · {Math.round((c.total / total) * 100)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}