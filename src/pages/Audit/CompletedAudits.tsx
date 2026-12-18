import { useMemo, useState, useEffect } from 'react'
import { useAppStore } from '@/store/AppStore'
import { CompletedAudit } from '@/types'
import { CompletedAuditDetailDialog } from '@/components/CompletedAuditDetailDialog'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Eye,
  FileSignature,
  Image,
  ImageOff,
  Search,
} from 'lucide-react'
import { RETENTION_REMOVAL_NOTE } from '@/lib/imageRetention'

/**
 * Auditorias obrigatórias concluídas pelas equipes: lista com equipe,
 * encarregado, data e resultado; abre o checklist completo (fotos e
 * assinatura) ao clicar em "Ver auditoria".
 */
export default function CompletedAuditsPage() {
  useEffect(() => {
    document.title = 'Auditorias Concluídas | Estoque.Pro'
  }, [])

  const { completedAudits, teams, users } = useAppStore() as any

  const [search, setSearch] = useState('')
  const [teamFilter, setTeamFilter] = useState('todos')
  const [resultFilter, setResultFilter] = useState('todos')
  const [selected, setSelected] = useState<CompletedAudit | null>(null)
  const [detailOpen, setDetailOpen] = useState(false)

  const openDetail = (audit: CompletedAudit) => {
    setSelected(audit)
    setDetailOpen(true)
  }

  const list = useMemo(() => {
    const all: CompletedAudit[] = [...(completedAudits || [])]
    const term = search.trim().toLowerCase()
    return all
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
      .filter((a) => {
        if (teamFilter !== 'todos' && a.teamId !== teamFilter) return false
        if (resultFilter === 'divergencias' && a.discrepancies === 0) return false
        if (resultFilter === 'conforme' && a.discrepancies > 0) return false
        if (term) {
          const haystack = [a.teamName, a.leaderName, a.leaderRole]
            .filter(Boolean)
            .join(' ')
            .toLowerCase()
          if (!haystack.includes(term)) return false
        }
        return true
      })
  }, [completedAudits, search, teamFilter, resultFilter])

  const teamOptions = useMemo(() => {
    const byId = new Map<string, string>()
    ;(teams || []).forEach((t: any) => byId.set(t.id, t.name))
    ;(completedAudits || []).forEach((a: CompletedAudit) => {
      if (!byId.has(a.teamId)) byId.set(a.teamId, a.teamName)
    })
    return Array.from(byId.entries())
  }, [teams, completedAudits])

  const photoCount = (a: CompletedAudit) => (a.items || []).filter((st) => st.photoUrl).length

  const roleOf = (a: CompletedAudit) =>
    a.leaderRole || users?.find((u: any) => u.name === a.leaderName)?.role || 'Encarregado'

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Auditorias Concluídas</h1>
        <p className="text-muted-foreground">
          Auditorias obrigatórias finalizadas pelas equipes: checklist verificado, fotos dos itens
          divergentes e assinatura digital do encarregado responsável.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ClipboardList className="h-5 w-5 text-primary" aria-hidden="true" /> Filtros
          </CardTitle>
          <CardDescription>
            Busque por equipe ou encarregado e filtre pelo resultado.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="ca-busca">Busca</Label>
            <div className="relative">
              <Search
                className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                id="ca-busca"
                className="pl-9"
                placeholder="Equipe ou encarregado..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ca-equipe">Equipe</Label>
            <Select value={teamFilter} onValueChange={setTeamFilter}>
              <SelectTrigger id="ca-equipe">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todas as equipes</SelectItem>
                {teamOptions.map(([id, name]) => (
                  <SelectItem key={id} value={id}>
                    {name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="ca-resultado">Resultado</Label>
            <Select value={resultFilter} onValueChange={setResultFilter}>
              <SelectTrigger id="ca-resultado">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="todos">Todos os resultados</SelectItem>
                <SelectItem value="conforme">Sem divergências</SelectItem>
                <SelectItem value="divergencias">Com divergências</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>
            Auditorias{' '}
            <Badge variant="secondary" aria-live="polite">
              {list.length}
            </Badge>
          </CardTitle>
          <CardDescription>
            Mais recentes primeiro. Clique em "Ver auditoria" para o checklist completo.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {list.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Nenhuma auditoria concluída encontrada com os filtros atuais.
            </p>
          ) : (
            <div className="space-y-3">
              {list.map((a) => {
                const divergences = (a.items || []).filter((st) => st.status !== 'present')
                const missing = divergences.filter((st) => st.status === 'missing').length
                const damaged = divergences.filter((st) => st.status === 'damaged').length
                const photos = photoCount(a)
                const imagesRemoved = divergences.length > 0 && photos === 0
                return (
                  <div
                    key={a.id}
                    className="flex flex-col gap-3 rounded-lg border p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 space-y-1.5">
                      <div className="flex items-center gap-2 flex-wrap">
                        <Badge
                          className={
                            a.discrepancies === 0
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-400 border-transparent'
                              : 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-400 border-transparent'
                          }
                        >
                          {a.discrepancies === 0 ? 'Conforme' : `${a.discrepancies} divergência(s)`}
                        </Badge>
                        <span className="text-sm font-medium">{a.teamName}</span>
                        <span className="text-xs text-muted-foreground">
                          {new Date(a.date).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      <p className="text-xs text-muted-foreground">
                        Encarregado:{' '}
                        <span className="font-medium text-foreground">{a.leaderName}</span> (
                        {roleOf(a)}) • {a.totalChecked} itens verificados
                        {missing > 0 ? ` • ${missing} faltando` : ''}
                        {damaged > 0 ? ` • ${damaged} danificado(s)` : ''}
                      </p>
                      <div className="flex items-center gap-3 text-xs text-muted-foreground">
                        <span className="flex items-center gap-1">
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          {divergences.length} divergente(s)
                        </span>
                        {imagesRemoved ? (
                          <span
                            className="flex items-center gap-1 text-amber-600 dark:text-amber-400"
                            title={RETENTION_REMOVAL_NOTE}
                          >
                            <ImageOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                            Imagens removidas por retenção
                          </span>
                        ) : (
                          <span className="flex items-center gap-1">
                            <Image className="h-3.5 w-3.5" aria-hidden="true" />
                            {photos} foto(s)
                          </span>
                        )}
                        <span className="flex items-center gap-1">
                          <FileSignature className="h-3.5 w-3.5" aria-hidden="true" />
                          {a.signature ? 'Assinada' : 'Sem assinatura'}
                        </span>
                      </div>
                    </div>
                    <Button variant="outline" size="sm" onClick={() => openDetail(a)}>
                      <Eye className="h-4 w-4 mr-2" aria-hidden="true" />
                      Ver auditoria
                    </Button>
                  </div>
                )
              })}
            </div>
          )}
        </CardContent>
      </Card>

      <CompletedAuditDetailDialog audit={selected} open={detailOpen} onOpenChange={setDetailOpen} />
    </div>
  )
}
