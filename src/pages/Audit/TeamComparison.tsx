import { useEffect, useMemo, useState, type ComponentType } from 'react'
import { useAppStore } from '@/store/AppStore'
import { CompletedAudit } from '@/types'
import { CompletedAuditDetailDialog } from '@/components/CompletedAuditDetailDialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/lib/utils'
import {
  buildTeamSummaries,
  buildConformityTimeline,
  complianceBadgeClass,
  COMPLIANCE_LEVEL_LABEL,
  complianceLevel,
  TeamAuditSummary,
} from '@/lib/auditComparison'
import { DivergenceBarChart, ConformityLineChart, TEAM_COLORS } from './ComparisonCharts'
import {
  AlertTriangle,
  BarChart3,
  CalendarDays,
  CheckCircle2,
  Eye,
  GitCompareArrows,
  PackageX,
  TrendingUp,
  User,
} from 'lucide-react'

const RATE_TONE: Record<string, string> = {
  boa: 'text-emerald-600',
  atencao: 'text-amber-600',
  critica: 'text-red-600',
}

/**
 * Comparação entre equipes a partir das auditorias concluídas: ranking por
 * taxa de conformidade, divergências acumuladas (faltando vs danificados) e
 * evolução temporal por equipe. Usa apenas completedAudits do AppStore
 * (localStorage estoque_pro_completed_audits + seeds) — sem novo formato.
 */
