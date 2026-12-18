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

/** CREDENCIAL DE DEMONSTRAÇÃO — remover na integração real com o backend. */
const DEMO_PASSWORD = 'Admin123'

const LOCAL_SESSION_KEY = 'estoque_pro_local_session'
const LOCAL_TOKEN_PREFIX = 'local-demo.'

/** Usuário admin equivalente ao "Administrador Master" do mockData (id 'u1'). */
const demoUser: AuthUser = {
  id: 'u1',
  email: 'admin@estoque.pro',
  nome: 'Administrador Master',
  full_name: 'Administrador Master',
}

/**
 * Aceita "Admin" (com ou sem @, sem diferenciar maiúsculas) ou o e-mail do
 * usuário demo. A comparação é normalizada para evitar variação de digitação.
 */
const matchesUsername = (value: string) => {
  const normalized = value.trim().replace(/^@+/, '').toLowerCase()
  return normalized === DEMO_USERNAME.toLowerCase() || normalized === demoUser.email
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

  const session: AuthSession = {
    access_token: `${LOCAL_TOKEN_PREFIX}${crypto.randomUUID()}`,
    user: { ...demoUser },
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
