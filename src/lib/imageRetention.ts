import { CompletedAudit } from '@/types'

export interface ImageRetentionPolicy {
  /** Quando true, imagens de auditorias antigas são apagadas automaticamente. */
  enabled: boolean
  /** Período de retenção em meses (1 a 120). Padrão: 12 (1 ano). */
  retentionMonths: number
}

export const DEFAULT_IMAGE_RETENTION: ImageRetentionPolicy = {
  enabled: true,
  retentionMonths: 12,
}

export const MIN_RETENTION_MONTHS = 1
export const MAX_RETENTION_MONTHS = 120

const STORAGE_KEY = 'estoque_pro_image_retention'

export const RETENTION_REMOVAL_NOTE = 'Imagens removidas por política de retenção'

/** Carrega a política persistida; ausente/corrompida volta ao padrão (ligado, 12 meses). */
export const loadImageRetentionPolicy = (): ImageRetentionPolicy => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ImageRetentionPolicy>
      const months = Number(parsed.retentionMonths)
      return {
        enabled: parsed.enabled === undefined ? DEFAULT_IMAGE_RETENTION.enabled : !!parsed.enabled,
        retentionMonths:
          Number.isFinite(months) &&
          months >= MIN_RETENTION_MONTHS &&
          months <= MAX_RETENTION_MONTHS
            ? Math.floor(months)
            : DEFAULT_IMAGE_RETENTION.retentionMonths,
      }
    }
  } catch {
    /* estado corrompido: volta ao padrão */
  }
  return { ...DEFAULT_IMAGE_RETENTION }
}

export const persistImageRetentionPolicy = (policy: ImageRetentionPolicy) => {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(policy))
  } catch {
    /* quota cheia: mantém só em memória */
  }
}

/** Limite em ms a partir de agora: auditorias concluídas antes disso perdem as imagens. */
export const retentionCutoffMs = (retentionMonths: number) =>
  Date.now() - retentionMonths * 30 * 24 * 60 * 60 * 1000

export interface PurgeResult {
  audits: CompletedAudit[]
  /** Auditorias que tiveram imagens removidas nesta execução. */
  purgedIds: string[]
}

/**
 * Aplica a política de retenção às auditorias concluídas (idempotente):
 * auditorias com data de conclusão mais antiga que o período configurado
 * perdem as fotos dos itens e a assinatura — o registro em si (equipe,
 * encarregado, data, resultado, contagens, descrições) permanece. Com a
 * política desativada, nada é alterado.
 */
export const applyImageRetentionPolicy = (
  audits: CompletedAudit[],
  policy: ImageRetentionPolicy,
): PurgeResult => {
  if (!policy.enabled) return { audits, purgedIds: [] }
  const cutoff = retentionCutoffMs(policy.retentionMonths)
  const purgedIds: string[] = []
  const next = audits.map((audit) => {
    const ts = new Date(audit.date).getTime()
    if (!Number.isFinite(ts) || ts >= cutoff) return audit
    const hasImages = audit.items?.some((st) => !!st.photoUrl) || !!audit.signature
    if (!hasImages) return audit
    purgedIds.push(audit.id)
    return {
      ...audit,
      items: (audit.items || []).map((st) => (st.photoUrl ? { ...st, photoUrl: undefined } : st)),
      signature: undefined,
    }
  })
  return { audits: next, purgedIds }
}
