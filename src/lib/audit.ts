import { AuditActionType, AuditLog, AppState, User } from '@/types'

export const AUDIT_ACTION_LABELS: Record<AuditActionType, string> = {
  criacao: 'Criação',
  edicao: 'Edição',
  exclusao: 'Exclusão/Desativação',
  transferencia: 'Transferência',
  movimentacao: 'Movimentação',
  reparo: 'Reparo',
  auditoria: 'Auditoria',
  login: 'Login',
  retencao: 'Retenção',
}

/**
 * Registra uma entrada na trilha de auditoria. Chamado pelos fluxos da
 * AppStore. Nunca apaga registros: apenas adiciona (soft delete — os logs
 * de itens/equipes inativadas continuam visíveis).
 */
export function buildAuditLog(
  params: Omit<AuditLog, 'id' | 'date' | 'userName' | 'userRole'> & {
    user: User | null
  },
): AuditLog {
  const { user, ...rest } = params
  return {
    id: crypto.randomUUID(),
    date: new Date().toISOString(),
    userName: user?.name || 'Sistema',
    userRole: user?.role || 'Sistema',
    ...rest,
  }
}

/**
 * Converte os eventos de histórico de item (ToolHistoryEvent) em registros
 * de auditoria, para que a linha do tempo do item e o módulo de auditoria
 * mostrem também o histórico legado gerado pelos fluxos existentes.
 */
export function historyToAuditLogs(state: Pick<AppState, 'history' | 'users'>): AuditLog[] {
  return state.history.map((h) => {
    const actionType: AuditActionType =
      h.type === 'transfer'
        ? 'transferencia'
        : h.type === 'audit'
          ? 'auditoria'
          : h.type === 'allocation'
            ? 'movimentacao'
            : 'edicao'
    return {
      id: `audit-${h.id}`,
      actionType,
      userName: h.user || 'Sistema',
      userRole: '',
      date: h.date,
      description: h.description,
      inventoryId: h.inventoryId,
    }
  })
}
