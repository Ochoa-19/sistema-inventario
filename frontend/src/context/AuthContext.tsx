import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { api, AUTH_STORAGE_KEY, AUTH_UNAUTHORIZED_EVENT } from '../api/client'
import type {
  AuthUser,
  LoginRequest,
  LoginResponse,
  RolUsuario,
  StoredAuth,
} from '../types/auth'

interface AuthContextValue {
  user: AuthUser | null
  token: string | null
  isAuthenticated: boolean
  login: (credentials: LoginRequest) => Promise<AuthUser>
  logout: () => void
  hasRole: (...roles: RolUsuario[]) => boolean
}

const AuthContext = createContext<AuthContextValue | null>(null)

function readStoredAuth(): StoredAuth | null {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY)
  if (!raw) return null

  try {
    const parsed = JSON.parse(raw) as StoredAuth
    if (!parsed.token || !parsed.user || !parsed.expiraAt || parsed.expiraAt <= Date.now()) {
      localStorage.removeItem(AUTH_STORAGE_KEY)
      return null
    }
    return parsed
  } catch {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    return null
  }
}

export function getHomeRouteForRole(rol: RolUsuario): string {
  return rol === 'VENDEDOR' ? '/ventas/nueva' : '/dashboard'
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [auth, setAuth] = useState<StoredAuth | null>(() => readStoredAuth())

  const logout = useCallback(() => {
    localStorage.removeItem(AUTH_STORAGE_KEY)
    setAuth(null)
  }, [])

  const login = useCallback(async (credentials: LoginRequest): Promise<AuthUser> => {
    const { data } = await api.post<LoginResponse>('/api/auth/login', credentials)
    const user: AuthUser = {
      usuarioId: data.usuarioId,
      nombre: data.nombre,
      email: data.email,
      rol: data.rol,
      sucursalId: data.sucursalId,
      sucursalNombre: data.sucursalNombre,
    }
    const stored: StoredAuth = {
      token: data.token,
      expiraAt: Date.now() + data.expiraEnMs,
      user,
    }
    localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(stored))
    setAuth(stored)
    return user
  }, [])

  const hasRole = useCallback(
    (...roles: RolUsuario[]) => {
      if (!auth) return false
      return roles.includes(auth.user.rol)
    },
    [auth],
  )

  useEffect(() => {
    const handleUnauthorized = () => {
      setAuth(null)
    }
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
    return () => window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, handleUnauthorized)
  }, [])

  useEffect(() => {
    if (!auth) return
    const msLeft = auth.expiraAt - Date.now()
    if (msLeft <= 0) {
      logout()
      return
    }
    const timeoutId = window.setTimeout(logout, Math.min(msLeft, 2_147_483_647))
    return () => window.clearTimeout(timeoutId)
  }, [auth, logout])

  const value = useMemo<AuthContextValue>(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      isAuthenticated: Boolean(auth),
      login,
      logout,
      hasRole,
    }),
    [auth, login, logout, hasRole],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) {
    throw new Error('useAuth debe usarse dentro de un AuthProvider')
  }
  return ctx
}