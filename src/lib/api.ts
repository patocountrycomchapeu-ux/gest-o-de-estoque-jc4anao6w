const API_URL = import.meta.env.VITE_API_URL || '/api'

import { isLocalDemoSession } from '@/lib/localAuth'

export const camelToSnake = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(camelToSnake)
  } else if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((acc, key) => {
      const snakeKey = key.replace(/[A-Z]/g, (letter) => `_${letter.toLowerCase()}`)
      acc[snakeKey] = camelToSnake(obj[key])
      return acc
    }, {} as any)
  }
  return obj
}

export const snakeToCamel = (obj: any): any => {
  if (Array.isArray(obj)) {
    return obj.map(snakeToCamel)
  } else if (obj !== null && typeof obj === 'object') {
    return Object.keys(obj).reduce((acc, key) => {
      const camelKey = key.replace(/_([a-z])/g, (_, letter) => letter.toUpperCase())
      acc[camelKey] = snakeToCamel(obj[key])
      return acc
    }, {} as any)
  }
  return obj
}

/**
 * Erro da API com mensagem já pronta para o usuário.
 * A mensagem crua do backend (stack, URLs internas, detalhes do banco) nunca chega à interface.
 */
export class ApiError extends Error {
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.name = 'ApiError'
    this.status = status
  }
}

const FRIENDLY_MESSAGES: Record<number, string> = {
  400: 'Dados inválidos. Revise as informações e tente novamente.',
  401: 'E-mail ou senha inválidos, ou sua sessão expirou.',
  403: 'Você não tem permissão para realizar esta ação.',
  404: 'Registro não encontrado.',
  409: 'Este registro já existe ou está em conflito com outro.',
  422: 'Dados inválidos. Revise as informações e tente novamente.',
}

const friendlyMessage = (status: number) => {
  if (FRIENDLY_MESSAGES[status]) return FRIENDLY_MESSAGES[status]
  if (status >= 500) return 'Erro no servidor. Tente novamente em instantes.'
  return 'Não foi possível concluir a operação. Tente novamente.'
}

export const apiFetch = async (endpoint: string, options: RequestInit = {}) => {
  const token = localStorage.getItem('jwt_token')

  const headers = new Headers(options.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  if (!headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }

  // Convert request body from snake_case to camelCase for the Java API
  let reqOptions = { ...options, headers }
  if (
    options.body &&
    typeof options.body === 'string' &&
    headers.get('Content-Type')?.includes('application/json')
  ) {
    try {
      const parsed = JSON.parse(options.body)
      reqOptions.body = JSON.stringify(snakeToCamel(parsed))
    } catch {
      /* intentionally ignored */
    }
  }

  let response: Response
  try {
    response = await fetch(`${API_URL}${endpoint}`, reqOptions)
  } catch {
    throw new ApiError('Não foi possível conectar ao servidor. Tente novamente.', 0)
  }

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}))
    // Sessão simulada local (demo): o backend não conhece o token fake —
    // um 401 aqui não pode deslogar nem redirecionar.
    if (response.status === 401 && !isLocalDemoSession()) {
      localStorage.removeItem('jwt_token')
      if (window.location.pathname !== '/login') {
        // Sessão expirada: volta ao login com aviso visível.
        window.location.href = '/login?sessao=expirada'
      }
    }
    const backendMessage = typeof errorData?.message === 'string' ? errorData.message : ''
    // Só repassa o aviso de e-mail não confirmado (a tela de login o trata); o resto vira texto genérico.
    if (/not confirmed|não confirmado/i.test(backendMessage)) {
      throw new ApiError('Email not confirmed', response.status)
    }
    throw new ApiError(friendlyMessage(response.status), response.status)
  }

  if (response.status === 204) return null
  const data = await response.json()

  // Convert response from camelCase to snake_case for the frontend UI model
  return camelToSnake(data)
}
