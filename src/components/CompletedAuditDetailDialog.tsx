import { useState } from 'react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Separator } from '@/components/ui/separator'
import { useAppStore } from '@/store/AppStore'
import { CompletedAudit, CompletedAuditItem } from '@/types'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  FileSignature,
  HelpCircle,
  ImageOff,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { RETENTION_REMOVAL_NOTE } from '@/lib/imageRetention'

const statusMeta: Record<
  CompletedAuditItem['status'],
  { label: string; badgeClass: string; rowClass: string }
> = {
  present: {
    label: 'Presente',
    badgeClass:
      'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-transparent',
    rowClass: '',
  },
  missing: {
    label: 'Faltando',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-transparent',
    rowClass: 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20',
  },
  damaged: {
    label: 'Danificado',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-transparent',
    rowClass: 'border-red-200 bg-red-50/60 dark:border-red-900/50 dark:bg-red-950/20',
  },
}

/** Indica se a auditoria tinha imagens que foram removidas pela retenção. */
const auditHasImages = (audit: CompletedAudit | null) => {
  if (!audit) return false
  // Divergente sem foto e sem assinatura: as imagens foram removidas pela
  // política de retenção (auditorias recém-concluídas com divergência exigem foto).
  return audit.items?.some((st) => st.status !== 'present') || false
}

const StatusIcon = ({ status }: { status: CompletedAuditItem['status'] }) =>
  status === 'present' ? (
    <CheckCircle2 className="h-3 w-3 mr-1" aria-hidden="true" />
  ) : (
    <AlertTriangle className="h-3 w-3 mr-1" aria-hidden="true" />
  )

/**
 * Visualização de uma auditoria obrigatória já concluída: checklist item a
 * item com as fotos anexadas aos divergentes e a assinatura digital do
 * encarregado. Somente leitura.
 */
export function CompletedAuditDetailDialog({
  audit,
  open,
  onOpenChange,
}: {
  audit: CompletedAudit | null
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { inventory, getNodePath } = useAppStore()
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)

  if (!audit) return null
  const hadImages = auditHasImages(audit)

  const itemLabel = (inventoryId: string) => {
    const it = inventory.find((i: any) => i.id === inventoryId)
    if (!it) return 'Item removido do estoque'
    const path = getNodePath(it.treeNodeId)
    const name = path.find((n) => n.level === 'linha')?.name || 'Item'
    return it.hasAssetNumber ? `${name} (Patrimônio ${it.assetNumber})` : `${name} (lote)`
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        if (!o) setPhotoPreview(null)
        onOpenChange(o)
      }}
    >
      <DialogContent className="max-w-2xl max-h-[85dvh] flex flex-col">
        <DialogHeader>
          <DialogTitle>Auditoria concluída — {audit.teamName}</DialogTitle>
          <DialogDescription>
            Realizada por {audit.leaderName}
            {audit.leaderRole ? ` (${audit.leaderRole})` : ''} em{' '}
            {new Date(audit.date).toLocaleString('pt-BR')} • ciclo de {audit.periodDays} dias •{' '}
            {audit.totalChecked} itens verificados, {audit.discrepancies} divergência(s).
          </DialogDescription>
        </DialogHeader>

        <ScrollArea className="flex-1 min-h-0 -mx-1 px-1">
          <div className="space-y-2 pr-2">
            {audit.items.map((st, index) => {
              const meta = statusMeta[st.status] ?? statusMeta.present
              const anyPhoto = st.photoUrl
              return (
                <div
                  key={st.inventoryId + index}
                  className={cn('rounded-lg border p-3 space-y-2', meta.rowClass)}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="text-xs text-muted-foreground tabular-nums">
                          Item {index + 1}/{audit.items.length}
                        </span>
                      </div>
                      <p className="text-sm font-medium mt-0.5">{itemLabel(st.inventoryId)}</p>
                    </div>
                    <Badge className={meta.badgeClass}>
                      <StatusIcon status={st.status} />
                      {meta.label}
                    </Badge>
                  </div>

                  {st.notes && (
                    <p className="text-xs text-muted-foreground">
                      <span className="font-medium text-foreground">Descrição:</span> {st.notes}
                    </p>
                  )}

                  {anyPhoto ? (
                    <div className="space-y-1">
                      <p className="text-xs font-medium flex items-center gap-1.5">
                        <Camera className="h-3.5 w-3.5 text-muted-foreground" aria-hidden="true" />
                        Foto anexada na auditoria
                      </p>
                      <button
                        type="button"
                        className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring rounded-md overflow-hidden"
                        onClick={() => setPhotoPreview(anyPhoto)}
                        aria-label={`Ampliar foto do item ${itemLabel(st.inventoryId)}`}
                      >
                        <img
                          src={anyPhoto}
                          alt={`Foto do item divergente ${itemLabel(st.inventoryId)}`}
                          width={120}
                          height={120}
                          className="h-[120px] w-[120px] object-cover rounded-md border"
                        />
                      </button>
                    </div>
                  ) : st.status !== 'present' ? (
                    <p className="text-xs text-muted-foreground flex items-center gap-1.5 italic">
                      <ImageOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      {RETENTION_REMOVAL_NOTE}
                    </p>
                  ) : null}
                </div>
              )
            })}
          </div>
        </ScrollArea>

        <Separator />
        <div className="pb-1">
          <p className="text-sm font-medium flex items-center gap-2">
            <FileSignature className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
            Assinatura digital do encarregado
          </p>
          {audit.signature ? (
            <img
              src={audit.signature}
              alt={`Assinatura digital de ${audit.leaderName}`}
              className="mt-2 h-24 rounded-md border bg-white w-full max-w-md object-contain"
            />
          ) : (
            <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1.5">
              <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
              {hadImages
                ? `${RETENTION_REMOVAL_NOTE}.`
                : 'Assinatura não registrada nesta auditoria.'}
            </p>
          )}
        </div>
      </DialogContent>

      {photoPreview && (
        <div
          className="fixed inset-0 z-[120] bg-black/70 flex items-center justify-center p-4"
          role="presentation"
          onClick={() => setPhotoPreview(null)}
        >
          <div
            className="bg-white rounded-lg p-2 max-w-lg w-full"
            role="dialog"
            aria-modal="true"
            aria-label="Pré-visualização da foto do item"
          >
            <img src={photoPreview} alt="Foto do item divergente" className="w-full rounded" />
            <Button variant="outline" className="w-full mt-2" onClick={() => setPhotoPreview(null)}>
              Fechar
            </Button>
          </div>
        </div>
      )}
    </Dialog>
  )
}