export default function TeamComparisonPage() {
  useEffect(() => {
    document.title = 'Comparar Equipes | Estoque.Pro'
  }, [])

  const { completedAudits, teams } = useAppStore() as any

  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [selectedTeams, setSelectedTeams] = useState<string[]>([])
  const [selected, setSelected] = useState<CompletedAudit | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const teamOptions = useMemo(() => {
    const byId = new Map<string, string>()
    ;(teams || []).forEach((t: any) => byId.set(t.id, t.name))
    ;(completedAudits || []).forEach((a: CompletedAudit) => {
      if (!byId.has(a.teamId)) byId.set(a.teamId, a.teamName)
    })
    return Array.from(byId.entries())
  }, [teams, completedAudits])

  const filtered = useMemo(() => {
    const fromTs = from ? new Date(`${from}T00:00:00`).getTime() : null
    const toTs = to ? new Date(`${to}T23:59:59.999`).getTime() : null
    return (completedAudits || [])
      .filter((a: CompletedAudit) => {
        const ts = new Date(a.date).getTime()
        if (fromTs !== null && ts < fromTs) return false
        if (toTs !== null && ts > toTs) return false
        if (selectedTeams.length > 0 && !selectedTeams.includes(a.teamId)) return false
        return true
      })
      .sort(
        (a: CompletedAudit, b: CompletedAudit) =>
          new Date(a.date).getTime() - new Date(b.date).getTime(),
      )
  }, [completedAudits, from, to, selectedTeams])

  // Ranking: da melhor para a pior taxa de conformidade.
  const summaries: TeamAuditSummary[] = useMemo(() => buildTeamSummaries(filtered), [filtered])
  const timeline = useMemo(() => buildConformityTimeline(summaries), [summaries])

  const toggleTeam = (id: string) =>
    setSelectedTeams((prev) => (prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]))

  const clearFilters = () => {
    setFrom('')
    setTo('')
    setSelectedTeams([])
  }
  const hasFilters = Boolean(from || to) || selectedTeams.length > 0

  const openDetail = (audit: CompletedAudit) => {
    setSelected(audit)
    setDetailOpen(true)
  }

  const hasAudits = (completedAudits || []).length > 0
  const mostDivergences = useMemo(
    () =>
      summaries.length
        ? summaries.reduce((worst, s) =>
            s.totalDiscrepancies > worst.totalDiscrepancies ? s : worst,
          )
        : null,
    [summaries],
  )

  if (!hasAudits) {
    return (
      <div className="space-y-6">
        <PageHeader />
        <Card>
          <CardContent className="py-12 text-center space-y-3">
            <GitCompareArrows
              className="h-12 w-12 mx-auto text-muted-foreground/50"
              aria-hidden="true"
            />
            <p className="font-medium">Nenhuma auditoria registrada ainda</p>
            <p className="text-sm text-muted-foreground max-w-md mx-auto">
              Quando as equipes concluírem auditorias obrigatórias, a comparação entre elas aparece
              aqui automaticamente.
            </p>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="space-y-6">
      <PageHeader />

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-primary" aria-hidden="true" /> Filtros
          </CardTitle>
          <CardDescription>
            Compare as auditorias concluídas das equipes por período e seleção de equipes.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="cmp-de">De</Label>
              <Input
                id="cmp-de"
                type="date"
                value={from}
                onChange={(e) => setFrom(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="cmp-ate">Até</Label>
              <Input id="cmp-ate" type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </div>
            {hasFilters && (
              <div className="flex items-end">
                <Button variant="ghost" size="sm" onClick={clearFilters}>
                  Limpar filtros
                </Button>
              </div>
            )}
          </div>
          <div className="space-y-2">
            <Label>Equipes</Label>
            <div className="flex flex-wrap gap-2">
              {teamOptions.map(([id, name]) => {
                const active = selectedTeams.includes(id)
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleTeam(id)}
                    className={cn(
                      'rounded-full border px-3 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring',
                      active
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background text-foreground hover:bg-muted',
                    )}
                  >
                    {name}
                  </button>
                )
              })}
            </div>
          </div>
        </CardContent>
      </Card>

      {summaries.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="font-medium">Nenhuma auditoria no período selecionado</p>
            <p className="text-sm text-muted-foreground">
              Ajuste o período ou as equipes escolhidas para ver a comparação.
            </p>
          </CardContent>
        </Card>
      ) : (
        <>
          {summaries.length > 1 && mostDivergences && mostDivergences.totalDiscrepancies > 0 && (
            <p className="text-sm text-muted-foreground" aria-live="polite">
              <span className="font-medium text-foreground">{mostDivergences.teamName}</span> foi a
              equipe com mais divergências no período ({mostDivergences.totalDiscrepancies} itens
              entre faltando e danificados);{' '}
              <span className="font-medium text-foreground">{summaries[0].teamName}</span> está mais
              em conformidade ({summaries[0].complianceRate}%).
            </p>
          )}

          {/* Ranking por taxa de conformidade: melhor no topo */}
          <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
            {summaries.map((s, index) => {
              const color = TEAM_COLORS[index % TEAM_COLORS.length]
              return (
                <Card key={s.teamId} className="flex flex-col">
                  <CardHeader className="pb-2">
                    <div className="flex items-start justify-between gap-2">
                      <CardTitle className="flex items-center gap-2 text-base">
                        <span
                          className="inline-block h-3 w-3 shrink-0 rounded-full"
                          style={{ backgroundColor: color }}
                          aria-hidden="true"
                        />
                        {s.teamName}
                      </CardTitle>
                      <Badge className={complianceBadgeClass(s.complianceRate)}>
                        {COMPLIANCE_LEVEL_LABEL[complianceLevel(s.complianceRate)]}
                      </Badge>
                    </div>
                    <CardDescription>
                      #{index + 1} no ranking • {s.totalAudits} auditoria(s) realizada(s)
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="flex-1 space-y-3">
                    <div className="grid grid-cols-2 gap-3">
                      <Metric
                        icon={CheckCircle2}
                        label="Conformidade"
                        value={`${s.complianceRate}%`}
                        detail={`${s.conformingAudits} de ${s.totalAudits} sem divergência`}
                        tone={RATE_TONE[complianceLevel(s.complianceRate)]}
                      />
                      <Metric
                        icon={AlertTriangle}
                        label="Divergências"
                        value={String(s.totalDiscrepancies)}
                        detail="acumuladas no período"
                        tone="text-foreground"
                      />
                      <Metric
                        icon={PackageX}
                        label="Faltando"
                        value={String(s.totalMissing)}
                        detail="itens não encontrados"
                        tone="text-red-600"
                      />
                      <Metric
                        icon={AlertTriangle}
                        label="Danificados"
                        value={String(s.totalDamaged)}
                        detail="itens avariados"
                        tone="text-amber-600"
                      />
                    </div>
                    <div className="space-y-1 rounded-lg border bg-muted/30 p-3 text-xs">
                      <p className="flex items-center gap-1.5">
                        <CalendarDays
                          className="h-3.5 w-3.5 text-muted-foreground"
                          aria-hidden="true"
                        />
                        Última auditoria:{' '}
                        <span className="font-medium text-foreground">
                          {s.lastAuditDate
                            ? new Date(s.lastAuditDate).toLocaleString('pt-BR')
                            : '-'}
                        </span>
                      </p>
                      <p className="flex items-center gap-1.5">
                        <User className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        Auditada por:{' '}
                        <span className="font-medium text-foreground">{s.lastAuditor || '-'}</span>
                      </p>
                    </div>
                    {s.history.length > 0 && (
                      <Button
                        variant="outline"
                        size="sm"
                        className="w-full"
                        onClick={() => openDetail(s.history[s.history.length - 1])}
                      >
                        <Eye className="mr-2 h-4 w-4" aria-hidden="true" />
                        Ver última auditoria
                      </Button>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          {/* Barras: divergências acumuladas por equipe */}
          <Card>
            <CardHeader>
              <CardTitle className="text-base">Divergências por equipe</CardTitle>
              <CardDescription>
                Itens faltando vs. danificados acumulados no período.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {summaries.every((s) => s.totalDiscrepancies === 0) ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  Nenhuma divergência registrada: todas as equipes estão em conformidade no período.
                </p>
              ) : (
                <DivergenceBarChart summaries={summaries} />
              )}
            </CardContent>
          </Card>

          {/* Evolução temporal da conformidade */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <TrendingUp className="h-4 w-4 text-primary" aria-hidden="true" /> Evolução da
                conformidade
              </CardTitle>
              <CardDescription>
                Percentual de itens conformes em cada auditoria, ao longo do tempo — para ver se a
                equipe está melhorando ou piorando.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {timeline.length < 2 ? (
                <p className="py-8 text-center text-sm text-muted-foreground">
                  A linha do tempo aparece quando houver auditorias registradas em momentos
                  diferentes.
                </p>
              ) : (
                <ConformityLineChart summaries={summaries} timeline={timeline} />
              )}
            </CardContent>
          </Card>
        </>
      )}

      <CompletedAuditDetailDialog audit={selected} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  )
}

function PageHeader() {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight">Comparar Equipes</h1>
      <p className="text-muted-foreground">
        Comparação das auditorias concluídas entre equipes: ranking de conformidade, divergências
        acumuladas e evolução ao longo do tempo.
      </p>
    </div>
  )
}

function Metric({
  icon: Icon,
  label,
  value,
  detail,
  tone,
}: {
  icon: ComponentType<{ className?: string }>
  label: string
  value: string
  detail: string
  tone: string
}) {
  return (
    <div className="rounded-lg border p-3">
      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {label}
      </p>
      <p className={cn('mt-0.5 text-xl font-bold tabular-nums', tone)}>{value}</p>
      <p className="text-[11px] text-muted-foreground">{detail}</p>
    </div>
  )
}
