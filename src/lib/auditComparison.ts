import { CompletedAudit } from '@/types'

/** Níveis de conformidade exibidos no ranking (limiar em %). */
export type ComplianceLevel = 'critica' | 'atencao' | 'boa'

export const COMPLIANCE_THRESHOLDS = { critica: 70, atencao: 90 } as const

export const complianceLevel = (rate: number): ComplianceLevel => {
  if (rate < COMPLIANCE_THRESHOLDS.critica) return 'critica'
  if (rate < COMPLIANCE_THRESHOLDS.atencao) return 'atencao'
  return 'boa'
}

export const COMPLIANCE_LEVEL_LABEL: Record<ComplianceLevel, string> = {
  critica: 'Crítica',
  atencao: 'Atenção',
  boa: 'Boa',
}

/** Classe de cor do badge conforme o nível de conformidade. */
export const complianceBadgeClass = (rate: number) => {
  const level = complianceLevel(rate)
  if (level === 'critica')
    return 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-transparent'
  if (level === 'atencao')
    return 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400 border-transparent'
  return 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-transparent'
}

/** Indicadores agregados de uma equipe a partir de suas auditorias concluídas. */
export interface TeamAuditSummary {
  teamId: string
  teamName: string
  totalAudits: number
  conformingAudits: number
  /** Auditorias sem divergência / total, em %. */
  complianceRate: number
  totalMissing: number
  totalDamaged: number
  totalDiscrepancies: number
  lastAuditDate: string | null
  lastAuditor: string | null
  /** Histórico ordenado do mais antigo ao mais recente. */
  history: CompletedAudit[]
}

/** % de itens conformes (presentes) em uma auditoria. */
export const auditConformityPercent = (audit: CompletedAudit): number => {
  const total = audit.totalChecked || (audit.items || []).length
  if (!total) return 100
  return Math.max(0, Math.round((1 - (audit.discrepancies || 0) / total) * 100))
}

const summarize = (
  teamId: string,
  teamName: string,
  audits: CompletedAudit[],
): TeamAuditSummary => {
  const history = [...audits].sort(
    (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime(),
  )
  const totalAudits = history.length
  const conformingAudits = history.filter((a) => (a.discrepancies || 0) === 0).length
  const missing = history.reduce(
    (sum, a) => sum + (a.items || []).filter((st) => st.status === 'missing').length,
    0,
  )
  const damaged = history.reduce(
    (sum, a) => sum + (a.items || []).filter((st) => st.status === 'damaged').length,
    0,
  )
  const last = history[history.length - 1] || null
  return {
    teamId,
    teamName,
    totalAudits,
    conformingAudits,
    complianceRate: totalAudits ? Math.round((conformingAudits / totalAudits) * 100) : 0,
    totalMissing: missing,
    totalDamaged: damaged,
    totalDiscrepancies: missing + damaged,
    lastAuditDate: last ? last.date : null,
    lastAuditor: last ? last.leaderName : null,
    history,
  }
}

/**
 * Agrega as auditorias concluídas por equipe, ordenadas da melhor para a pior
 * taxa de conformidade. Só entram equipes com ao menos uma auditoria na lista.
 */
export const buildTeamSummaries = (audits: CompletedAudit[]): TeamAuditSummary[] => {
  const byTeam = new Map<string, { name: string; audits: CompletedAudit[] }>()
  audits.forEach((a) => {
    const entry = byTeam.get(a.teamId) || { name: a.teamName, audits: [] }
    entry.audits.push(a)
    byTeam.set(a.teamId, entry)
  })
  const summaries = Array.from(byTeam.entries()).map(([teamId, { name, audits: list }]) =>
    summarize(teamId, name, list),
  )
  return summaries.sort(
    (a, b) =>
      b.complianceRate - a.complianceRate ||
      b.totalAudits - a.totalAudits ||
      a.teamName.localeCompare(b.teamName),
  )
}

/** Ponto da linha do tempo: um eixo-x comum para todas as equipes. */
export interface ConformityTimelinePoint {
  ts: number
  dateLabel: string
  /** teamId -> % de conformidade naquela auditoria (nulo quando a equipe não auditou). */
  values: Record<string, number | null>
}

/**
 * Série temporal da taxa de conformidade por auditoria, ordenada por data.
 * Pontos que uma equipe não auditou ficam com valor nulo (linha interrompida).
 */
export const buildConformityTimeline = (
  summaries: TeamAuditSummary[],
): ConformityTimelinePoint[] => {
  const points = new Map<
    string,
    { ts: number; dateLabel: string; values: Record<string, number | null> }
  >()
  summaries.forEach((s) => {
    s.history.forEach((a) => {
      const d = new Date(a.date)
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}T${String(d.getHours()).padStart(2, '0')}:${String(
        d.getMinutes(),
      ).padStart(2, '0')}`
      const point = points.get(key) || {
        ts: d.getTime(),
        dateLabel: d.toLocaleString('pt-BR', {
          day: '2-digit',
          month: '2-digit',
          hour: '2-digit',
          minute: '2-digit',
        }),
        values: {},
      }
      point.values[s.teamId] = auditConformityPercent(a)
      points.set(key, point)
    })
  })
  return Array.from(points.values()).sort((a, b) => a.ts - b.ts)
}
