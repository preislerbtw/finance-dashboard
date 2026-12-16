import BudgetsSection from '../components/BudgetsSection'
import GoalsSection from '../components/GoalsSection'

export default function Planejamento() {
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <header>
        <h1 className="text-3xl font-semibold text-neutral-950">Planejamento</h1>
        <p className="text-sm text-neutral-500">Defina limites por categoria e junte dinheiro para suas metas</p>
      </header>
      <BudgetsSection />
      <GoalsSection />
    </div>
  )
}