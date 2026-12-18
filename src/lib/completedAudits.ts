import { CompletedAudit } from '@/types'

const COMPLETED_AUDITS_KEY = 'estoque_pro_completed_audits'
const MAX_PERSISTED = 50

/**
 * Auditorias obrigatórias concluídas: snapshot completo (checklist item a
 * item, fotos dos divergentes e assinatura do encarregado) persistido em
 * localStorage — sem banco, o Gestor precisa consultá-las depois.
 * As mais recentes ficam; a lista inteira já vive em memória na sessão.
 */
export const loadCompletedAudits = (): CompletedAudit[] => {
  try {
    const raw = localStorage.getItem(COMPLETED_AUDITS_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((a) => a && typeof a === 'object' && a.id && a.teamId)
  } catch {
    /* estado corrompido: começa vazio */
    return []
  }
}

export const persistCompletedAudits = (audits: CompletedAudit[]) => {
  try {
    localStorage.setItem(COMPLETED_AUDITS_KEY, JSON.stringify(audits.slice(0, MAX_PERSISTED)))
  } catch {
    /* quota cheia (fotos grandes): mantém só em memória */
  }
}

/** Junta o que estava salvo com os novos registros, sem duplicar por id. */
export const mergeCompletedAudits = (
  existing: CompletedAudit[],
  incoming: CompletedAudit[],
): CompletedAudit[] => {
  const known = new Set(existing.map((a) => a.id))
  return [...incoming.filter((a) => !known.has(a.id)), ...existing]
}
