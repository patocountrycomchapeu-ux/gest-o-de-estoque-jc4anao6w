import { format } from 'date-fns'
import { InventoryItem, Team, ToolStatus, TreeLevel, TreeNode } from '@/types'
import { STATUS_LABELS } from '@/pages/Dashboard/StatusChart'

const CONDITION_LABELS: Record<InventoryItem['condition'], string> = {
  good: 'Bom estado',
  damaged: 'Danificado',
  repair: 'Para reparo',
}

const TREE_LEVELS: TreeLevel[] = ['departamento', 'categoria', 'tipo', 'linha', 'marca', 'produto']

const HEADERS = [
  'Patrimônio',
  'Tipo de controle',
  'Departamento',
  'Categoria',
  'Tipo',
  'Linha',
  'Marca',
  'Produto',
  'Equipe',
  'Status',
  'Condição',
  'Quantidade',
  'Valor unitário',
  'Valor total',
]

const money = (v: number) =>
  new Intl.NumberFormat('pt-BR', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    useGrouping: false,
  }).format(v)

// Escapa um campo CSV: aspas duplicadas e campo entre aspas (separador ';' para o Excel pt-BR).
const csvField = (value: string | number) => `"${String(value).replace(/"/g, '""')}"`

/** Caminho na árvore mercadológica do item, indexado pelo nível. */
function treePath(nodes: TreeNode[], treeNodeId: string): Partial<Record<TreeLevel, string>> {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const path: Partial<Record<TreeLevel, string>> = {}
  let current = byId.get(treeNodeId)
  const guard = new Set<string>()
  while (current && !guard.has(current.id)) {
    guard.add(current.id)
    path[current.level] = current.name
    current = current.parentId ? byId.get(current.parentId) : undefined
  }
  return path
}

/**
 * Gera o CSV do estoque ativo. Itens inativos (soft delete) ficam de fora;
 * itens agrupados (lote) saem com a quantidade real.
 */
export function buildInventoryReportCsv(
  inventory: InventoryItem[],
  nodes: TreeNode[],
  teams: Team[],
): { csv: string; rowCount: number } {
  const teamName = new Map(teams.map((t) => [t.id, t.name]))
  const activeItems = inventory.filter((item) => item.active !== false)

  const rows = activeItems.map((item) => {
    const path = treePath(nodes, item.treeNodeId)
    const qty = item.quantity || 1
    const unit = item.price || 0
    return [
      item.hasAssetNumber ? item.assetNumber || '' : '',
      item.hasAssetNumber ? 'Patrimônio' : 'Agrupado',
      ...TREE_LEVELS.map((level) => path[level] ?? '-'),
      teamName.get(item.teamId) ?? '-',
      STATUS_LABELS[item.status as ToolStatus] ?? item.status,
      CONDITION_LABELS[item.condition] ?? item.condition,
      qty,
      money(unit),
      money(unit * qty),
    ]
  })

  const lines = [HEADERS, ...rows].map((row) => row.map(csvField).join(';'))
  return { csv: lines.join('\r\n'), rowCount: rows.length }
}

/** Dispara o download do CSV com BOM UTF-8 (acentos corretos no Excel). */
export function downloadInventoryReport(csv: string, date = new Date()) {
  const blob = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `relatorio-estoque-${format(date, 'yyyy-MM-dd')}.csv`
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
