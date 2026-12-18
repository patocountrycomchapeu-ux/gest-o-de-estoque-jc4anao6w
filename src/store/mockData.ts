import { AppState, User, RepairSupplier, AuditLog, CompletedAudit } from '@/types'

const initialUsers: User[] = [
  {
    id: 'u1',
    name: 'Administrador Master',
    email: 'admin@estoque.pro',
    role: 'Gestor',
    active: true,
  },
  {
    id: 'u2',
    name: 'Carlos (Líder Tacha 1)',
    email: 'carlos@estoque.pro',
    role: 'Encarregado',
    teamId: 't1',
    active: true,
  },
  {
    id: 'u3',
    name: 'João (Operador Tacha 1)',
    email: 'joao@estoque.pro',
    role: 'Analista',
    teamId: 't1',
    active: true,
  },
  {
    id: 'u4',
    name: 'Ana (Líder Alpha)',
    email: 'ana@estoque.pro',
    role: 'Encarregado Gestor',
    teamId: 't2',
    active: true,
  },
  {
    id: 'u5',
    name: 'Visitante (Consulta)',
    email: 'visitante@estoque.pro',
    role: 'Visualizador',
    active: true,
  },
]

const initialNodes = [
  { id: 'd1', name: 'Ferramentas Elétricas', level: 'departamento', parentId: null },
  { id: 'd2', name: 'Ferramentas Manuais', level: 'departamento', parentId: null },
  { id: 'c1', name: 'Furadeiras e Parafusadeiras', level: 'categoria', parentId: 'd1' },
  { id: 'c2', name: 'Chaves', level: 'categoria', parentId: 'd2' },
  { id: 'c3', name: 'Sinalização', level: 'categoria', parentId: 'd2' },
  { id: 'tp1', name: 'Bateria', level: 'tipo', parentId: 'c1' },
  { id: 'tp2', name: 'Phillips', level: 'tipo', parentId: 'c2' },
  { id: 'tp3', name: 'Cone', level: 'tipo', parentId: 'c3' },
  { id: 'ln1', name: 'Impacto 12V', level: 'linha', parentId: 'tp1' },
  { id: 'ln2', name: 'Manual', level: 'linha', parentId: 'tp2' },
  { id: 'ln3', name: 'Plástico', level: 'linha', parentId: 'tp3' },
  { id: 'm1', name: 'Makita', level: 'marca', parentId: 'ln1' },
  { id: 'm3', name: 'Tramontina', level: 'marca', parentId: 'ln2' },
  { id: 'm4', name: 'Plastcor', level: 'marca', parentId: 'ln3', isGrouped: true },
] as const

const initialTeams = [
  { id: 't1', name: 'Equipe Tacha 1', description: 'Manutenção Externa', location: 'Setor Norte' },
  { id: 't2', name: 'Equipe Alpha', description: 'Reparos Rápidos', location: 'Setor Sul' },
] as const

const initialSuppliers: RepairSupplier[] = [
  {
    id: 's1',
    name: 'Assistência Técnica Oficial',
    cnpj: '12.345.678/0001-90',
    currentBalance: 5000,
  },
  { id: 's2', name: 'Reparos Express', cnpj: '98.765.432/0001-10', currentBalance: 2500 },
]

