export type RolUsuario = 'ADMIN' | 'GERENTE' | 'VENDEDOR'

export interface LoginRequest {
  email: string
  password: string
}

export interface LoginResponse {
  token: string
  tipo: string
  expiraEnMs: number
  usuarioId: number
  nombre: string
  email: string
  rol: RolUsuario
  sucursalId: number | null
  sucursalNombre: string | null
}

export interface AuthUser {
  usuarioId: number
  nombre: string
  email: string
  rol: RolUsuario
  sucursalId: number | null
  sucursalNombre: string | null
}

export interface StoredAuth {
  token: string
  expiraAt: number
  user: AuthUser
}

export interface ApiErrorResponse {
  timestamp?: string
  status?: number
  error?: string
  message?: string
  details?: Record<string, string> | null
}