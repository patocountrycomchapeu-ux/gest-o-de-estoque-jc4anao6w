import { AuditItemStatus } from '@/types'

/**
 * Rascunho de auditoria obrigatória (em andamento): persistido em localStorage
 * para que o Gestor veja auditorias INCOMPLETAS/COM PROBLEMAS — quem começou e
 * não terminou não pode simplesmente "falar que fez e não fazer".
 * Fotos (File) não são persistidas: ao retomar, o encarregado precisa
 * reanexar — e sem foto a divergência fica pendente na validação dura.
 */
export interface AuditDraftItem {
  inventoryId: string
  status?: AuditItemStatus
  notes?: string
  hasPhoto: boolean
}

export interface AuditDraft {
  teamId: string
  /** Encarregado que iniciou (id do usuário). */
  leaderId: string
  leaderName: string
  startedAt: string
  updatedAt: string
  /** Rótulos dos itens (assetNumber ou "Item N") em ordem de checklist. */
  itemLabels: Record<string, string>
  items: AuditDraftItem[]
}

const DRAFTS_KEY = 'estoque_pro_audit_drafts'
const MAX_PERSISTED_DRAFTS = 50

export const loadAuditDrafts = (): AuditDraft[] => {
  try {
    const raw = localStorage.getItem(DRAFTS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((d) => d && typeof d === 'object' && d.teamId && d.leaderId)
  } catch {
    /* estado corrompido: começa vazio */
    return []
  }
}

export const persistAuditDrafts = (drafts: AuditDraft[]) => {
  try {
    localStorage.setItem(DRAFTS_KEY, JSON.stringify(drafts.slice(0, MAX_PERSISTED_DRAFTS)))
  } catch {
    /* quota cheia: mantém só em memória */
  }
}

/**
 * Problemas de validação dura, por tipo — usado tanto no bloqueio (lista ao
 * vivo) quanto na visão do Gestor (o que falta em cada auditoria incompleta).
 */
export interface AuditIssues {
  /** itens do checklist sem marcação Presente/Faltando/Danificado */
  unmarked: string[]
  /** divergências (Faltando/Danificado) sem descrição */
  missingDescription: string[]
  /** divergências (Faltando/Danificado) sem foto anexada */
  missingPhoto: string[]
  signatureMissing: boolean
}

export const emptyAuditIssues = (): AuditIssues => ({
  unmarked: [],
  missingDescription: [],
  missingPhoto: [],
  signatureMissing: false,
})

export const auditIssuesCount = (i: AuditIssues) =>
  i.unmarked.length +
  i.missingDescription.length +
  i.missingPhoto.length +
  (i.signatureMissing ? 1 : 0)

/**
 * Validação dura compartilhada: uma auditoria só pode ser finalizada com
 * TODOS os itens marcados, toda divergência com descrição E foto, e assinatura
 * digital feita. `itemStatus` cobre o checklist atual (com fotos em memória) e
 * `draftItems` cobre o que já estava no rascunho persistido (fotos não
 * persistíveis ficam pendentes até serem reanexadas).
 */
export const collectAuditIssues = (
  itemLabels: Record<string, string>,
  itemStatus: Record<string, { status?: AuditItemStatus; notes?: string; hasPhoto?: boolean }>,
  signature: boolean,
): AuditIssues => {
  const issues = emptyAuditIssues()
  for (const [invId, label] of Object.entries(itemLabels)) {
    const st = itemStatus[invId]
    if (!st || !st.status) {
      issues.unmarked.push(label)
      continue
    }
    if (st.status === 'missing' || st.status === 'damaged') {
      if (!st.notes?.trim()) issues.missingDescription.push(label)
      if (!st.hasPhoto) issues.missingPhoto.push(label)
    }
  }
  issues.signatureMissing = !signature
  return issues
}

/** Mensagens prontas (pt-BR) para exibir em tela a partir dos problemas. */
export const auditIssueMessages = (issues: AuditIssues): string[] => {
  const msgs: string[] = []
  if (issues.unmarked.length)
    msgs.push(`Item(s) sem marcação (Presente/Faltando/Danificado): ${issues.unmarked.join(', ')}.`)
  if (issues.missingDescription.length)
    msgs.push(`Divergência(s) sem descrição obrigatória: ${issues.missingDescription.join(', ')}.`)
  if (issues.missingPhoto.length)
    msgs.push(`Divergência(s) sem foto obrigatória: ${issues.missingPhoto.join(', ')}.`)
  if (issues.signatureMissing) msgs.push('Assinatura digital do encarregado pendente.')
  return msgs
}

/** % do checklist marcado (0 quando não há itens). */
export const auditProgressPct = (issues: AuditIssues, total: number) => {
  if (total <= 0) return 0
  const done = total - issues.unmarked.length
  return Math.max(0, Math.min(100, (done / total) * 100))
}
