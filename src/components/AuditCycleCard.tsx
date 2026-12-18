import { useAppStore } from '@/store/AppStore'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { CalendarClock, AlertTriangle, ShieldCheck } from 'lucide-react'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'

/**
 * Card de contagem regressiva do ciclo de auditoria obrigatória
 * (15 em 15 dias, configurável), exibido no Dashboard.
 * - Encarregado: contagem do próprio ciclo (ou aviso de vencido).
 * - Demais papéis: status de todas as equipes (informativo).
 */
export function AuditCycleCard() {
  const { currentUser, teamAuditCycles, teams } = useAppStore()

  if (!currentUser || !teamAuditCycles?.length) return null

  const isEncarregado = currentUser.role === 'Encarregado'
  const dayLabel = (n: number) => (n === 1 ? '1 dia' : `${n} dias`)

  // Encarregado: foco na própria equipe.
  if (isEncarregado) {
    const myCycle = teamAuditCycles.find((c) => c.teamId === currentUser.teamId)
    const team = teams.find((t) => t.id === currentUser.teamId)
    if (!myCycle) return null

    return (
      <Card
        className={
          myCycle.status === 'overdue'
            ? 'border-red-300 dark:border-red-900 bg-red-50 dark:bg-red-950/30'
            : myCycle.daysRemaining !== null && myCycle.daysRemaining <= 3
              ? 'border-amber-300 dark:border-amber-900 bg-amber-50 dark:bg-amber-950/30'
              : 'border-emerald-300 dark:border-emerald-900 bg-emerald-50 dark:bg-emerald-950/30'
        }
      >
        <CardContent className="p-5 flex items-start gap-3">
          {myCycle.status === 'overdue' ? (
            <AlertTriangle className="h-5 w-5 text-red-600 mt-0.5" />
          ) : (
            <CalendarClock className="h-5 w-5 text-primary mt-0.5" />
          )}
          <div className="flex-1">
            <p className="font-medium text-sm">
              {myCycle.status === 'overdue'
                ? 'Auditoria obrigatória pendente'
                : 'Próxima auditoria obrigatória'}
            </p>
            <p className="text-sm text-muted-foreground mt-0.5">
              {myCycle.status === 'overdue'
                ? `O ciclo de ${myCycle.periodDays} dias da equipe ${team?.name || '—'} venceu. Finalize a auditoria para liberar o sistema.`
                : myCycle.daysRemaining === 0
                  ? 'A auditoria obrigatória da sua equipe vence hoje.'
                  : `Faltam ${dayLabel(myCycle.daysRemaining)} para a auditoria obrigatória da equipe ${team?.name || '—'} (ciclo de ${myCycle.periodDays} dias).`}
            </p>
          </div>
        </CardContent>
      </Card>
    )
  }

  // Demais papéis: painel informativo com o status de todas as equipes.
  return (
    <Card>
      <CardContent className="p-5">
        <div className="flex items-center gap-2 mb-3">
          <ShieldCheck className="h-4 w-4 text-primary" />
          <p className="font-medium text-sm">Ciclo de auditoria obrigatória das equipes</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {teamAuditCycles.map((c) => {
            const team = teams.find((t) => t.id === c.teamId)
            return (
              <Badge
                key={c.teamId}
                variant="outline"
                className={
                  c.status === 'overdue'
                    ? 'border-red-300 text-red-700 dark:text-red-400'
                    : 'border-emerald-300 text-emerald-700 dark:text-emerald-400'
                }
              >
                {team?.name || '—'}:{' '}
                {c.status === 'overdue'
                  ? 'vencida'
                  : c.daysRemaining === 0
                    ? 'vence hoje'
                    : `faltam ${dayLabel(c.daysRemaining ?? 0)}`}
              </Badge>
            )
          })}
        </div>
        {teamAuditCycles.some((c) => c.lastAuditAt) && (
          <p className="text-xs text-muted-foreground mt-3">
            Última auditoria:{' '}
            {format(
              new Date(
                teamAuditCycles
                  .filter((c) => c.lastAuditAt)
                  .sort((a, b) => (a.lastAuditAt! < b.lastAuditAt! ? 1 : -1))[0].lastAuditAt!,
              ),
              "dd/MM/yyyy 'às' HH:mm",
              { locale: ptBR },
            )}
          </p>
        )}
      </CardContent>
    </Card>
  )
}
