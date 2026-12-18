import type { AuthSession, AuthUser } from '@/services/AuthService'

/**
 * AUTENTICAÇÃO SIMULADA LOCAL (modo demonstração).
 *
 * Caminho de FALLBACK do login: usado apenas quando o backend Java responde
 * com erro (ex.: 405) ou está indisponível. O fluxo real do backend continua
 * sendo o primeiro caminho tentado em AuthService.signIn().
 *
 * ⚠️ CREDENCIAL DE DEMONSTRAÇÃO definida pelo próprio dono do projeto para
 * uso enquanto o backend não está pronto. A senha fica em texto puro de
 * propósito — REMOVER este módulo (ou desligar o fallback) na integração
 * real com o backend.
 */
export const DEMO_USERNAME = 'Admin'
export const DEMO_USERNAMES = ['Admin', 'Carlos']

/** CREDENCIAL DE DEMONSTRAÇÃO — remover na integração real com o backend. */
const DEMO_PASSWORD = 'Admin123'

const LOCAL_SESSION_KEY = 'estoque_pro_local_session'
const LOCAL_TOKEN_PREFIX = 'local-demo.'

/**
 * Contas de demonstração (mesmos ids do mockData):
 * - u1 "Admin": Gestor (nunca é travado pela auditoria obrigatória).
 * - u2 "Carlos": Encarregado da Equipe Tacha 1 (t1) — é travado quando o
 *   ciclo de auditoria vence, para permitir testar o bloqueio.
 */
const demoUsers: AuthUser[] = [
  {
    id: 'u1',
    email: 'admin@estoque.pro',
    nome: 'Administrador Master',
    full_name: 'Administrador Master',
  },
  {
    id: 'u2',
    email: 'carlos@estoque.pro',
    nome: 'Carlos (Líder Tacha 1)',
    full_name: 'Carlos (Líder Tacha 1)',
  },
]

/**
 * Aceita "Admin"/"Carlos" (com ou sem @, sem diferenciar maiúsculas) ou o
 * e-mail de um dos usuários demo. Comparação normalizada contra variação de
 * digitação.
 */
const matchesUsername = (value: string) => {
  const normalized = value.trim().replace(/^@+/, '').toLowerCase()
  return demoUsers.some(
    (u) => normalized === u.email || DEMO_USERNAMES.some((n) => n.toLowerCase() === normalized),
  )
}

/** A sessão local é marcada por um token com prefixo próprio. */
export const isLocalDemoSession = () => {
  const token = localStorage.getItem('jwt_token')
  return !!token && token.startsWith(LOCAL_TOKEN_PREFIX)
}

/**
 * Valida as credenciais demo e cria a sessão simulada. A senha NUNCA é
 * logada no console nem persistida — só o token fake e o perfil do usuário.
 */
export const signInLocally = (email: string, password: string): AuthSession | null => {
  if (!matchesUsername(email) || password !== DEMO_PASSWORD) return null

  const normalized = email.trim().replace(/^@+/, '').toLowerCase()
  const matched =
    demoUsers.find((u) => normalized === u.email) ||
    (normalized === 'carlos' ? demoUsers[1] : demoUsers[0])

  const session: AuthSession = {
    access_token: `${LOCAL_TOKEN_PREFIX}${crypto.randomUUID()}`,
    user: { ...matched },
  }
  localStorage.setItem('jwt_token', session.access_token)
  localStorage.setItem(LOCAL_SESSION_KEY, JSON.stringify({ user: session.user }))
  return session
}

/** Reconstrói a sessão simulada a partir do localStorage (persiste no reload). */
export const getLocalSession = (): AuthSession | null => {
  if (!isLocalDemoSession()) return null
  try {
    const raw = localStorage.getItem(LOCAL_SESSION_KEY)
    const user = raw ? (JSON.parse(raw).user as AuthUser) : null
    const token = localStorage.getItem('jwt_token')
    if (!user || !token) return null
    return { access_token: token, user }
  } catch {
    return null
  }
}

/** Encerra a sessão simulada (limpa token fake e perfil persistido). */
export const signOutLocally = () => {
  localStorage.removeItem(LOCAL_SESSION_KEY)
  if (isLocalDemoSession()) localStorage.removeItem('jwt_token')
}
