import React, { createContext, useContext, useState, useMemo, useEffect, useRef } from 'react'
import {
  AppState,
  Role,
  TreeNode,
  Condition,
  ToolStatus,
  AddNodePayload,
  AddInventoryPayload,
  InventoryItem,
  AuditLog,
  AuditItemStatus,
  CompletedAudit,
  CompletedAuditItem,
} from '@/types'
import { apiFetch } from '@/lib/api'
import { AuthUser as User } from '@/services/AuthService'
import { toast } from '@/hooks/use-toast'
import { useAuth } from '@/hooks/use-auth'
import { initialData } from './mockData'
import { buildAuditLog } from '@/lib/audit'
import { isLocalDemoSession } from '@/lib/localAuth'
import { uploadPhoto } from '@/lib/storage'
import {
  buildTeamAuditCycles,
  DEFAULT_AUDIT_PERIOD_DAYS,
  isMandatoryAuditResponsible,
  loadAuditCycleState,
  persistAuditCycleState,
  TeamAuditCycle,
} from '@/lib/auditCycle'
import {
  loadCompletedAudits,
  mergeCompletedAudits,
  persistCompletedAudits,
} from '@/lib/completedAudits'
import {
  applyImageRetentionPolicy,
  DEFAULT_IMAGE_RETENTION,
  ImageRetentionPolicy,
  loadImageRetentionPolicy,
  MAX_RETENTION_MONTHS,
  MIN_RETENTION_MONTHS,
  persistImageRetentionPolicy,
} from '@/lib/imageRetention'
import {
  AuditDraft,
  auditIssueMessages,
  collectAuditIssues,
  loadAuditDrafts,
  persistAuditDrafts,
} from '@/lib/auditDraft'

export const AppContext = createContext<any>(undefined)

const emptyState: AppState = {
  users: [],
  currentUser: null,
  nodes: [],
  teams: [],
  inventory: [],
  activities: [],
  history: [],
  checklists: [],
  transfers: [],
  suppliers: [],
  auditLogs: initialData.auditLogs,
  completedAudits: initialData.completedAudits,
}

const AUDIT_STORAGE_KEY = 'estoque_pro_audit_logs'

/** Persiste a trilha localmente (sem banco) para sobreviver a recarregamentos. */
const loadPersistedAuditLogs = (): AuditLog[] => {
  try {
    const raw = localStorage.getItem(AUDIT_STORAGE_KEY)
    return raw ? (JSON.parse(raw) as AuditLog[]) : []
  } catch {
    return []
  }
}

const persistAuditLogs = (logs: AuditLog[]) => {
  try {
    localStorage.setItem(AUDIT_STORAGE_KEY, JSON.stringify(logs.slice(0, 500)))
  } catch {
    /* quota cheia: mantém só em memória */
  }
}

const sync = async (t: string, d: any) => {
  try {
    const endpoint = `/${t.replace(/_/g, '-')}`
    await apiFetch(endpoint, {
      method: 'POST',
      body: JSON.stringify(d),
    })
  } catch (e: any) {
    console.error('Sync Error:', e)
    if (
      e.message?.includes('409') ||
      e.message?.includes('duplicate') ||
      e.message?.includes('conflict')
    ) {
      toast({
        title: 'Erro de Validação',
        description: 'Operação não permitida: ' + e.message,
        variant: 'destructive',
      })
    }
  }
}

