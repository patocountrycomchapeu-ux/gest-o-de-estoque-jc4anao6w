import { useMemo, useState, useEffect } from 'react'
import { useAppStore } from '@/store/AppStore'
import { AUDIT_ACTION_LABELS } from '@/lib/audit'
import { AuditActionBadge } from '@/components/AuditActionBadge'
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Badge } from '@/components/ui/badge'
import { ScrollArea } from '@/components/ui/scroll-area'
import { Search, ShieldCheck } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function AuditHistoryPage() {
  useEffect(() => {
    document.title = 'Histórico de Auditoria | Estoque.Pro'
  }, [])

  const { auditLogs, inventory, teams, users } = useAppStore() as any

  const [search, setSearch] = useState('')
  const [actionType, setActionType] = useState<string>('todos')
  const [userFilter, setUserFilter] = useState<string>('todos')
  const [fromDate, setFromDate] = useState('')
  const [toDate, setToDate] = useState('')

  const teamName = (id?: string) => teams.find((t: any) => t.id === id)?.name
  const itemLabel = (id?: string) => {
    const it = inventory.find((i: any) => i.id === id)
    if (!it) return undefined
    return it.hasAssetNumber ? `Patrimônio ${it.assetNumber}` : 'Lote de material'
  }

  const logs = useMemo(() => {
    const term = search.trim().toLowerCase()
    return [...(auditLogs as any[])]
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((l) => {
        if (actionType !== 'todos' && l.actionType !== actionType) return false
        if (userFilter !== 'todos' && l.userName !== userFilter) return false
        if (fromDate && new Date(l.date) < new Date(`${fromDate}T00:00:00`)) return false
        if (toDate && new Date(l.date) > new Date(`${toDate}T23:59:59`)) return false
        if (term) {
          const haystack = [
            l.description,
            l.userName,
            l.userRole,
            itemLabel(l.inventoryId),
            teamName(l.teamId),
          ]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!haystack.includes(term)) return false
        }
        return true
      })
  }, [auditLogs, search, actionType, userFilter, fromDate, toDate, inventory, teams])

  const knownUsers = useMemo(() => {
    const set = new Set<string>()
    ;(auditLogs as any[]).forEach((l) => l.userName && set.add(l.userName))
    ;(users as any[]).forEach((u) => u.name && set.add(u.name))
    return Array.from(set).sort((a, b) => a.localeCompare(b))
  }, [auditLogs, users])

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Histórico de Auditoria</h1>
        <p className="text-muted-foreground">
          Registro cronológico das ações realizadas no sistema. Nada é apagado: os registros de
          itens e equipes inativados continuam visíveis.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" aria-hidden="true" /> Filtros
          </CardTitle>
          <CardDescription>
            Filtre por tipo de ação, período, usuário ou busque por item/equipe.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="space-y-2">
            <Label htmlFor="audit-busca">Busca</Label>
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="audit-busca"
                className="pl-9"
                placeholder="Usuário, item ou descrição..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="audit-tipo">Tipo de ação</Label>
            <Select value={actionType} onValueChange={setActionType}>
              <SelectTrigger id="audit-tipo">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os tipos</SelectItem>
                {(Object.keys(AUDIT_ACTION_LABELS) as Array<keyof typeof AUDIT_ACTION_LABELS>).map(
                  (t) => (
                    <SelectItem key={t} value={t}>
                      {AUDIT_ACTION_LABELS[t]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="audit-usuario">Usuário</Label>
            <Select value={userFilter} onValueChange={setUserFilter}>
              <SelectTrigger id="audit-usuario">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os usuários</SelectItem>
                {knownUsers.map((u) => (
                  <SelectItem key={u} value={u}>
                    {u}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-2">
              <Label htmlFor="audit-de">De</Label>
              <Input
                id="audit-de"
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="audit-ate">Até</Label>
              <Input
                id="audit-ate"
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
              />
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Registros{' '}
            <Badge variant="secondary" aria-live="polite">
              {logs.length}
            </Badge>
          </CardTitle>
          <CardDescription>Mais recentes primeiro</CardDescription>
        </CardHeader>
        <CardContent>
          {logs.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhum registro de auditoria encontrado com os filtros atuais.
            </p>
          ) : (
            <ScrollArea className="h-[520px] pr-4">
              <ol role="list" className="space-y-3">
                {logs.map((l: any) => (
                  <li
                    key={l.id}
                    className={cn(
                      'flex flex-col gap-1 rounded-lg border p-3 sm:flex-row sm:items-start sm:gap-3',
                    )}
                  >
                    <div className="flex items-start gap-3 sm:w-64 sm:shrink-0">
                      <AuditActionBadge type={l.actionType} />
                      <div className="text-xs text-muted-foreground mt-1">
                        {new Date(l.date).toLocaleString('pt-BR')}
                      </div>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm">{l.description}</p>
                      <p className="text-xs text-muted-foreground mt-1">
                        Por <span className="font-medium text-foreground">{l.userName}</span>
                        {l.userRole ? ` (${l.userRole})` : ''}
                        {itemLabel(l.inventoryId) ? ` • ${itemLabel(l.inventoryId)}` : ''}
                        {teamName(l.teamId) ? ` • ${teamName(l.teamId)}` : ''}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </ScrollArea>
          )}
        </CardContent>
      </Card>
    </div>
  )
}
