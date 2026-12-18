import { useState, useEffect } from 'react'
import { useAppStore } from '@/store/AppStore'
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useTheme } from 'next-themes'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Role } from '@/types'
import { canManageUsers } from '@/lib/permissions'
import {
  ImageRetentionPolicy,
  MAX_RETENTION_MONTHS,
  MIN_RETENTION_MONTHS,
} from '@/lib/imageRetention'
import { ImageOff, Server, ShieldCheck } from 'lucide-react'
import { Navigate } from 'react-router-dom'
import { apiFetch } from '@/lib/api'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { toast } from 'sonner'
import { format } from 'date-fns'

export default function ConfigPage() {
  const {
    users,
    currentUser,
    toggleUserStatus,
    updateUserRole,
    updateProfile,
    teamAuditCycles,
    teams,
    setAuditPeriodDays,
    auditPeriodDays,
    imageRetention,
    setImageRetention,
  } = useAppStore()
  const { theme, setTheme } = useTheme()
  const [inviteEmail, setInviteEmail] = useState('')
  const [inviteName, setInviteName] = useState('')
  const [inviteRole, setInviteRole] = useState<string>('Visualizador')
  const [isInviting, setIsInviting] = useState(false)
  const [logs, setLogs] = useState<any[]>([])
  const [isLoadingLogs, setIsLoadingLogs] = useState(false)
  const [periodDraft, setPeriodDraft] = useState<number>(auditPeriodDays)
  const [retentionDraft, setRetentionDraft] = useState<ImageRetentionPolicy>(imageRetention)

  useEffect(() => {
    setRetentionDraft(imageRetention)
  }, [imageRetention])

  // Seção restrita ao papel Gestor (a página já exige Gestor/Gerente).
  const isGestorRole = currentUser?.role === 'Gestor'

  const fetchLogs = async () => {
    setIsLoadingLogs(true)
    try {
      const data = await apiFetch('/logs-acesso')
      setLogs(Array.isArray(data) ? data : [])
    } catch (err) {
      console.error('Failed to fetch logs:', err)
      setLogs([])
    }
    setIsLoadingLogs(false)
  }

  useEffect(() => {
    if (canManageUsers(currentUser)) fetchLogs()
  }, [currentUser])

  if (!canManageUsers(currentUser)) return <Navigate to="/" replace />

  const handleThemeChange = async (c: boolean) => {
    const t = c ? 'dark' : 'light'
    setTheme(t)
    if (currentUser) await updateProfile({ theme: t })
  }

  const handleInvite = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!inviteEmail || !inviteName) return toast.error('Preencha os campos obrigatórios')
    setIsInviting(true)
    try {
      await apiFetch('/auth/invite', {
        method: 'POST',
        body: JSON.stringify({ email: inviteEmail, name: inviteName, role: inviteRole }),
      })
      toast.success('Convite enviado com sucesso!')
      setInviteEmail('')
      setInviteName('')
    } catch (err: any) {
      toast.error('Erro ao enviar convite: ' + err.message)
    } finally {
      setIsInviting(false)
    }
  }

  const getUserInfo = (userId: string | null) => {
    if (!userId) return { nome: 'Desconhecido', email: 'N/A' }
    const u = users.find((u: any) => u.id === userId)
    return u ? { nome: u.name, email: u.email } : { nome: 'Desconhecido', email: 'N/A' }
  }

  return (
    <div className="space-y-6 animate-fade-in">
      <div>
        <h2 className="text-2xl font-bold tracking-tight">Painel de Configuração</h2>
        <p className="text-muted-foreground">
          Gerencie acessos de usuários, auditoria e preferências do sistema.
        </p>
      </div>

      <Tabs defaultValue="usuarios" className="w-full">
        <TabsList className="mb-4 flex flex-wrap h-auto gap-1">
          <TabsTrigger value="usuarios">Gestão de Usuários</TabsTrigger>
          <TabsTrigger value="convites">Convites</TabsTrigger>
          <TabsTrigger value="logs">Logs de Acesso</TabsTrigger>
          <TabsTrigger value="auditoria-ciclo">Auditoria Obrigatória</TabsTrigger>
          {isGestorRole && <TabsTrigger value="retencao-imagens">Retenção de Imagens</TabsTrigger>}
          <TabsTrigger value="preferencias">Preferências</TabsTrigger>
        </TabsList>

        <TabsContent value="usuarios" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Gestão de Usuários</CardTitle>
              <CardDescription>
                Ative, inative ou altere o papel de cada usuário no sistema.
              </CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Nome / Email</TableHead>
                    <TableHead>Papel (Role)</TableHead>
                    <TableHead className="w-[150px]">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {users.map((u: any) => (
                    <TableRow key={u.id}>
                      <TableCell>
                        <div className="font-medium text-sm">{u.name}</div>
                        <div className="text-xs text-muted-foreground">{u.email}</div>
                      </TableCell>
                      <TableCell>
                        <Select
                          value={u.role}
                          onValueChange={(v) => updateUserRole(u.id, v as Role)}
                          disabled={u.id === currentUser?.id}
                        >
                          <SelectTrigger className="w-[180px] h-8 text-xs">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="Gestor">Gestor</SelectItem>
                            <SelectItem value="Gerente">Gerente</SelectItem>
                            <SelectItem value="Supervisor">Supervisor</SelectItem>
                            <SelectItem value="Encarregado Gestor">Encarregado Gestor</SelectItem>
                            <SelectItem value="Encarregado">Encarregado</SelectItem>
                            <SelectItem value="Analista">Analista</SelectItem>
                            <SelectItem value="Membro Comum">Membro Comum</SelectItem>
                            <SelectItem value="Visualizador">Visualizador</SelectItem>
                          </SelectContent>
                        </Select>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={u.active}
                            onCheckedChange={() => toggleUserStatus(u.id)}
                            disabled={u.id === currentUser?.id}
                          />
                          <span
                            className={`text-xs font-medium ${u.active ? 'text-emerald-600' : 'text-muted-foreground'}`}
                          >
                            {u.active ? 'Ativo' : 'Inativo'}
                          </span>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="convites">
          <Card>
            <CardHeader>
              <CardTitle>Convidar Usuário</CardTitle>
              <CardDescription>
                Envie um e-mail de convite para que novos membros acessem o sistema.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleInvite} className="space-y-4 max-w-sm">
                <div className="space-y-2">
                  <label className="text-sm font-medium">Nome Completo</label>
                  <Input
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    placeholder="João Silva"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">E-mail</label>
                  <Input
                    type="email"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                    placeholder="joao@empresa.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium">Perfil de Acesso</label>
                  <Select value={inviteRole} onValueChange={setInviteRole}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Gestor">Gestor</SelectItem>
                      <SelectItem value="Gerente">Gerente</SelectItem>
                      <SelectItem value="Supervisor">Supervisor</SelectItem>
                      <SelectItem value="Encarregado Gestor">Encarregado Gestor</SelectItem>
                      <SelectItem value="Encarregado">Encarregado</SelectItem>
                      <SelectItem value="Analista">Analista</SelectItem>
                      <SelectItem value="Membro Comum">Membro Comum</SelectItem>
                      <SelectItem value="Visualizador">Visualizador</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <Button type="submit" disabled={isInviting} className="w-full">
                  {isInviting ? 'Enviando...' : 'Enviar Convite'}
                </Button>
              </form>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="logs">
          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <div>
                <CardTitle>Logs de Acesso</CardTitle>
                <CardDescription>Auditoria de segurança e acessos ao sistema.</CardDescription>
              </div>
              <Button variant="outline" size="sm" onClick={fetchLogs} disabled={isLoadingLogs}>
                Atualizar
              </Button>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Data/Hora</TableHead>
                    <TableHead>Usuário</TableHead>
                    <TableHead>Ação</TableHead>
                    <TableHead>Dispositivo</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-8">
                        Nenhum log encontrado.
                      </TableCell>
                    </TableRow>
                  ) : (
                    logs.map((log) => {
                      const userInfo = getUserInfo(log.usuario_id)
                      return (
                        <TableRow key={log.id}>
                          <TableCell className="text-xs whitespace-nowrap">
                            {log.data_hora
                              ? format(new Date(log.data_hora), 'dd/MM/yyyy HH:mm')
                              : '-'}
                          </TableCell>
                          <TableCell>
                            <div className="font-medium text-sm">{userInfo.nome}</div>
                            <div className="text-xs text-muted-foreground">{userInfo.email}</div>
                          </TableCell>
                          <TableCell>
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-blue-100 text-blue-800 dark:bg-blue-900/30 dark:text-blue-400">
                              {log.acao}
                            </span>
                          </TableCell>
                          <TableCell
                            className="text-xs text-muted-foreground max-w-[200px] truncate"
                            title={log.user_agent}
                          >
                            <span className="opacity-70">
                              {log.user_agent?.substring(0, 45) || 'N/A'}...
                            </span>
                          </TableCell>
                        </TableRow>
                      )
                    })
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="auditoria-ciclo" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle>Ciclo de Auditoria Obrigatória</CardTitle>
              <CardDescription>
                Cada equipe deve ser auditada pelo seu encarregado a cada N dias. Quando o ciclo
                vence, o encarregado é bloqueado até auditar todos os itens ativos da equipe.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-end gap-3">
                <div className="space-y-1.5">
                  <Label htmlFor="periodo-ciclo">Período do ciclo (dias)</Label>
                  <Input
                    id="periodo-ciclo"
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={365}
                    value={periodDraft}
                    onChange={(e) => setPeriodDraft(Number(e.target.value))}
                    className="w-32"
                  />
                </div>
                <Button
                  onClick={() => {
                    if (!Number.isFinite(periodDraft) || periodDraft < 1 || periodDraft > 365) {
                      toast.error('Informe um período entre 1 e 365 dias.')
                      return
                    }
                    setAuditPeriodDays(periodDraft)
                    toast.success('Período do ciclo atualizado.')
                  }}
                >
                  Salvar período
                </Button>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Status por equipe</CardTitle>
              <CardDescription>Última auditoria concluída e dias restantes.</CardDescription>
            </CardHeader>
            <CardContent className="p-0 overflow-x-auto">
              <Table>
                <TableHeader className="bg-muted/40">
                  <TableRow>
                    <TableHead>Equipe</TableHead>
                    <TableHead>Última auditoria</TableHead>
                    <TableHead>Situação</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(teamAuditCycles || []).map((c) => {
                    const team = teams.find((t) => t.id === c.teamId)
                    return (
                      <TableRow key={c.teamId}>
                        <TableCell className="font-medium text-sm">{team?.name || '—'}</TableCell>
                        <TableCell className="text-sm">
                          {c.lastAuditAt
                            ? format(new Date(c.lastAuditAt), 'dd/MM/yyyy HH:mm')
                            : 'Nunca auditada'}
                        </TableCell>
                        <TableCell>
                          {c.status === 'overdue' ? (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-red-100 text-red-800 dark:bg-red-900/30 dark:text-red-400">
                              Vencida
                            </span>
                          ) : (
                            <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800 dark:bg-emerald-900/30 dark:text-emerald-400">
                              Faltam {c.daysRemaining} dia(s)
                            </span>
                          )}
                        </TableCell>
                      </TableRow>
                    )
                  })}
                </TableBody>
              </Table>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="retencao-imagens" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <ImageOff className="h-5 w-5 text-primary" aria-hidden="true" /> Retenção de imagens
                de auditoria
              </CardTitle>
              <CardDescription>
                Define por quanto tempo as fotos dos itens divergentes e a assinatura das auditorias
                concluídas ficam guardadas. A auditoria em si (equipe, encarregado, data, resultado
                e descrições) nunca é apagada.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="flex items-center justify-between gap-4 p-4 border rounded-md bg-muted/20">
                <div>
                  <div className="font-medium text-sm">
                    Apagar imagens de auditorias automaticamente
                  </div>
                  <div className="text-xs text-muted-foreground max-w-xl">
                    Com a opção ativada, as imagens são removidas após o período configurado —
                    apenas o registro da auditoria permanece. Com a opção desativada, o histórico
                    completo de fotos é mantido (recomendado quando a empresa possui servidor de
                    armazenamento próprio).
                  </div>
                </div>
                <Switch
                  checked={retentionDraft.enabled}
                  onCheckedChange={(v) => setRetentionDraft((p) => ({ ...p, enabled: v }))}
                  aria-label="Apagar imagens de auditorias automaticamente"
                />
              </div>

              {retentionDraft.enabled && (
                <div className="flex flex-wrap items-end gap-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="retencao-meses">Período de retenção (meses)</Label>
                    <Input
                      id="retencao-meses"
                      type="number"
                      inputMode="numeric"
                      min={MIN_RETENTION_MONTHS}
                      max={MAX_RETENTION_MONTHS}
                      value={retentionDraft.retentionMonths}
                      onChange={(e) =>
                        setRetentionDraft((p) => ({
                          ...p,
                          retentionMonths: Number(e.target.value),
                        }))
                      }
                      className="w-40"
                    />
                    <p className="text-xs text-muted-foreground">
                      De {MIN_RETENTION_MONTHS} a {MAX_RETENTION_MONTHS} meses. Padrão: 12 (1 ano).
                    </p>
                  </div>
                  <Button
                    onClick={() => {
                      const months = retentionDraft.retentionMonths
                      if (
                        !Number.isFinite(months) ||
                        months < MIN_RETENTION_MONTHS ||
                        months > MAX_RETENTION_MONTHS
                      ) {
                        toast.error(
                          `Informe um período entre ${MIN_RETENTION_MONTHS} e ${MAX_RETENTION_MONTHS} meses.`,
                        )
                        return
                      }
                      setImageRetention(retentionDraft)
                      toast.success('Política de retenção de imagens atualizada.')
                    }}
                  >
                    Salvar retenção
                  </Button>
                </div>
              )}

              <p className="flex items-start gap-2 text-xs text-muted-foreground">
                {retentionDraft.enabled ? (
                  <ShieldCheck className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                ) : (
                  <Server className="h-3.5 w-3.5 mt-0.5 shrink-0" aria-hidden="true" />
                )}
                {retentionDraft.enabled
                  ? `Imagens de auditorias concluídas há mais de ${retentionDraft.retentionMonths} mês(es) são apagadas deste navegador.`
                  : 'Nada é apagado: todas as fotos e assinaturas continuam guardadas.'}
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="preferencias">
          <Card>
            <CardHeader>
              <CardTitle>Preferências do Sistema</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center justify-between p-4 border rounded-md bg-muted/20">
                <div>
                  <div className="font-medium text-sm">Modo Escuro Global</div>
                  <div className="text-xs text-muted-foreground">
                    Alterne a aparência do sistema entre tema claro e escuro.
                  </div>
                </div>
                <Switch checked={theme === 'dark'} onCheckedChange={handleThemeChange} />
              </div>
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>
    </div>
  )
}