const initialInventory = [
  {
    id: 'inv1',
    hasAssetNumber: true,
    assetNumber: 'PAT-10001',
    teamId: 't1',
    treeNodeId: 'm1',
    condition: 'good',
    status: 'present',
    photos: [
      'https://img.usecurling.com/p/400/400?q=drill&seed=1',
      'https://img.usecurling.com/p/400/400?q=drill&seed=2',
    ],
    lastUpdated: new Date().toISOString(),
    price: 450.0,
    quantity: 1,
  },
  {
    id: 'inv2',
    hasAssetNumber: true,
    assetNumber: 'PAT-10002',
    teamId: 't1',
    treeNodeId: 'm3',
    condition: 'damaged',
    status: 'borrowed',
    borrowedTo: 'Equipe Beta',
    photos: ['https://img.usecurling.com/p/400/400?q=screwdriver'],
    lastUpdated: new Date().toISOString(),
    price: 85.5,
    damagedDate: new Date(Date.now() - 43200000).toISOString(),
    damagedUser: 'Carlos (Líder Tacha 1)',
    quantity: 1,
    conditionCategory: 'Danificado com chance de reparo',
  },
  {
    id: 'inv3',
    hasAssetNumber: false,
    teamId: 't2',
    treeNodeId: 'm1',
    condition: 'good',
    status: 'present',
    photos: ['https://img.usecurling.com/p/400/400?q=power%20tool'],
    lastUpdated: new Date().toISOString(),
    price: 320.0,
    quantity: 1,
  },
  {
    id: 'inv4',
    hasAssetNumber: true,
    assetNumber: 'PAT-10004',
    teamId: 't2',
    treeNodeId: 'm1',
    condition: 'repair',
    status: 'in_maintenance',
    photos: ['https://img.usecurling.com/p/400/400?q=tool%20repair&seed=5'],
    lastUpdated: new Date().toISOString(),
    price: 520.0,
    repairCost: 150.0,
    supplierId: 's1',
    repairLocation: 'Assistência Técnica Oficial',
    repairDescription: 'Troca de escovas e lubrificação do motor',
    repairUser: 'Ana (Líder Alpha)',
    repairDate: new Date(Date.now() - 86400000).toISOString(),
    quantity: 1,
    repairSent: true,
    expectedReturnDate: new Date(Date.now() + 86400000 * 5).toISOString(),
    conditionCategory: 'Itens com reparo alto',
  },
  {
    id: 'inv5',
    hasAssetNumber: false,
    teamId: 't1',
    treeNodeId: 'm4',
    condition: 'good',
    status: 'present',
    photos: [],
    lastUpdated: new Date().toISOString(),
    price: 45.0,
    quantity: 230,
  },
] as const

const initialAuditLogs: AuditLog[] = [
  {
    id: 'al1',
    actionType: 'criacao',
    userName: 'Administrador Master',
    userRole: 'Gestor',
    date: new Date(Date.now() - 86400000 * 7).toISOString(),
    description: 'Item "Makita Impacto 12V" (PAT-10001) cadastrado e alocado na Equipe Tacha 1.',
    inventoryId: 'inv1',
    teamId: 't1',
  },
  {
    id: 'al2',
    actionType: 'movimentacao',
    userName: 'Carlos (Líder Tacha 1)',
    userRole: 'Encarregado',
    date: new Date(Date.now() - 86400000 * 5).toISOString(),
    description: 'Lote de sinalização (230 un.) alocado na Equipe Tacha 1.',
    inventoryId: 'inv5',
    teamId: 't1',
  },
  {
    id: 'al3',
    actionType: 'transferencia',
    userName: 'Ana (Líder Alpha)',
    userRole: 'Encarregado Gestor',
    date: new Date(Date.now() - 86400000 * 3).toISOString(),
    description: 'Transferência da Equipe Alpha para a Equipe Tacha 1 iniciada (pendente).',
    inventoryId: 'inv3',
    teamId: 't2',
  },
  {
    id: 'al4',
    actionType: 'reparo',
    userName: 'Ana (Líder Alpha)',
    userRole: 'Encarregado Gestor',
    date: new Date(Date.now() - 86400000).toISOString(),
    description:
      'Item PAT-10004 enviado para reparo na Assistência Técnica Oficial (custo R$ 150,00).',
    inventoryId: 'inv4',
    teamId: 't2',
  },
  {
    id: 'al5',
    actionType: 'edicao',
    userName: 'Carlos (Líder Tacha 1)',
    userRole: 'Encarregado',
    date: new Date(Date.now() - 43200000).toISOString(),
    description:
      'Item PAT-10002 atualizado: condição alterada para Danificado. Motivo: ponta gasta pelo uso.',
    inventoryId: 'inv2',
    teamId: 't1',
  },
  {
    id: 'al6',
    actionType: 'auditoria',
    userName: 'Carlos (Líder Tacha 1)',
    userRole: 'Encarregado',
    date: new Date(Date.now() - 7200000).toISOString(),
    description: 'Auditoria finalizada na Equipe Tacha 1: 12 itens verificados, 1 divergência.',
    teamId: 't1',
  },
  {
    id: 'al7',
    actionType: 'login',
    userName: 'Administrador Master',
    userRole: 'Gestor',
    date: new Date(Date.now() - 3600000).toISOString(),
    description: 'Sessão iniciada no sistema.',
  },
]

