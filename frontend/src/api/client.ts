import axios from 'axios'
import type { ApiErrorResponse } from '../types/auth'

export const AUTH_STORAGE_KEY = 'inventario_auth'
export const AUTH_UNAUTHORIZED_EVENT = 'auth:unauthorized'

//const baseURL = import.meta.env.VITE_API_URL || 'http://localhost:8080'
const baseURL = import.meta.env.VITE_API_URL ?? 'http://localhost:8080'

export const api = axios.create({
  baseURL,
  headers: {
    'Content-Type': 'application/json',
  },
})

api.interceptors.request.use((config) => {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY)
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { token?: string; expiraAt?: number }
      if (parsed.token && (!parsed.expiraAt || parsed.expiraAt > Date.now())) {
        config.headers.Authorization = `Bearer ${parsed.token}`
      }
    } catch {
      localStorage.removeItem(AUTH_STORAGE_KEY)
    }
  }
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error: unknown) => {
    if (axios.isAxiosError<ApiErrorResponse>(error)) {
      const isLoginRequest = error.config?.url?.includes('/api/auth/login')
      if (error.response?.status === 401 && !isLoginRequest) {
        localStorage.removeItem(AUTH_STORAGE_KEY)
        window.dispatchEvent(new Event(AUTH_UNAUTHORIZED_EVENT))
      }
    }
    return Promise.reject(error)
  },
)

export function getApiErrorMessage(
  error: unknown,
  fallback = 'Ocurrió un error inesperado. Intenta nuevamente.',
): string {
  if (axios.isAxiosError<ApiErrorResponse>(error)) {
    const data = error.response?.data
    if (data?.details && typeof data.details === 'object') {
      const firstDetail = Object.values(data.details)[0]
      if (firstDetail) {
        return data.message ? `${data.message}: ${firstDetail}` : firstDetail
      }
    }
    if (data?.message) {
      return data.message
    }
    if (error.code === 'ERR_NETWORK') {
      return 'No se pudo conectar con el servidor. Verifica que el backend esté encendido en el puerto 8080.'
    }
  }
  return fallback
}