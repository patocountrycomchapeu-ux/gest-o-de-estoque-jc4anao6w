import { useMemo } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from '@/components/ui/chart'
import { InventoryItem, ToolStatus } from '@/types'

const chartConfig = {
  value: { label: 'Quantidade', color: 'hsl(var(--primary))' },
} satisfies ChartConfig

export const STATUS_LABELS: Record<ToolStatus, string> = {
  present: 'Presente',
  borrowed: 'Emprestado',
  missing: 'Extraviado',
  in_maintenance: 'Em manutenção',
  defect_stock: 'Estoque com defeito',
  returned_to_team: 'Devolvido à equipe',
}

export function StatusChart({ inventory }: { inventory: InventoryItem[] }) {
  const chartData = useMemo(() => {
    const counts = new Map<ToolStatus, number>()
    inventory.forEach((item) => {
      counts.set(item.status, (counts.get(item.status) ?? 0) + (item.quantity || 1))
    })
    return (Object.keys(STATUS_LABELS) as ToolStatus[])
      .map((status) => ({ name: STATUS_LABELS[status], value: counts.get(status) ?? 0 }))
      .filter((d) => d.value > 0)
  }, [inventory])

  if (chartData.length === 0)
    return (
      <div className="h-64 flex items-center justify-center text-muted-foreground">
        Sem dados de inventário
      </div>
    )

  return (
    <ChartContainer config={chartConfig} className="w-full h-[250px]">
      <BarChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          interval={0}
          tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
        />
        <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={35} />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent />} />
        <Bar dataKey="value" fill="var(--color-value)" radius={[4, 4, 0, 0]} maxBarSize={48} />
      </BarChart>
    </ChartContainer>
  )
}
