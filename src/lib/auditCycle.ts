import { Role, Team } from '@/types'

export interface TeamAuditCycle {
  teamId: string
  /** Última auditoria concluída (ISO) — null quando nunca houve (ciclo vencido). */
  lastAuditAt: string | null
  /** Dias que faltam para a próxima auditoria obrigatória (0 quando vencido). */
  daysRemaining: number | null
  status: 'ok' | 'overdue'
  periodDays: number
}

export interface AuditCyclePersisted {
  periodDays: number
  /** última auditoria concluída por equipe (ISO) */
  lastAuditByTeam: Record<string, string>
}

const STORAGE_KEY = 'estoque_pro_audit_cycles'
export const DEFAULT_AUDIT_PERIOD_DAYS = 15

export const loadAuditCycleState = (): AuditCyclePersisted => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AuditCyclePersisted>
      const period = Number(parsed.periodDays)
      return {
        periodDays:
          Number.isFinite(period) && period >= 1 && period <= 365
            ? period
            : DEFAULT_AUDIT_PERIOD_DAYS,
        lastAuditByTeam: parsed.lastAuditByTeam || {},
      }
    }
  } catch {
    /* estado corrompido: volta ao padrão */
  }
  return { periodDays: DEFAULT_AUDIT_PERIOD_DAYS, lastAuditByTeam: {} }
}

export const persistAuditCycleState = (s: AuditCyclePersisted) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    /* quota cheia: mantém só em memória */
  }
}

const MS_PER_DAY = 24 * 60 * 60 * 1000

/**
 * Calcula o ciclo de cada equipe a partir do mapa persistido
 * (lastAuditByTeam). Equipe sem registro de auditoria anterior é considerada
 * com ciclo VENCIDO — força a primeira auditoria.
 */
export const buildTeamAuditCycles = (
  teams: Team[],
  lastAuditByTeam: Record<string, string>,
  periodDays: number,
): TeamAuditCycle[] => {
  const now = Date.now()
  return teams.map((team) => {
    const raw = lastAuditByTeam[team.id]
    const lastAuditAt = raw ? new Date(raw) : null
    const valid = lastAuditAt && !Number.isNaN(lastAuditAt.getTime()) ? lastAuditAt.getTime() : null
    if (valid === null) {
      return {
        teamId: team.id,
        lastAuditAt: null,
        daysRemaining: 0,
        status: 'overdue',
        periodDays,
      } as TeamAuditCycle
    }
    const elapsedDays = (now - valid) / MS_PER_DAY
    const daysRemaining = Math.max(0, Math.ceil(periodDays - elapsedDays))
    return {
      teamId: team.id,
      lastAuditAt: valid ? new Date(valid).toISOString() : null,
      daysRemaining,
      status: daysRemaining <= 0 ? ('overdue' as const) : ('ok' as const),
      periodDays,
    }
  })
}

/** O bloqueio obrigatório vale apenas para o líder com papel "Encarregado". */
export const isMandatoryAuditResponsible = (role: Role) => role === 'Encarregado'
