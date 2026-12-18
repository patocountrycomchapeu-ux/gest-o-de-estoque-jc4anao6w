import { useAppStore } from '@/store/AppStore'
import { AlertTriangle, CalendarClock } from 'lucide-react'
import { Link } from 'react-router-dom'

/**
 * Banner de status do ciclo de auditoria obrigatória (15 em 15 dias).
 * - Encarregado com ciclo vencido: bloqueia (o bloqueio em si é o
 *   MandatoryAuditLock, montado no Layout — este banner reforça o aviso).
 * - Encarregado com ciclo correndo: contagem regressiva em dias.
 * - Outros papéis: aviso apenas informativo quando há equipe vencida.
 */
export function AuditCycleBanner() {
  const { currentUser, teamAuditCycles, teams } = useAppStore()

  if (!currentUser || !teamAuditCycles?.length) return null

  const isEncarregado = currentUser.role === 'Encarregado'
  const myCycle = isEncarregado
    ? teamAuditCycles.find((c) => c.teamId === currentUser.teamId)
    : null
  const overdueCycle = teamAuditCycles.find((c) => c.status === 'overdue')

  const dayLabel = (days: number) => (days === 1 ? '1 dia' : `${days} dias`)

  // Encarregado com o próprio ciclo vencido (o bloqueio aparece por cima).
  if (isEncarregado && myCycle?.status === 'overdue') {
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-red-50 dark:bg-red-950/40 border-b border-red-200 dark:border-red-900 text-sm text-red-800 dark:text-red-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          <strong>Auditoria obrigatória pendente</strong> — o ciclo de {myCycle.periodDays} dias da
          sua equipe venceu. Finalize a auditoria para liberar o sistema.
        </span>
      </div>
    )
  }

  // Encarregado com ciclo correndo: contagem regressiva.
  if (isEncarregado && myCycle) {
    const days = myCycle.daysRemaining ?? 0
    const urgent = days <= 3
    return (
      <div
        className={`flex items-center gap-2 px-4 py-2.5 border-b text-sm ${
          urgent
            ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900 text-amber-800 dark:text-amber-300'
            : 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-900 text-blue-800 dark:text-blue-300'
        }`}
      >
        <CalendarClock className="h-4 w-4 shrink-0" />
        <span>
          {days > 0
            ? `Próxima auditoria obrigatória da sua equipe em ${dayLabel(days)}.`
            : 'Auditoria obrigatória da sua equipe vence hoje.'}
        </span>
      </div>
    )
  }

  // Demais papéis: só aviso informativo de equipe vencida.
  if (overdueCycle) {
    const team = teams.find((t) => t.id === overdueCycle.teamId)
    return (
      <div className="flex items-center gap-2 px-4 py-2.5 bg-amber-50 dark:bg-amber-950/40 border-b border-amber-200 dark:border-amber-900 text-sm text-amber-800 dark:text-amber-300">
        <AlertTriangle className="h-4 w-4 shrink-0" />
        <span>
          <strong>Auditoria pendente:</strong> o ciclo da equipe{' '}
          <strong>{team?.name || '—'}</strong> venceu e aguarda o encarregado.
        </span>
        <Link
          to="/configuracoes"
          className="ml-auto underline underline-offset-2 hover:no-underline shrink-0"
        >
          Ver status no painel
        </Link>
      </div>
    )
  }

  return null
}
