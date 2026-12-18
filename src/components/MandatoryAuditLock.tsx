import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '@/store/AppStore'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Progress } from '@/components/ui/progress'
import { SignaturePad } from '@/components/SignaturePad'
import { Badge } from '@/components/ui/badge'
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  ClipboardCheck,
  ListChecks,
  Lock,
  X,
} from 'lucide-react'
import { ToolStatus } from '@/types'
import { cn } from '@/lib/utils'
import {
  AuditDraft,
  auditIssueMessages,
  auditIssuesCount,
  collectAuditIssues,
} from '@/lib/auditDraft'

type ItemEntry = { status?: ToolStatus; notes?: string; photoFile?: File }

/**
 * Tela de bloqueio obrigatório: aparece sobre todo o sistema quando o
 * encarregado tem auditoria pendente (ciclo vencido). Só é dispensada ao
 * finalizar a auditoria de TODOS os itens ativos da equipe — com validação
 * dura: nada é finalizado enquanto houver item sem marcação, divergência sem
 * descrição/foto ou assinatura pendente; as pendências ficam listadas em tela
 * e o rascunho em andamento persiste para o Gestor (auditoria incompleta).
 */
export function MandatoryAuditLock() {
  const {
    currentUser,
    teams,
    inventory,
    getNodePath,
    completeMandatoryAudit,
    saveAuditDraft,
    auditPeriodDays,
    teamAuditCycles,
  } = useAppStore()

  const [submitting, setSubmitting] = useState(false)
  const [showError, setShowError] = useState<string | null>(null)
  const [signature, setSignature] = useState('')
  const [photoPreview, setPhotoPreview] = useState<string | null>(null)

  const pendingTeamId = useMemo(() => {
    if (!currentUser) return null
    if (currentUser.role !== 'Encarregado') return null
    const overdue = (teamAuditCycles || []).find((c) => c.status === 'overdue')
    return overdue && overdue.teamId === currentUser.teamId ? overdue.teamId : null
  }, [currentUser, teamAuditCycles])

  // Itens ativos da equipe, na ordem fixa para o checklist.
  const teamItems = useMemo(() => {
    if (!pendingTeamId) return []
    return inventory.filter((i) => i.teamId === pendingTeamId && i.active !== false)
  }, [inventory, pendingTeamId])

  const labelOf = (id: string, index?: number) => {
    const item = teamItems.find((i) => i.id === id)
    if (item) return item.assetNumber || `Item ${teamItems.indexOf(item) + 1}`
    return index !== undefined ? `Item ${index + 1}` : 'Item'
  }

  const itemLabels = useMemo(() => {
    const labels: Record<string, string> = {}
    teamItems.forEach((item, idx) => {
      labels[item.id] = item.assetNumber || `Item ${idx + 1}`
    })
    return labels
  }, [teamItems])

  const [items, setItems] = useState<Record<string, ItemEntry>>({})

  // Rascunho persistido a cada alteração (sem fotos — File não é serializável):
  // o Gestor vê a auditoria incompleta e o encarregado não perde o que marcou.
  useEffect(() => {
    if (!pendingTeamId || !currentUser) return
    if (Object.keys(items).length === 0) return
    const draft: AuditDraft = {
      teamId: pendingTeamId,
      leaderId: currentUser.id,
      leaderName: currentUser.name,
      startedAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      itemLabels,
      items: Object.entries(items).map(([inventoryId, st]) => ({
        inventoryId,
        status: st.status,
        notes: st.notes,
        hasPhoto: !!st.photoFile,
      })),
    }
    saveAuditDraft(draft)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items])

  // Pendências calculadas ao vivo — a MESMA validação usada na finalização.
  const issues = useMemo(() => {
    const statusView: Record<string, { status?: ToolStatus; notes?: string; hasPhoto?: boolean }> =
      {}
    for (const [invId, st] of Object.entries(items)) {
      statusView[invId] = { status: st.status, notes: st.notes, hasPhoto: !!st.photoFile }
    }
    return collectAuditIssues(itemLabels, statusView, !!signature)
  }, [items, itemLabels, signature])

  const checkedCount = teamItems.filter((i) => items[i.id]?.status).length
  const totalCount = teamItems.length
  const progressPct = totalCount > 0 ? (checkedCount / totalCount) * 100 : 0
  const allChecked = checkedCount === totalCount
  const issueCount = auditIssuesCount(issues)
  const canFinish = issueCount === 0

  if (!pendingTeamId) return null

  const team = teams.find((t) => t.id === pendingTeamId)

  const handleFinish = async () => {
    setShowError(null)
    if (!canFinish) {
      const messages = auditIssueMessages(issues)
      setShowError(
        messages.length
          ? `Não é possível finalizar ainda: ${messages.join(' ')}`
          : 'Há pendências a resolver antes de finalizar.',
      )
      return
    }
    setSubmitting(true)
    await completeMandatoryAudit(
      pendingTeamId,
      items as Record<string, Required<ItemEntry>>,
      signature,
    )
    setSubmitting(false)
  }

  return (
    <div
      className="fixed inset-0 z-[100] bg-background/95 backdrop-blur-sm overflow-y-auto"
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="mandatory-audit-title"
      aria-describedby="mandatory-audit-description"
    >
      <div className="min-h-full flex items-start justify-center p-4 sm:p-8">
        <div className="w-full max-w-4xl space-y-6">
          <Card className="border-destructive/50">
            <CardHeader>
              <div className="flex items-start gap-3">
                <div className="p-2.5 rounded-lg bg-red-500/10 mt-0.5">
                  <Lock className="h-5 w-5 text-red-600" />
                </div>
                <div className="flex-1">
                  <CardTitle id="mandatory-audit-title" className="text-lg flex items-center gap-2">
                    Auditoria obrigatória pendente
                  </CardTitle>
                  <p
                    id="mandatory-audit-description"
                    className="text-sm text-muted-foreground mt-1"
                  >
                    O ciclo de {auditPeriodDays} dias da equipe <strong>{team?.name}</strong>{' '}
                    venceu. Como encarregado, você precisa auditar <strong>todos</strong> os{' '}
                    {totalCount} itens ativos da equipe antes de continuar usando o sistema. Não é
                    possível pular ou adiar.
                  </p>
                </div>
              </div>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Progresso do checklist</span>
                  <span className="font-medium tabular-nums">
                    {checkedCount} de {totalCount} itens
                  </span>
                </div>
                <Progress value={progressPct} aria-label="Progresso do checklist de auditoria" />
              </div>
            </CardContent>
          </Card>

          {/* Pendências ao vivo: a auditoria NÃO finaliza enquanto esta lista
              não estiver vazia — nada de "falar que fez e não fazer". */}
          <Card className={cn(canFinish ? 'border-emerald-500/50' : 'border-amber-500/60')}>
            <CardHeader>
              <CardTitle className="text-base flex items-center gap-2">
                <ListChecks className="h-5 w-5" aria-hidden="true" />
                Pendências para finalizar
                <Badge
                  aria-live="polite"
                  className={
                    canFinish
                      ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-transparent'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-400 border-transparent'
                  }
                >
                  {canFinish ? 'Tudo ok' : `${issueCount} pendência(s)`}
                </Badge>
              </CardTitle>
            </CardHeader>
            <CardContent>
              {canFinish ? (
                <p className="text-sm text-emerald-700 dark:text-emerald-400 flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  Todos os itens marcados, divergências com foto e descrição, assinatura feita.
                  Finalize abaixo.
                </p>
              ) : (
                <ul className="space-y-1.5 text-sm text-destructive" aria-live="polite">
                  {auditIssueMessages(issues).map((m) => (
                    <li key={m} className="flex items-start gap-2">
                      <X className="h-4 w-4 mt-0.5 shrink-0" aria-hidden="true" />
                      <span>{m}</span>
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>

          <div className="space-y-3">
            {teamItems.map((item, index) => {
              const st = items[item.id]
              const path = getNodePath(item.treeNodeId)
              const name = path.find((n) => n.level === 'linha')?.name || 'Item'
              const itemProblem =
                issues.unmarked.includes(itemLabels[item.id]) ||
                issues.missingDescription.includes(itemLabels[item.id]) ||
                issues.missingPhoto.includes(itemLabels[item.id])
              return (
                <Card
                  key={item.id}
                  className={cn(itemProblem && 'border-red-400 dark:border-red-500/60')}
                >
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs text-muted-foreground tabular-nums">
                            Item {index + 1}/{totalCount}
                          </span>
                          {item.hasAssetNumber && (
                            <Badge variant="outline" className="font-mono text-[10px]">
                              {item.assetNumber}
                            </Badge>
                          )}
                        </div>
                        <p className="font-medium text-sm mt-1 truncate">{name}</p>
                        {!item.hasAssetNumber && (
                          <p className="text-xs text-muted-foreground">
                            Lote de {item.quantity || 1} un.
                          </p>
                        )}
                      </div>
                      {st?.status === 'present' ? (
                        <Badge className="bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-transparent">
                          <CheckCircle2 className="h-3 w-3 mr-1" /> Presente
                        </Badge>
                      ) : st?.status ? (
                        <Badge
                          variant="destructive"
                          className="bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-transparent"
                        >
                          <AlertTriangle className="h-3 w-3 mr-1" />
                          {st.status === 'missing' ? 'Faltando' : 'Danificado'}
                        </Badge>
                      ) : (
                        <Badge variant="outline">Pendente</Badge>
                      )}
                    </div>

                    <div
                      role="radiogroup"
                      aria-label={`Status do item ${item.assetNumber || name}`}
                      className="grid grid-cols-3 gap-2"
                    >
                      {(
                        [
                          ['present', 'Presente'],
                          ['missing', 'Faltando'],
                          ['damaged', 'Danificado'],
                        ] as const
                      ).map(([value, label]) => (
                        <button
                          key={value}
                          type="button"
                          role="radio"
                          aria-checked={st?.status === value}
                          onClick={() =>
                            setItems((p) => ({
                              ...p,
                              [item.id]: { status: value, notes: p[item.id]?.notes || '' },
                            }))
                          }
                          className={cn(
                            'h-9 rounded-md border text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
                            st?.status === value
                              ? value === 'present'
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400'
                                : 'bg-red-50 border-red-300 text-red-800 dark:bg-red-900/30 dark:text-red-400'
                              : 'bg-background hover:bg-muted/50',
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    {st?.status === 'damaged' && (
                      <div className="space-y-1.5">
                        <Label htmlFor={`notes-${item.id}`} className="text-xs">
                          Descrição do dano (obrigatória)
                        </Label>
                        <Input
                          id={`notes-${item.id}`}
                          value={st.notes || ''}
                          onChange={(e) =>
                            setItems((p) => ({
                              ...p,
                              [item.id]: { ...p[item.id], notes: e.target.value },
                            }))
                          }
                          placeholder="Ex.: cabo rompido, ponta gasta..."
                          className="h-8 text-xs"
                        />
                      </div>
                    )}

                    {(st?.status === 'missing' || st?.status === 'damaged') && (
                      <div className="flex items-center gap-2">
                        <label className="flex items-center justify-center gap-2 rounded-md border border-dashed px-3 py-2 text-xs font-medium cursor-pointer hover:bg-muted">
                          <Camera className="w-4 h-4 text-muted-foreground" />
                          {st.photoFile ? 'Trocar foto' : 'Anexar foto (obrigatória)'}
                          <input
                            type="file"
                            accept="image/*"
                            aria-label={`Foto do item ${item.assetNumber || name}`}
                            className="sr-only"
                            onChange={(e) => {
                              if (e.target.files?.[0])
                                setItems((p) => ({
                                  ...p,
                                  [item.id]: { ...p[item.id], photoFile: e.target.files![0] },
                                }))
                            }}
                          />
                        </label>
                        {st.photoFile ? (
                          <button
                            type="button"
                            className="text-xs font-medium text-emerald-600 underline"
                            onClick={() =>
                              setPhotoPreview(URL.createObjectURL(st.photoFile as File))
                            }
                          >
                            Foto anexada — ver
                          </button>
                        ) : (
                          <span className="text-xs text-red-500 font-medium">Obrigatória</span>
                        )}
                      </div>
                    )}

                    {st?.status === 'missing' && (
                      <div className="space-y-1.5">
                        <Label htmlFor={`notes-m-${item.id}`} className="text-xs">
                          Descrição da divergência (obrigatória)
                        </Label>
                        <Input
                          id={`notes-m-${item.id}`}
                          value={st.notes || ''}
                          onChange={(e) =>
                            setItems((p) => ({
                              ...p,
                              [item.id]: { ...p[item.id], notes: e.target.value },
                            }))
                          }
                          placeholder="Ex.: não localizado na verificação..."
                          className="h-8 text-xs"
                        />
                      </div>
                    )}
                  </CardContent>
                </Card>
              )
            })}
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Assinatura digital do encarregado</CardTitle>
            </CardHeader>
            <CardContent>
              <SignaturePad onChange={setSignature} />
            </CardContent>
          </Card>

          {showError && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
            >
              <X className="h-4 w-4 shrink-0" />
              {showError}
            </div>
          )}

          <div className="flex flex-col items-stretch sm:items-end gap-2 pb-10">
            <Button
              size="lg"
              onClick={handleFinish}
              disabled={!canFinish || submitting}
              aria-describedby={canFinish ? undefined : 'finish-blocked-reason'}
              className="w-full sm:w-auto"
            >
              <ClipboardCheck className="h-5 w-5 mr-2" />
              {submitting ? 'Salvando...' : 'Finalizar auditoria obrigatória'}
            </Button>
            {!canFinish && (
              <p id="finish-blocked-reason" className="text-xs text-muted-foreground">
                Resolva as {issueCount} pendência(s) listadas acima para liberar o sistema.
              </p>
            )}
          </div>
        </div>
        {photoPreview && (
          <div
            className="fixed inset-0 z-[110] bg-black/70 flex items-center justify-center p-4"
            onClick={() => setPhotoPreview(null)}
            role="presentation"
          >
            <div
              className="bg-white rounded-lg p-2 max-w-lg w-full"
              role="dialog"
              aria-modal="true"
              aria-label="Pré-visualização da foto do item"
            >
              <img src={photoPreview} alt="Foto do item divergente" className="w-full rounded" />
              <Button
                variant="outline"
                className="w-full mt-2"
                onClick={() => setPhotoPreview(null)}
              >
                Fechar
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
