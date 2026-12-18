import { useMemo } from 'react'
import { BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Legend } from 'recharts'
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  ChartConfig,
} from '@/components/ui/chart'
import {
  TeamAuditSummary,
  ConformityTimelinePoint,
  auditConformityPercent,
} from '@/lib/auditComparison'

/** Cores fixas por equipe (índice cíclico) para as séries dos gráficos. */
export const TEAM_COLORS = [
  '#0ea5e9',
  '#8b5cf6',
  '#f59e0b',
  '#10b981',
  '#ef4444',
  '#6366f1',
  '#ec4899',
  '#14b8a6',
]

const divergenceConfig: ChartConfig = {
  faltando: { label: 'Itens faltando', color: 'hsl(var(--destructive))' },
  danificados: { label: 'Itens danificados', color: 'hsl(var(--warning))' },
}

/** Barras: itens faltando vs. danificados acumulados por equipe. */
export function DivergenceBarChart({ summaries }: { summaries: TeamAuditSummary[] }) {
  const data = useMemo(
    () =>
      summaries.map((s) => ({
        name: s.teamName,
        faltando: s.totalMissing,
        danificados: s.totalDamaged,
      })),
    [summaries],
  )

  return (
    <ChartContainer config={divergenceConfig} className="w-full h-[300px]">
      <BarChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
        <XAxis
          dataKey="name"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
        />
        <YAxis
          allowDecimals={false}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
        />
        <ChartTooltip cursor={{ fill: 'var(--muted)' }} content={<ChartTooltipContent />} />
        <Bar
          dataKey="faltando"
          fill="var(--color-faltando)"
          radius={[4, 4, 0, 0]}
          maxBarSize={40}
        />
        <Bar
          dataKey="danificados"
          fill="var(--color-danificados)"
          radius={[4, 4, 0, 0]}
          maxBarSize={40}
        />
      </BarChart>
    </ChartContainer>
  )
}

/** Linhas: taxa de conformidade por auditoria ao longo do tempo, uma por equipe. */
export function ConformityLineChart({
  summaries,
  timeline,
}: {
  summaries: TeamAuditSummary[]
  timeline: ConformityTimelinePoint[]
}) {
  const data = useMemo(
    () =>
      timeline.map((p) => {
        const row: Record<string, string | number | null> = { dateLabel: p.dateLabel }
        summaries.forEach((s) => {
          row[s.teamId] = p.values[s.teamId] ?? null
        })
        return row
      }),
    [timeline, summaries],
  )

  const config: ChartConfig = useMemo(
    () =>
      Object.fromEntries(
        summaries.map((s, i) => [
          s.teamId,
          { label: s.teamName, color: TEAM_COLORS[i % TEAM_COLORS.length] },
        ]),
      ),
    [summaries],
  )

  return (
    <ChartContainer config={config} className="w-full h-[300px]">
      <LineChart data={data} margin={{ top: 5, right: 20, left: 0, bottom: 5 }}>
        <CartesianGrid strokeDasharray="3 3" vertical={false} opacity={0.3} />
        <XAxis
          dataKey="dateLabel"
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }}
        />
        <YAxis
          domain={[0, 100]}
          tickFormatter={(v: number) => `${v}%`}
          tickLine={false}
          axisLine={false}
          tick={{ fontSize: 12, fill: 'var(--muted-foreground)' }}
        />
        <ChartTooltip cursor={{ stroke: 'var(--muted)' }} content={<ChartTooltipContent />} />
        <Legend iconType="circle" wrapperStyle={{ fontSize: 12 }} />
        {summaries.map((s, i) => (
          <Line
            key={s.teamId}
            type="monotone"
            dataKey={s.teamId}
            name={s.teamName}
            stroke={TEAM_COLORS[i % TEAM_COLORS.length]}
            strokeWidth={2}
            dot={{ r: 3 }}
            connectNulls
          />
        ))}
      </LineChart>
    </ChartContainer>
  )
}

/** Exportado para o tooltip do gráfico de evolução (percentual por auditoria). */
export { auditConformityPercent }