export function AppProvider({
  children,
  authUser,
}: {
  children: React.ReactNode
  authUser: User | null
}) {
  const [isStoreLoading, setIsStoreLoading] = useState(true)
  const [state, setState] = useState<AppState>(emptyState)
  const [auditCyclePersisted, setAuditCyclePersisted] = useState(() => loadAuditCycleState())
  const [imageRetention, setImageRetentionState] = useState<ImageRetentionPolicy>(() =>
    loadImageRetentionPolicy(),
  )
  // Rascunhos de auditorias obrigatórias em andamento (persistidos): o Gestor
  // vê o que ficou incompleto — quem começou e não terminou fica visível.
  const [auditDrafts, setAuditDrafts] = useState<AuditDraft[]>(() => loadAuditDrafts())
  const { signOut } = useAuth()

  /** Ciclos de auditoria obrigatória por equipe (15 em 15 dias, configurável). */
  const teamAuditCycles = useMemo(
    () =>
      buildTeamAuditCycles(
        state.teams,
        auditCyclePersisted.lastAuditByTeam,
        auditCyclePersisted.periodDays,
      ),
    [state.teams, auditCyclePersisted],
  )

  /**
   * Trava obrigatória do encarregado: equipe do usuário logado com ciclo
   * vencido (ou nunca auditada). Só o papel "Encarregado" é travado.
   */
  const mandatoryAuditTeamId = useMemo(() => {
    const curr = state.currentUser
    if (!curr || !isMandatoryAuditResponsible(curr.role)) return null
    const cycle = teamAuditCycles.find((c) => c.teamId === curr.teamId)
    return cycle?.status === 'overdue' ? (curr.teamId as string) : null
  }, [state.currentUser, teamAuditCycles])

  // A trilha de auditoria nunca é apagada: carrega o que já foi registrado
  // (incluindo registros de itens/equipes já inativados) e mescla com os seeds.
  useEffect(() => {
    const persisted = loadPersistedAuditLogs()
    if (persisted.length) {
      setState((p) => {
        const known = new Set(p.auditLogs.map((l) => l.id))
        const merged = [...persisted.filter((l) => !known.has(l.id)), ...p.auditLogs]
        return { ...p, auditLogs: merged }
      })
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    if (!authUser) {
      setState(emptyState)
      setIsStoreLoading(false)
      return
    }

    setIsStoreLoading(true)

    // MODO DEMONSTRAÇÃO (sem backend): o login local cria o usuário admin
    // (papel Gestor) e todo o estado vem dos seeds de mockData. Nada chama
    // a API — o backend Java continua sendo o caminho real quando existir.
    if (isLocalDemoSession()) {
      const demo = initialData.users.find((u) => u.id === authUser.id)
      const curr: User = demo
        ? { ...demo }
        : {
            id: authUser.id,
            name: authUser.nome || 'Administrador',
            email: authUser.email,
            role: 'Gestor',
            active: true,
          }
      // Auditorias concluídas persistidas (fotos/assinatura) sobrepõem os
      // seeds: o que o encarregado finalizou continua consultável.
      const persistedAudits = loadCompletedAudits()
      setState((p) => ({
        ...p,
        currentUser: curr,
        users: initialData.users.map((u) => (u.id === curr.id ? curr : u)),
        nodes: [...initialData.nodes],
        teams: [...initialData.teams],
        inventory: [...initialData.inventory],
        transfers: [...initialData.transfers],
        history: [...initialData.history],
        suppliers: [...initialData.suppliers],
        activities: [],
        completedAudits: mergeCompletedAudits(initialData.completedAudits, persistedAudits),
      }))
      // Registra o login na trilha (1× por sessão), direto com o usuário demo —
      // o closure de logLogin veria o currentUser antigo (null).
      const loginKey = `estoque_pro_audit_login_${curr.id}`
      if (!sessionStorage.getItem(loginKey)) {
        sessionStorage.setItem(loginKey, '1')
        setState((p) => ({
          ...p,
          auditLogs: [
            buildAuditLog({
              actionType: 'login',
              description: 'Sessão iniciada no sistema.',
              user: curr,
            }),
            ...p.auditLogs,
          ],
        }))
      }
      setIsStoreLoading(false)
      return
    }

    const loadData = async () => {
      try {
        // Data Hydration Phase 1: High priority data to free the UI instantly
        const [usrData, perfisData, depData, catData, eqpData, usrEqpData] = await Promise.all([
          apiFetch('/usuarios').catch(() => []),
          apiFetch('/perfil-acesso').catch(() => []),
          apiFetch('/departamento').catch(() => []),
          apiFetch('/categoria').catch(() => []),
          apiFetch('/equipes').catch(() => []),
          apiFetch('/usuarios-equipes').catch(() => []),
        ])

        const profs = usrData.map((u) => {
          const p = perfisData.find((p) => p.id === u.perfil_acesso_id)
          const eqp = usrEqpData.find((ue) => ue.usuario_id === u.id)
          return {
            id: u.id,
            name: u.nome,
            email: u.email,
            role: p?.descricao || 'Visualizador',
            active: u.ativo,
            teamId: eqp?.equipe_id,
            theme: u.tema,
          }
        })

        const curr = profs.find((p) => p.id === authUser.id)
        if (!curr?.active) {
          signOut()
          toast({ title: 'Acesso negado', description: 'Conta inativa.' })
          setIsStoreLoading(false)
          return
        }

        const initialNodes: TreeNode[] = [
          ...depData.map((d) => ({
            id: d.id,
            name: d.descricao,
            level: 'departamento' as const,
            parentId: null,
          })),
          ...catData.map((c) => ({
            id: c.id,
            name: c.descricao,
            level: 'categoria' as const,
            parentId: c.departamento_id!,
          })),
        ]

        setState((p) => ({
          ...p,
          currentUser: curr,
          users: profs,
          nodes: initialNodes,
          teams: eqpData
            .filter((e) => e.ativa !== false)
            .map((e) => {
              const rel = usrEqpData.find((ue) => ue.equipe_id === e.id)
              const mgr = usrData.find((u) => u.id === rel?.usuario_id)
              return {
                id: e.id,
                name: e.nome,
                description: e.descricao || '',
                location: '',
                managerId: mgr?.id,
                managerName: mgr?.nome,
              }
            }),
        }))

        // Registra o login na trilha de auditoria (uma entrada por sessão).
        setTimeout(() => logLogin(), 0)

        if (curr.theme && curr.theme !== 'system') {
          document.documentElement.classList.remove('light', 'dark')
          document.documentElement.classList.add(curr.theme)
        }

        setIsStoreLoading(false) // UI is liberated with top nodes

        // Data Hydration Phase 2: Lower level nodes and full inventory
        const [
          tipData,
          linData,
          marData,
          prodData,
          estData,
          sdoData,
          movData,
          repData,
          fornData,
          imgData,
          sdoFornData,
        ] = await Promise.all([
          apiFetch('/tipo').catch(() => []),
          apiFetch('/linha').catch(() => []),
          apiFetch('/marca').catch(() => []),
          apiFetch('/produto').catch(() => []),
          apiFetch('/estoque').catch(() => []),
          apiFetch('/saldo-estoque').catch(() => []),
          apiFetch('/movimento-estoque').catch(() => []),
          apiFetch('/reparo').catch(() => []),
          apiFetch('/fornecedor').catch(() => []),
          apiFetch('/imagem-produto').catch(() => []),
          apiFetch('/saldo-fornecedor').catch(() => []),
        ])

        const lowerNodes: TreeNode[] = [
          ...tipData.map((t) => ({
            id: t.id,
            name: t.descricao,
            level: 'tipo' as const,
            parentId: t.categoria_id!,
          })),
          ...linData.map((l) => ({
            id: l.id,
            name: l.descricao,
            level: 'linha' as const,
            parentId: l.tipo_id!,
          })),
          ...marData.map((m) => ({
            id: m.id,
            name: m.descricao,
            level: 'marca' as const,
            parentId: m.linha_id!,
          })),
        ]

        const inventory = [
          ...estData.map((e) => {
            const p = prodData.find((p) => p.id === e.produto_id)
            const rep = repData.find((r) => r.estoque_id === e.id)
            const imgs = imgData.filter((i) => i.produto_id === p?.id).map((i) => i.url)
            return {
              id: e.id,
              hasAssetNumber: true,
              assetNumber: e.numero_patrimonio,
              teamId: e.equipe_id,
              treeNodeId:
                p?.marca_id || p?.linha_id || p?.tipo_id || p?.categoria_id || p?.departamento_id,
              condition: e.condicao,
              status: e.status,
              photos: imgs,
              price: p?.preco_unitario,
              quantity: 1,
              repairCost: rep?.valor_servico,
              supplierId: rep?.fornecedor_id,
              repairDescription: rep?.descricao,
              repairDate: rep?.created_at,
              expectedReturnDate: rep?.previsao_finalizacao,
              lastUpdated: e.updated_at,
            }
          }),
          ...sdoData.map((s) => {
            const p = prodData.find((p) => p.id === s.produto_id)
            const imgs = imgData.filter((i) => i.produto_id === p?.id).map((i) => i.url)
            return {
              id: s.id,
              hasAssetNumber: false,
              teamId: s.equipe_id,
              treeNodeId:
                p?.marca_id || p?.linha_id || p?.tipo_id || p?.categoria_id || p?.departamento_id,
              condition: 'good',
              status: 'present',
              photos: imgs,
              price: p?.preco_unitario,
              quantity: s.quantidade,
              lastUpdated: s.updated_at,
            }
          }),
        ]

        setState((p) => ({
          ...p,
          nodes: [...p.nodes, ...lowerNodes],
          suppliers: fornData.map((f) => {
            const saldo = sdoFornData.find((s) => s.fornecedor_id === f.id)?.saldo || 0
            return {
              id: f.id,
              name: f.descricao,
              cnpj: f.email || '',
              currentBalance: saldo,
            }
          }),
          transfers: movData
            .filter((m) => m.tipo_movimento === 'transferencia')
            .map((m) => ({
              id: m.id,
              inventoryId: m.estoque_id || m.saldo_estoque_id,
              fromTeamId: '',
              toTeamId: '',
              initiatedBy: m.usuario_id,
              initiatedAt: m.data_hora,
              status: m.descricao?.includes('pendente')
                ? 'pending'
                : m.descricao?.includes('trânsito')
                  ? 'in_transit'
                  : m.descricao?.includes('rejeitada')
                    ? 'rejected'
                    : 'completed',
            })),
          history: movData.map((m) => ({
            id: m.id,
            inventoryId: m.estoque_id || m.saldo_estoque_id,
            date: m.data_hora,
            type: m.tipo_movimento,
            description: m.descricao,
            user: usrData.find((u) => u.id === m.usuario_id)?.nome || '',
            quantity: m.quantidade,
          })),
          inventory,
          activities: movData.slice(0, 50).map((m) => ({
            id: m.id,
            date: m.data_hora,
            description: m.descricao,
            type: m.tipo_movimento === 'transferencia' ? 'allocation' : 'status_change',
          })),
        }))
      } catch (err) {
        console.error('Error loading data', err)
        setIsStoreLoading(false)
      }
    }

    loadData()
  }, [authUser, signOut])

  const kpis = useMemo(() => {
    const activeInv = state.inventory.filter((it) => it.active !== false)
    return {
      totalAssets: activeInv.reduce((acc, it) => acc + (it.quantity || 1), 0),
      totalValue: activeInv.reduce((acc, it) => acc + (it.price || 0) * (it.quantity || 1), 0),
      totalRepairCost: activeInv.reduce((acc, it) => acc + (it.repairCost || 0), 0),
      damagedItems: activeInv.filter(
        (it) => it.condition === 'damaged' || it.condition === 'repair',
      ).length,
    }
  }, [state.inventory])

  /**
   * Trilha de auditoria: registra uma ação no estado local (nunca apaga
   * registros anteriores — registros de itens/equipes inativados continuam
   * visíveis).
   */
  const logAudit = (params: {
    actionType: AuditLog['actionType']
    description: string
    inventoryId?: string
    teamId?: string
  }) => {
    const log = buildAuditLog({ ...params, user: state.currentUser })
    setState((p) => ({ ...p, auditLogs: [log, ...p.auditLogs] }))
  }

  /** Adiciona um lote de logs já construídos (usado pelos fluxos do setState). */
  const appendAuditLogs = (logs: AuditLog[]) => {
    setState((p) => ({ ...p, auditLogs: [...logs, ...p.auditLogs] }))
  }

  // Persiste a trilha (exceto os registros de exemplo) sempre que ela muda.
  useEffect(() => {
    persistAuditLogs(state.auditLogs.filter((l) => !/^al\d+$/.test(l.id)))
  }, [state.auditLogs])

  /**
   * Purge de imagens por política de retenção (idempotente): roda na
   * inicialização da store e sempre que a lista de auditorias concluídas
   * muda. Auditorias mais antigas que o período configurado perdem as fotos
   * e a assinatura — o registro permanece. Desativado, não apaga nada.
   */
  const purgeAppliedKey = useRef<string>('')
  useEffect(() => {
    if (!state.completedAudits.length) {
      purgeAppliedKey.current = ''
      return
    }
    const key = `${imageRetention.enabled ? 'on' : 'off'}:${imageRetention.retentionMonths}:${state.completedAudits.map((a) => a.id).join(',')}`
    if (key === purgeAppliedKey.current) return
    const { audits, purgedIds } = applyImageRetentionPolicy(state.completedAudits, imageRetention)
    purgeAppliedKey.current = key
    if (!purgedIds.length) return
    persistCompletedAudits(audits)
    setState((p) => ({ ...p, completedAudits: audits }))
    const policy = imageRetention
    const logs: AuditLog[] = purgedIds.map((id) => {
      const audit = audits.find((a) => a.id === id)
      return buildAuditLog({
        actionType: 'retencao',
        description: `Política de retenção de imagens: fotos e assinatura da auditoria de ${audit?.teamName || 'equipe'} (${audit ? new Date(audit.date).toLocaleDateString('pt-BR') : '—'}) removidos após ${policy.retentionMonths} mês(es). O registro permanece consultável.`,
        teamId: audit?.teamId,
        user: null,
      })
    })
    appendAuditLogs(logs)
  }, [state.completedAudits, imageRetention])

  /** Registra o login do usuário atual na trilha (uma entrada por sessão). */
  const logLogin = () => {
    if (!state.currentUser) return
    const key = `estoque_pro_audit_login_${state.currentUser.id}`
    if (sessionStorage.getItem(key)) return
    sessionStorage.setItem(key, '1')
    logAudit({
      actionType: 'login',
      description: 'Sessão iniciada no sistema.',
    })
  }

  const logHist = (
    asset_id: string,
    isAsset: boolean,
    type: string,
    desc: string,
    qty: number = 1,
  ) => {
    const h = {
      id: crypto.randomUUID(),
      estoque_id: isAsset ? asset_id : null,
      saldo_estoque_id: isAsset ? null : asset_id,
      data_hora: new Date().toISOString(),
      tipo_movimento: type,
      descricao: desc,
      usuario_id: state.currentUser?.id,
      quantidade: qty,
    }
    sync('movimento_estoque', h)
    return {
      id: h.id,
      inventoryId: asset_id,
      date: h.data_hora,
      type: h.tipo_movimento as any,
      description: h.descricao,
      user: state.currentUser?.name || '',
      quantity: h.quantidade,
    }
  }

  const addNode = (n: AddNodePayload) => {
    const id = crypto.randomUUID()
    const parentIds: Record<string, string> = {}
    let currentId: string | null = n.parentId

    while (currentId) {
      const node = state.nodes.find((x) => x.id === currentId)
      if (node) {
        parentIds[`${node.level}_id`] = node.id
        currentId = node.parentId
      } else {
        break
      }
    }

    const dbObj: any = { id, descricao: n.name, ativo: true, ...parentIds }
    sync(n.level, dbObj)
    setState((p) => ({ ...p, nodes: [...p.nodes, { ...n, id } as TreeNode] }))
    logAudit({
      actionType: 'criacao',
      description: `Nó "${n.name}" criado na árvore mercadológica.`,
    })
  }

  const addInventoryItem = (info: AddInventoryPayload) => {
    setState((p) => {
      const now = new Date().toISOString()
      const isG = !info.hasAssetNumber
      const inv = [...p.inventory]
      const hist = [...p.history]
      const node = p.nodes.find((nd) => nd.id === info.treeNodeId)
      const itemName = node?.name || 'Item'
      const team = p.teams.find((tm) => tm.id === info.teamId)
      const newLogs: AuditLog[] = []

      if (isG) {
        const id = crypto.randomUUID()
        sync('saldo_estoque', {
          id,
          equipe_id: info.teamId,
          produto_id: info.treeNodeId,
          quantidade: info.qty,
        })
        inv.push({
          id,
          hasAssetNumber: false,
          teamId: info.teamId,
          treeNodeId: info.treeNodeId,
          condition: info.condition,
          status: 'present',
          photos: info.photos || [],
          quantity: info.qty,
          price: info.price || 0,
          lastUpdated: now,
        })
        hist.unshift(
          logHist(id, false, 'allocation', `Alocado lote com ${info.qty} un.`, info.qty) as any,
        )
        newLogs.push(
          buildAuditLog({
            user: p.currentUser,
            actionType: 'criacao',
            description: `Lote "${itemName}" (${info.qty} un.) cadastrado e alocado na equipe ${team?.name || '—'}.`,
            inventoryId: id,
            teamId: info.teamId,
          }),
        )
      } else {
        Array.from({ length: info.qty }).forEach((_, i) => {
          const id = crypto.randomUUID()
          const asset = info.assets ? info.assets[i] : undefined
          sync('estoque', {
            id,
            equipe_id: info.teamId,
            produto_id: info.treeNodeId,
            condicao: info.condition,
            numero_patrimonio: asset,
            status: 'disponivel',
          })
          if (i === 0 && info.photos?.length) {
            sync('imagem_produto', {
              id: crypto.randomUUID(),
              produto_id: info.treeNodeId,
              url: info.photos[0],
            })
          }
          inv.push({
            id,
            hasAssetNumber: true,
            assetNumber: asset,
            teamId: info.teamId,
            treeNodeId: info.treeNodeId,
            condition: info.condition,
            status: 'present',
            photos: info.photos || [],
            quantity: 1,
            price: info.price || 0,
            lastUpdated: now,
          })
          hist.unshift(logHist(id, true, 'allocation', `Alocado`, 1) as any)
          newLogs.push(
            buildAuditLog({
              user: p.currentUser,
              actionType: 'criacao',
              description: `Item "${itemName}"${asset ? ` (patrimônio ${asset})` : ''} cadastrado e alocado na equipe ${team?.name || '—'}.`,
              inventoryId: id,
              teamId: info.teamId,
            }),
          )
        })
      }
      return { ...p, inventory: inv, history: hist, auditLogs: [...newLogs, ...p.auditLogs] }
    })
    toast({ title: 'Salvo' })
  }

  const updateInventoryItem = (
    id: string,
    updates: Partial<InventoryItem> & { reason?: string },
  ) => {
    setState((p) => {
      const it = p.inventory.find((i) => i.id === id)
      if (!it) return p
      const nInv = p.inventory.map((i) => (i.id === id ? { ...i, ...updates } : i))

      if (it.hasAssetNumber) {
        sync('estoque', {
          id,
          condicao: updates.condition || it.condition,
          status: updates.status || it.status,
        })
      } else if (updates.quantity !== undefined) {
        sync('saldo_estoque', { id, quantidade: updates.quantity })
      }

      let nSuppliers = p.suppliers
      const isRepairSend =
        it.hasAssetNumber && (updates.condition === 'repair' || it.condition === 'repair')
      if (isRepairSend) {
        sync('reparo', {
          id: crypto.randomUUID(),
          estoque_id: id,
          previsao_finalizacao: updates.expectedReturnDate,
          valor_servico: updates.repairCost,
          fornecedor_id: updates.supplierId,
          descricao: updates.reason,
          usuario_id: p.currentUser?.id,
        })
        if (updates.repairCost && updates.repairCost > 0 && updates.supplierId) {
          const supp = p.suppliers.find((s) => s.id === updates.supplierId)
          if (supp) {
            const newBal = supp.currentBalance - updates.repairCost
            sync('saldo_fornecedor', {
              id: crypto.randomUUID(),
              fornecedor_id: supp.id,
              saldo: newBal,
            })
            nSuppliers = p.suppliers.map((s) =>
              s.id === supp.id ? { ...s, currentBalance: newBal } : s,
            )
          }
        }
      }

      const label = it.hasAssetNumber ? `patrimônio ${it.assetNumber || it.id}` : 'lote de material'

      const auditLog = buildAuditLog({
        user: p.currentUser,
        actionType: isRepairSend ? 'reparo' : 'edicao',
        description: isRepairSend
          ? `Item (${label}) enviado para reparo. ${updates.reason || ''}`.trim()
          : `Item (${label}) atualizado. ${updates.reason || ''}`.trim(),
        inventoryId: id,
        teamId: it.teamId,
      })

      return {
        ...p,
        inventory: nInv,
        suppliers: nSuppliers,
        history: [
          logHist(
            id,
            it.hasAssetNumber,
            'status_change',
            `Atualizado. ${updates.reason || ''}`,
          ) as any,
          ...p.history,
        ],
        auditLogs: [auditLog, ...p.auditLogs],
      }
    })
    toast({ title: 'Atualizado' })
  }

  const adjustGroupedItem = (
    id: string,
    removeQty: number,
    reason: string,
    destStatus: ToolStatus | 'removed',
    destCondition: Condition,
  ) => {
    setState((p) => {
      const it = p.inventory.find((i) => i.id === id)
      if (!it || !it.quantity) return p
      const actualRemove = Math.min(removeQty, it.quantity)
      const newQty = it.quantity - actualRemove
      const nInv = p.inventory.map((i) => (i.id === id ? { ...i, quantity: newQty } : i))

      if (!it.hasAssetNumber) {
        sync('saldo_estoque', { id, quantidade: newQty })
      }

      let nHist = p.history

      if (destStatus !== 'removed' && actualRemove > 0) {
        const newId = crypto.randomUUID()
        nInv.push({
          ...it,
          id: newId,
          quantity: actualRemove,
          status: destStatus as ToolStatus,
          condition: destCondition,
          conditionCategory: reason,
          lastUpdated: new Date().toISOString(),
        })
        if (!it.hasAssetNumber) {
          sync('saldo_estoque', {
            id: newId,
            equipe_id: it.teamId,
            produto_id: it.treeNodeId,
            quantidade: actualRemove,
          })
        }
        nHist = [
          logHist(
            id,
            false,
            'status_change',
            `Ajuste de lote: ${actualRemove} un. marcadas como ${destStatus}. ${reason}`,
          ) as any,
          ...nHist,
        ]
      } else {
        nHist = [
          logHist(
            id,
            false,
            'status_change',
            `Baixa de ${actualRemove} un. do lote. ${reason}`,
          ) as any,
          ...nHist,
        ]
      }

      const auditLog = buildAuditLog({
        user: p.currentUser,
        actionType: 'movimentacao',
        description:
          destStatus !== 'removed' && actualRemove > 0
            ? `Ajuste de lote: ${actualRemove} un. marcadas como ${destStatus}. ${reason}`
            : `Baixa de ${actualRemove} un. do lote. ${reason}`,
        inventoryId: id,
        teamId: it.teamId,
      })

      return { ...p, inventory: nInv, history: nHist, auditLogs: [auditLog, ...p.auditLogs] }
    })
    toast({ title: 'Ajuste realizado' })
  }

  const softDeleteItem = (id: string, reason: string) => {
    setState((p) => {
      const it = p.inventory.find((i) => i.id === id)
      if (!it) return p
      sync(it.hasAssetNumber ? 'estoque' : 'saldo_estoque', { id, ativo: false })
      const auditLog = buildAuditLog({
        user: p.currentUser,
        actionType: 'exclusao',
        description: `Item inativado (soft delete). Motivo: ${reason}. O histórico do item continua visível.`,
        inventoryId: id,
        teamId: it.teamId,
      })
      return {
        ...p,
        inventory: p.inventory.map((i) =>
          i.id === id ? { ...i, active: false, conditionCategory: `Inativado: ${reason}` } : i,
        ),
        history: [
          logHist(
            id,
            it.hasAssetNumber,
            'status_change',
            `Item inativado (soft delete). ${reason}`,
          ) as any,
          ...p.history,
        ],
        auditLogs: [auditLog, ...p.auditLogs],
      }
    })
    toast({ title: 'Item inativado' })
  }

  const initiateTransfer = (id: string, toTeamId: string, qty?: number) => {
    setState((p) => {
      const it = p.inventory.find((i) => i.id === id)
      if (!it) return p
      let tId = id
      const nInv = [...p.inventory]
      const fromTeam = p.teams.find((tm) => tm.id === it.teamId)
      const toTeam = p.teams.find((tm) => tm.id === toTeamId)

      if (qty && it.quantity && qty < it.quantity) {
        nInv.find((i) => i.id === id)!.quantity -= qty
        sync('saldo_estoque', { id, quantidade: it.quantity - qty })
        tId = crypto.randomUUID()
        sync('saldo_estoque', {
          id: tId,
          quantidade: qty,
          equipe_id: it.teamId,
          produto_id: it.treeNodeId,
        })
        nInv.push({ ...it, id: tId, quantity: qty })
      }

      const trId = crypto.randomUUID()
      sync('movimento_estoque', {
        id: trId,
        estoque_id: it.hasAssetNumber ? tId : null,
        saldo_estoque_id: it.hasAssetNumber ? null : tId,
        tipo_movimento: 'transferencia',
        quantidade: qty || 1,
        usuario_id: p.currentUser?.id,
        descricao: `Transferência iniciada de ${it.teamId} para ${toTeamId} (pendente)`,
      })

      const auditLog = buildAuditLog({
        user: p.currentUser,
        actionType: 'transferencia',
        description: `Transferência iniciada: de ${fromTeam?.name || '—'} para ${toTeam?.name || '—'} (pendente).`,
        inventoryId: tId,
        teamId: it.teamId,
      })

      return {
        ...p,
        inventory: nInv,
        transfers: [
          {
            id: trId,
            inventoryId: tId,
            fromTeamId: it.teamId,
            toTeamId,
            initiatedBy: p.currentUser?.name || '',
            initiatedAt: new Date().toISOString(),
            status: 'pending',
          },
          ...p.transfers,
        ],
        history: [
          logHist(tId, it.hasAssetNumber, 'transfer', `Transferência iniciada (Pendente)`) as any,
          ...p.history,
        ],
        auditLogs: [auditLog, ...p.auditLogs],
      }
    })
    toast({ title: 'Transferência iniciada' })
  }

  const sendTransfer = (trId: string) => {
    setState((p) => {
      sync('movimento_estoque', { id: trId, descricao: 'Transferência em trânsito' })
      const tr = p.transfers.find((x) => x.id === trId)
      let nHist = p.history
      let nAudit = p.auditLogs
      if (tr) {
        const invIt = p.inventory.find((i) => i.id === tr.inventoryId)
        nHist = [
          logHist(
            tr.inventoryId,
            !!invIt?.hasAssetNumber,
            'transfer',
            'Enviado (Em Trânsito)',
          ) as any,
          ...nHist,
        ]
        nAudit = [
          buildAuditLog({
            user: p.currentUser,
            actionType: 'transferencia',
            description: 'Transferência enviada: item em trânsito.',
            inventoryId: tr.inventoryId,
            teamId: tr.toTeamId,
          }),
          ...nAudit,
        ]
      }
      return {
        ...p,
        transfers: p.transfers.map((t) => (t.id === trId ? { ...t, status: 'in_transit' } : t)),
        history: nHist,
        auditLogs: nAudit,
      }
    })
    toast({ title: 'Transferência enviada' })
  }

  const resolveTransfer = (
    trId: string,
    action: 'accept' | 'reject',
    cond?: Condition,
    notes?: string,
  ) => {
    setState((p) => {
      const tr = p.transfers.find((t) => t.id === trId)
      if (!tr) return p
      const nInv = p.inventory.map((i) =>
        i.id === tr.inventoryId
          ? {
              ...i,
              teamId: action === 'accept' ? tr.toTeamId : i.teamId,
              condition: action === 'accept' && cond ? cond : i.condition,
            }
          : i,
      )
      sync('movimento_estoque', {
        id: trId,
        descricao: action === 'accept' ? 'Transferência concluída' : 'Transferência rejeitada',
        updated_by: p.currentUser?.id,
      })
      const invIt = nInv.find((i) => i.id === tr.inventoryId)
      if (action === 'accept' && invIt) {
        if (invIt.hasAssetNumber) {
          sync('estoque', { id: tr.inventoryId, equipe_id: tr.toTeamId, condicao: cond || 'good' })
        } else {
          sync('saldo_estoque', { id: tr.inventoryId, equipe_id: tr.toTeamId })
        }
      }

      const auditLog = buildAuditLog({
        user: p.currentUser,
        actionType: 'transferencia',
        description:
          action === 'accept'
            ? 'Transferência concluída: item recebido e aceito pela equipe de destino.'
            : `Transferência rejeitada. ${notes || ''}`.trim(),
        inventoryId: tr.inventoryId,
        teamId: tr.toTeamId,
      })

      return {
        ...p,
        inventory: nInv,
        transfers: p.transfers.map((t) =>
          t.id === trId ? { ...t, status: action === 'accept' ? 'completed' : 'rejected' } : t,
        ),
        history: [
          logHist(
            tr.inventoryId,
            !!invIt?.hasAssetNumber,
            'transfer',
            action === 'accept' ? 'Recebido e Aceito' : `Rejeitado: ${notes || ''}`,
          ) as any,
          ...p.history,
        ],
        auditLogs: [auditLog, ...p.auditLogs],
      }
    })
    toast({ title: 'Ação confirmada' })
  }

  const addSupplier = (s: any) => {
    const id = crypto.randomUUID()
    sync('fornecedor', { id, descricao: s.name, email: s.cnpj })
    setState((p) => ({
      ...p,
      suppliers: [...p.suppliers, { id, name: s.name, cnpj: s.cnpj, currentBalance: 0 }],
      auditLogs: [
        buildAuditLog({
          user: p.currentUser,
          actionType: 'criacao',
          description: `Fornecedor "${s.name}" cadastrado.`,
        }),
        ...p.auditLogs,
      ],
    }))
    toast({ title: 'Fornecedor criado' })
  }

  const adjustSupplierBalance = (id: string, amount: number) => {
    setState((p) => {
      const s = p.suppliers.find((x) => x.id === id)
      if (!s) return p
      const newBal = s.currentBalance + amount
      sync('saldo_fornecedor', {
        id: crypto.randomUUID(),
        fornecedor_id: id,
        saldo: newBal,
      })
      return {
        ...p,
        suppliers: p.suppliers.map((x) => (x.id === id ? { ...x, currentBalance: newBal } : x)),
        auditLogs: [
          buildAuditLog({
            user: p.currentUser,
            actionType: 'edicao',
            description: `Saldo do fornecedor "${s.name}" ajustado em R$ ${amount.toFixed(2)}.`,
          }),
          ...p.auditLogs,
        ],
      }
    })
    toast({ title: 'Saldo atualizado' })
  }

  const submitChecklist = (
    teamId: string,
    leaderName: string,
    items: Record<string, any>,
    discrepancies: number,
    totalChecked: number,
  ) => {
    const id = crypto.randomUUID()

    // Save to auditoria
    sync('auditoria', {
      id,
      tabela: 'estoque',
      operacao: 'UPDATE',
      registro_id: teamId,
      dados_novos: { discrepancies, totalChecked, leaderName },
    })

    // Create history logs and update inventory condition based on checklist
    setState((p) => {
      let nInv = [...p.inventory]
      let nHist = [...p.history]
      const team = p.teams.find((tm) => tm.id === teamId)
      const newAuditLogs: AuditLog[] = []

      Object.entries(items).forEach(([invId, st]) => {
        const invIt = nInv.find((i) => i.id === invId)
        if (invIt && st.status !== 'present') {
          // Update condition
          if (st.status === 'damaged') {
            nInv = nInv.map((i) => {
              if (i.id === invId) {
                const newPhotos = st.photoUrl ? [...(i.photos || []), st.photoUrl] : i.photos || []
                return {
                  ...i,
                  condition: 'damaged',
                  conditionCategory: st.notes,
                  photos: newPhotos,
                  damagedDate: new Date().toISOString(),
                  damagedUser: leaderName,
                }
              }
              return i
            })
            if (invIt.hasAssetNumber) {
              sync('estoque', { id: invId, condicao: 'damaged' })
            }
            if (st.photoUrl && invIt.treeNodeId) {
              sync('imagem_produto', {
                id: crypto.randomUUID(),
                produto_id: invIt.treeNodeId,
                url: st.photoUrl,
              })
            }
          } else if (st.status === 'missing') {
            nInv = nInv.map((i) => (i.id === invId ? { ...i, status: 'missing' } : i))
            if (invIt.hasAssetNumber) {
              sync('estoque', { id: invId, status: 'missing' })
            }
          }

          // Log history
          nHist = [
            logHist(
              invId,
              invIt.hasAssetNumber,
              'audit',
              `Auditoria: Item marcado como ${st.status === 'damaged' ? 'Danificado' : 'Extraviado'}. ${st.notes || ''}`,
            ) as any,
            ...nHist,
          ]
          newAuditLogs.push(
            buildAuditLog({
              user: p.currentUser,
              actionType: 'auditoria',
              description:
                `Auditoria: item ${invIt.hasAssetNumber ? `patrimônio ${invIt.assetNumber || invId}` : 'de lote'} marcado como ${st.status === 'damaged' ? 'Danificado' : 'Extraviado'}. ${st.notes || ''}`.trim(),
              inventoryId: invId,
              teamId,
            }),
          )
        } else if (invIt) {
          nHist = [
            logHist(
              invId,
              invIt.hasAssetNumber,
              'audit',
              `Auditoria: Confirmado presente por ${leaderName}`,
            ) as any,
            ...nHist,
          ]
        }
      })

      newAuditLogs.push(
        buildAuditLog({
          user: p.currentUser,
          actionType: 'auditoria',
          description: `Auditoria finalizada na equipe ${team?.name || '—'} por ${leaderName}: ${totalChecked} itens verificados, ${discrepancies} divergência(s).`,
          teamId,
        }),
      )

      return {
        ...p,
        inventory: nInv,
        history: nHist,
        auditLogs: [...newAuditLogs, ...p.auditLogs],
        checklists: [
          ...p.checklists,
          { id, teamId, leaderName, date: new Date().toISOString(), discrepancies, totalChecked },
        ],
      }
    })
    toast({ title: 'Auditoria Salva' })
  }

  const getNodePath = (nodeId: string) => {
    const path: TreeNode[] = []
    let currentId: string | null = nodeId
    while (currentId) {
      const node = state.nodes.find((n) => n.id === currentId)
      if (node) {
        path.unshift(node)
        currentId = node.parentId
      } else break
    }
    return path
  }

  const updateUserRole = async (id: string, role: Role) => {
    setState((p) => ({
      ...p,
      users: p.users.map((u) => (u.id === id ? { ...u, role } : u)),
      auditLogs: [
        buildAuditLog({
          user: p.currentUser,
          actionType: 'edicao',
          description: `Papel do usuário "${p.users.find((u) => u.id === id)?.name || id}" alterado para ${role}.`,
        }),
        ...p.auditLogs,
      ],
    }))
    try {
      const { userService } = await import('@/services/UserService')
      await userService.updateUserRole(id, role)
      toast({ title: 'Atualizado' })
    } catch (e) {
      console.error(e)
    }
  }

  const toggleUserStatus = async (id: string) => {
    let act = true
    setState((p) => {
      act = !p.users.find((u) => u.id === id)?.active
      return {
        ...p,
        users: p.users.map((u) => (u.id === id ? { ...u, active: act } : u)),
        auditLogs: [
          buildAuditLog({
            user: p.currentUser,
            actionType: act ? 'edicao' : 'exclusao',
            description: `Usuário "${p.users.find((u) => u.id === id)?.name || id}" ${act ? 'reativado' : 'desativado'}.`,
          }),
          ...p.auditLogs,
        ],
      }
    })
    try {
      const { userService } = await import('@/services/UserService')
      await userService.toggleUserStatus(id, act)
      toast({ title: 'Atualizado' })
    } catch (e) {
      console.error(e)
    }
  }

  const createFullItemAndAllocate = async (data: {
    departamento: string
    categoria?: string
    tipo?: string
    linha?: string
    marca: string
    produto?: string
    hasAssetNumber: boolean
    qty: number
    price?: number
    teamId: string
    condition?: Condition
    assets?: string[]
    photos?: string[]
  }) => {
    let currentParentId: string | null = null
    let lastNodeId = ''
    const levels = ['departamento', 'categoria', 'tipo', 'linha', 'marca']
    const pathValues = [data.departamento, data.categoria, data.tipo, data.linha, data.marca]
    let newNodes: any[] = []

    let currentNodes = [...state.nodes]
    const parentIds: Record<string, string> = {}

    for (let i = 0; i < levels.length; i++) {
      const val = pathValues[i]
      if (!val) break

      const existing = currentNodes.find(
        (n) =>
          n.name.toLowerCase() === val.toLowerCase() &&
          n.level === levels[i] &&
          n.parentId === currentParentId,
      )

      if (existing) {
        currentParentId = existing.id
        lastNodeId = existing.id
        parentIds[`${levels[i]}_id`] = existing.id
      } else {
        const newNodeId = crypto.randomUUID()
        const isGrouped = !data.hasAssetNumber && (levels[i] === 'linha' || levels[i] === 'marca')
        const newNode = {
          id: newNodeId,
          name: val,
          level: levels[i] as any,
          parentId: currentParentId,
          isGrouped,
        }

        const dbObj: any = { id: newNodeId, descricao: val, ativo: true, ...parentIds }
        sync(levels[i], dbObj)

        newNodes.push(newNode)
        currentNodes.push(newNode)

        currentParentId = newNodeId
        lastNodeId = newNodeId
        parentIds[`${levels[i]}_id`] = newNodeId
      }
    }

    const prodId = crypto.randomUUID()
    sync('produto', {
      id: prodId,
      nome: data.produto || data.marca || 'Item',
      ...parentIds,
      preco_unitario: data.price || 0,
      ativo: true,
    })

    lastNodeId = prodId

    if (newNodes.length > 0) {
      setState((p) => ({ ...p, nodes: [...p.nodes, ...newNodes] }))
    }

    addInventoryItem({
      teamId: data.teamId,
      treeNodeId: lastNodeId,
      condition: data.condition || 'good',
      qty: data.qty,
      price: data.price,
      hasAssetNumber: data.hasAssetNumber,
      assets: data.assets,
      photos: data.photos,
    })
  }

  const updateProfile = async (updates: { name?: string; theme?: string }) => {
    if (!state.currentUser) return
    try {
      await apiFetch(`/usuarios/${state.currentUser.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          nome: updates.name || state.currentUser.name,
          tema: updates.theme || state.currentUser.theme,
        }),
      })

      setState((p) => {
        const nUser = p.currentUser
          ? {
              ...p.currentUser,
              name: updates.name || p.currentUser.name,
              theme: updates.theme || p.currentUser.theme,
            }
          : null

        if (updates.theme && updates.theme !== 'system') {
          document.documentElement.classList.remove('light', 'dark')
          document.documentElement.classList.add(updates.theme)
        } else if (updates.theme === 'system') {
          document.documentElement.classList.remove('light', 'dark')
          const isDark = window.matchMedia('(prefers-color-scheme: dark)').matches
          if (isDark) document.documentElement.classList.add('dark')
        }

        return {
          ...p,
          currentUser: nUser,
          users: p.users.map((u) =>
            u.id === state.currentUser?.id
              ? { ...u, name: updates.name || u.name, theme: updates.theme || u.theme }
              : u,
          ),
        }
      })
      toast({ title: 'Perfil atualizado com sucesso' })
    } catch (e) {
      console.error(e)
      toast({ title: 'Erro ao atualizar perfil', variant: 'destructive' })
    }
  }

  const logout = async () => {
    setState(emptyState)

    await signOut()

    const theme = localStorage.getItem('theme') || localStorage.getItem('vite-ui-theme')
    localStorage.clear()
    sessionStorage.clear()
    if (theme) {
      localStorage.setItem('vite-ui-theme', theme)
      localStorage.setItem('theme', theme)
    }
  }

  /** Ajusta o período do ciclo (apenas Gestor, na tela de configurações). */
  const setAuditPeriodDays = (days: number) => {
    const safe = Number.isFinite(days) && days >= 1 ? Math.floor(days) : DEFAULT_AUDIT_PERIOD_DAYS
    setAuditCyclePersisted((p) => {
      const next = { ...p, periodDays: safe }
      persistAuditCycleState(next)
      return next
    })
    logAudit({
      actionType: 'edicao',
      description: `Período do ciclo de auditoria obrigatória ajustado para ${safe} dias.`,
    })
  }

  /**
   * Conclui a auditoria obrigatória do encarregado: aplica o checklist
   * (regras existentes), registra na trilha e reinicia o ciclo de 15 dias.
   */
  const completeMandatoryAudit = async (
    teamId: string,
    items: Record<string, { status: ToolStatus; notes?: string; photoFile?: File }>,
    signature?: string,
  ) => {
    const at = new Date().toISOString()
    // VALIDAÇÃO DURA (defesa no próprio store, além do bloqueio visual): só
    // finaliza com todos os itens marcados, toda divergência com descrição E
    // foto e assinatura feita. Nada de "falar que fez e não fazer".
    const teamItems = state.inventory.filter((i) => i.teamId === teamId && i.active !== false)
    const labels: Record<string, string> = {}
    teamItems.forEach((item, idx) => {
      labels[item.id] = item.assetNumber || `Item ${idx + 1}`
    })
    const statusView: Record<
      string,
      { status?: AuditItemStatus; notes?: string; hasPhoto?: boolean }
    > = {}
    for (const [invId, st] of Object.entries(items)) {
      statusView[invId] = { status: st.status, notes: st.notes, hasPhoto: !!st.photoFile }
    }
    const problems = auditIssueMessages(collectAuditIssues(labels, statusView, !!signature))
    if (teamItems.some((i) => !statusView[i.id])) {
      problems.push('Há itens ativos da equipe que não foram verificados.')
    }
    if (problems.length) {
      toast({
        title: 'Auditoria incompleta',
        description: `Não é possível finalizar: ${problems.join(' ')}`,
        variant: 'destructive',
      })
      return { ok: false as const, problems }
    }
    // Foto obrigatória para itens faltando/danificados: mesmo fluxo da
    // auditoria de equipe existente (upload antes de aplicar o checklist).
    // Sem backend (modo demo), o upload falha e a foto fica como data URL
    // local — a exigência de foto continua valendo.
    const withPhotos: Record<string, { status: ToolStatus; notes?: string; photoUrl?: string }> = {}
    for (const [invId, st] of Object.entries(items)) {
      let photoUrl: string | undefined
      if (st.photoFile) {
        const url = await uploadPhoto(st.photoFile)
        photoUrl = url || (await fileToDataUrl(st.photoFile)) || undefined
      }
      withPhotos[invId] = { status: st.status, notes: st.notes, photoUrl }
    }
    const snapshotItems: CompletedAuditItem[] = Object.entries(withPhotos).map(
      ([inventoryId, st]) => ({
        inventoryId,
        status: st.status as CompletedAuditItem['status'],
        notes: st.notes,
        photoUrl: st.photoUrl,
      }),
    )
    // Snapshot completo para consulta do Gestor (checklist, fotos e
    // assinatura do encarregado), persistido em localStorage.
    const completedAudit: CompletedAudit = {
      id: crypto.randomUUID(),
      teamId,
      teamName: state.teams.find((t) => t.id === teamId)?.name || 'Equipe',
      leaderName: state.currentUser?.name || 'Encarregado',
      leaderRole: state.currentUser?.role,
      date: at,
      periodDays: auditCyclePersisted.periodDays,
      totalChecked: snapshotItems.length,
      discrepancies: snapshotItems.filter((st) => st.status !== 'present').length,
      items: snapshotItems,
      signature: signature || undefined,
    }
    setState((p) => {
      const nextAudits = mergeCompletedAudits(p.completedAudits, [completedAudit])
      persistCompletedAudits(nextAudits)
      return { ...p, completedAudits: nextAudits }
    })
    submitChecklist(
      teamId,
      state.currentUser?.name || 'Encarregado',
      withPhotos,
      Object.values(withPhotos).filter((st) => st.status !== 'present').length,
      Object.keys(withPhotos).length,
    )
    setAuditCyclePersisted((p) => {
      const next = { ...p, lastAuditByTeam: { ...p.lastAuditByTeam, [teamId]: at } }
      persistAuditCycleState(next)
      return next
    })
    // Auditoria concluída: o rascunho em andamento deixa de existir.
    setAuditDrafts((p) => {
      const next = p.filter((d) => d.teamId !== teamId)
      persistAuditDrafts(next)
      return next
    })
    return { ok: true, problems: [] as string[] }
  }

  /**
   * Salva/atualiza o rascunho da auditoria obrigatória em andamento (por
   * equipe). Persiste em localStorage no padrão do projeto (sem banco).
   */
  const saveAuditDraft = (draft: AuditDraft) => {
    setAuditDrafts((p) => {
      const next = [draft, ...p.filter((d) => d.teamId !== draft.teamId)]
      persistAuditDrafts(next)
      return next
    })
  }

  /** Ajusta a política de retenção de imagens (apenas Gestor, /configuracoes). */
  const setImageRetention = (policy: ImageRetentionPolicy) => {
    const months = Math.min(
      MAX_RETENTION_MONTHS,
      Math.max(
        MIN_RETENTION_MONTHS,
        Math.floor(policy.retentionMonths) || DEFAULT_IMAGE_RETENTION.retentionMonths,
      ),
    )
    const next: ImageRetentionPolicy = { enabled: !!policy.enabled, retentionMonths: months }
    setImageRetentionState(next)
    persistImageRetentionPolicy(next)
    logAudit({
      actionType: 'retencao',
      description: next.enabled
        ? `Política de retenção de imagens ativada: imagens de auditorias concluídas apagadas após ${next.retentionMonths} mês(es).`
        : 'Política de retenção de imagens desativada: o histórico completo de fotos será mantido.',
    })
  }

  const val = useMemo(
    () => ({
      ...state,
      kpis,
      isStoreLoading,
      teamAuditCycles,
      mandatoryAuditTeamId,
      auditDrafts,
      saveAuditDraft,
      setAuditPeriodDays,
      completeMandatoryAudit,
      auditPeriodDays: auditCyclePersisted.periodDays,
      imageRetention,
      setImageRetention,
      addNode,
      addInventoryItem,
      updateInventoryItem,
      adjustGroupedItem,
      softDeleteItem,
      initiateTransfer,
      sendTransfer,
      resolveTransfer,
      updateUserRole,
      toggleUserStatus,
      getNodePath,
      addSupplier,
      adjustSupplierBalance,
      submitChecklist,
      createFullItemAndAllocate,
      updateProfile,
      logout,
      logLogin,
      logAudit,
      appendAuditLogs,
    }),
    [state, kpis, isStoreLoading, imageRetention, teamAuditCycles, auditDrafts],
  )
  return <AppContext.Provider value={val}>{children}</AppContext.Provider>
}

export const useAppStore = () => {
  const ctx = useContext(AppContext)
  if (!ctx) throw new Error('useAppStore failed')
  return ctx
}
