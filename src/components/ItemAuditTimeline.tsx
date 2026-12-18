import { useMemo } from 'react'
import { AuditLog } from '@/types'
import { AuditActionIcon } from '@/components/AuditActionBadge'
import { format } from 'date-fns'
import { ptBR } from 'date-fns/locale'
import { History } from 'lucide-react'

/**
 * Linha do tempo de auditoria de um item específico: mostra todos os
 * registros daquele patrimônio (inclusive de quando estava em outra equipe
 * ou já inativado — nada é apagado).
 */
export function ItemAuditTimeline({ logs }: { logs: AuditLog[] }) {
  const sorted = useMemo(
    () => [...logs].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()),
    [logs],
  )

  if (!sorted.length) {
    return (
      <p className="text-sm text-muted-foreground flex items-center gap-2">
        <History className="h-4 w-4" aria-hidden="true" />
        Nenhuma ação registrada para este item ainda.
      </p>
    )
  }

  return (
    <ol role="list" className="space-y-4">
      {sorted.map((log, i) => (
        <li key={log.id} className="flex gap-4">
          <div className="flex flex-col items-center">
            <div className="flex h-8 w-8 items-center justify-center rounded-full border bg-background shadow-sm">
              <AuditActionIcon type={log.actionType} />
            </div>
            {i !== sorted.length - 1 && <div className="w-px h-full bg-border my-2" />}
          </div>
          <div className="pb-6 pt-1 flex-1 min-w-0">
            <p className="text-sm font-semibold">{log.description}</p>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1 text-xs text-muted-foreground">
              <span>
                {format(new Date(log.date), "dd 'de' MMM, yyyy 'às' HH:mm", { locale: ptBR })}
              </span>
              <span aria-hidden="true">•</span>
              <span className="font-medium text-foreground">
                {log.userName}
                {log.userRole ? ` (${log.userRole})` : ''}
              </span>
            </div>
          </div>
        </li>
      ))}
    </ol>
  )
}
