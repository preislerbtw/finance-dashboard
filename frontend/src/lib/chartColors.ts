import { useTheme } from '../context/ThemeContext'

// recharts não lê o CSS, então as cores dos gráficos ficam definidas aqui
export function useChartColors() {
  const { theme } = useTheme()
  const dark = theme === 'dark'
  const ink = dark ? '#fafafa' : '#111111'
  return {
    dark,
    ink,
    grid: dark ? '#2a2a2e' : '#EEEEEE',
    axis: dark ? '#a1a1aa' : '#737373',
    cursor: dark ? '#27272a' : '#F5F5F4',
    tooltipStyle: {
      background: dark ? '#27272a' : '#ffffff',
      border: `1px solid ${dark ? '#3f3f46' : '#e5e5e5'}`,
      borderRadius: 12,
      color: ink,
    },
  }
}