/**
 * Seed de auditoria obrigatória já concluída (Equipe Tacha 1): permite ao
 * Gestor visualizar o fluxo completo (checklist, fotos e assinatura) sem
 * precisar primeiro logar como Carlos. Assinatura fake em SVG data URL —
 * nenhum dado real do usuário.
 */
const seededSignature =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="150"><rect width="400" height="150" fill="white"/><path d="M40 110 C 80 30, 110 130, 150 70 S 220 100, 260 60 S 330 110, 365 80" stroke="#111827" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>`,
  )

const seededCompletedAudits: CompletedAudit[] = [
  {
    id: 'ca-seed-1',
    teamId: 't1',
    teamName: 'Equipe Tacha 1',
    leaderName: 'Carlos (Líder Tacha 1)',
    leaderRole: 'Encarregado',
    date: new Date(Date.now() - 7200000).toISOString(),
    periodDays: 15,
    totalChecked: 3,
    discrepancies: 1,
    items: [
      { inventoryId: 'inv1', status: 'present' },
      {
        inventoryId: 'inv2',
        status: 'damaged',
        notes: 'Ponta gasta pelo uso em superfícies duras — cabeça danificada.',
        photoUrl: 'https://img.usecurling.com/p/400/400?q=screwdriver&seed=9',
      },
      { inventoryId: 'inv5', status: 'present' },
    ],
    signature: seededSignature,
  },
]

export const initialData: AppState = {
  users: initialUsers,
  currentUser: null,
  nodes: [...initialNodes] as any,
  teams: [...initialTeams],
  inventory: [...initialInventory] as any,
  transfers: [
    {
      id: 'tr1',
      inventoryId: 'inv3',
      fromTeamId: 't2',
      toTeamId: 't1',
      initiatedBy: 'Ana (Líder Alpha)',
      initiatedAt: new Date().toISOString(),
      status: 'pending',
    },
  ],
  activities: [],
  history: [
    {
      id: 'h1',
      inventoryId: 'inv1',
      date: new Date(Date.now() - 86400000).toISOString(),
      type: 'allocation',
      description: 'Alocado inicialmente para a Equipe Tacha 1.',
      user: 'Sistema',
    },
    {
      id: 'h2',
      inventoryId: 'inv2',
      date: new Date(Date.now() - 43200000).toISOString(),
      type: 'status_change',
      description:
        'Condição alterada para damaged. Motivo: Ponta gasta pelo uso em superfícies duras.',
      user: 'Carlos (Líder Tacha 1)',
    },
    {
      id: 'h3',
      inventoryId: 'inv4',
      date: new Date(Date.now() - 86400000).toISOString(),
      type: 'status_change',
      description:
        'Condição alterada para repair. Local: Assistência Técnica Oficial. Custo: R$150.',
      user: 'Ana (Líder Alpha)',
    },
    {
      id: 'h4',
      inventoryId: 'inv5',
      date: new Date(Date.now() - 86400000).toISOString(),
      type: 'allocation',
      description: 'Alocado lote inicial de sinalização.',
      user: 'Sistema',
    },
  ],
  checklists: [],
  suppliers: initialSuppliers,
  auditLogs: initialAuditLogs,
  completedAudits: seededCompletedAudits,
}
