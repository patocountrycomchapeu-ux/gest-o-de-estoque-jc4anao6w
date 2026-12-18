import { apiFetch } from '@/lib/api'
import { getLocalSession, isLocalDemoSession, signInLocally, signOutLocally } from '@/lib/localAuth'

export interface AuthUser {
  id: string
  email: string
  nome?: string
  full_name?: string
}

export interface AuthSession {
  access_token: string
  user: AuthUser
}

export class AuthService {
  async signUp(email: string, password: string, fullName: string) {
    try {
      const data = await apiFetch('/auth/register', {
        method: 'POST',
        body: JSON.stringify({ email, password, fullName }),
      })
      return { data, error: null }
    } catch (error: any) {
      return { data: null, error: { message: error.message } }
    }
  }

  async signIn(email: string, password: string) {
    // O fluxo real do backend Java continua sendo o PRIMEIRO caminho tentado.
    try {
      const data = await apiFetch('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      })
      if (data && data.token) {
        localStorage.setItem('jwt_token', data.token)
        const user = data.user || { id: data.userId || '1', email }
        return {
          data: {
            session: { access_token: data.token, user },
            user,
          },
          error: null,
        }
      }
      throw new Error('E-mail ou senha inválidos.')
    } catch (backendError: any) {
      // FALLBACK de demonstração: backend indisponível (405, rede, 5xx) ou
      // credencial não reconhecida por ele — valida localmente o usuário
      // admin demo. O erro cru do backend nunca é exposto: mensagem amigável.
      const localSession = signInLocally(email, password)
      if (localSession)
        return { data: { session: localSession, user: localSession.user }, error: null }
      // Backend recusou (401) ou indisponível (405/5xx/rede) e a validação
      // local também não reconheceu a credencial: mensagem amigável padrão.
      const isCredencialInvalida = backendError?.status !== 403 && backendError?.status !== 409
      return {
        data: null,
        error: {
          message: isCredencialInvalida
            ? 'Usuário ou senha inválidos. Verifique e tente novamente.'
            : backendError?.message || 'Não foi possível entrar. Tente novamente em instantes.',
        },
      }
    }
  }

  async resetPassword(email: string) {
    try {
      const data = await apiFetch('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email }),
      })
      return { data, error: null }
    } catch (error: any) {
      return { data: null, error: { message: error.message } }
    }
  }

  async resendConfirmationEmail(email: string) {
    return { error: null }
  }

  async updatePassword(password: string) {
    try {
      const data = await apiFetch('/auth/update-password', {
        method: 'POST',
        body: JSON.stringify({ password }),
      })
      return { data, error: null }
    } catch (error: any) {
      return { data: null, error: { message: error.message } }
    }
  }

  async signOut() {
    signOutLocally()
    localStorage.removeItem('jwt_token')
    return { error: null }
  }

  async getSession(): Promise<{ data: { session: AuthSession | null }; error: any }> {
    try {
      const token = localStorage.getItem('jwt_token')
      if (!token) return { data: { session: null }, error: null }

      // Sessão simulada local: reconstruída do localStorage, sem chamar o backend.
      if (isLocalDemoSession()) {
        const localSession = getLocalSession()
        return { data: { session: localSession }, error: null }
      }

      const data = await apiFetch('/auth/me')
      const user = data.user || data
      return { data: { session: { access_token: token, user } }, error: null }
    } catch (error) {
      return { data: { session: null }, error }
    }
  }
}

export const authService = new AuthService()
