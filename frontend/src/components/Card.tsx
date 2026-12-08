import { ReactNode } from 'react'

export function Card({ title, subtitle, children, className = '', action }: {
  title: string
  subtitle?: string
  children: ReactNode
  className?: string
  action?: ReactNode
}) {
    
  return (
    <section className={`rounded-3xl bg-white p-5 shadow-sm ${className}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-neutral-950">{title}</h2>
          {subtitle && <p className="text-sm text-neutral-500">{subtitle}</p>}
        </div>
        {action}
      </div>
      <div className="mt-4">{children}</div>
    </section>
  )
}

export function StatCard({ label, value, icon, highlight = false, footer }: { label: string; value: string; icon: ReactNode; highlight?: boolean; footer?: ReactNode }) {
  return (
    <div className={`rounded-3xl p-5 ${highlight ? 'bg-linear-to-br from-orange-400 to-orange-600 text-white' : 'bg-white shadow-sm'}`}>
      <div className="flex items-center justify-between">
        <span className={`text-sm ${highlight ? 'text-orange-50' : 'text-neutral-500'}`}>{label}</span>
        <span className={`flex h-9 w-9 items-center justify-center rounded-full ${highlight ? 'bg-white/20' : 'bg-neutral-100 text-neutral-700'}`}>
          {icon}
        </span>
      </div>
      <p className="mt-3 text-3xl font-semibold tracking-tight">{value}</p>
      {footer}
    </div>
  )
}