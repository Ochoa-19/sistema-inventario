import { api } from './client'
import type {
  SucursalAdminResponse,
  SucursalRequest,
  UsuarioRequest,
  UsuarioResponse,
} from '../types/admin'

export async function getSucursalesAdmin(): Promise<SucursalAdminResponse[]> {
  const { data } = await api.get<SucursalAdminResponse[]>('/api/sucursales')
  return data
}

export async function createSucursal(payload: SucursalRequest): Promise<SucursalAdminResponse> {
  const { data } = await api.post<SucursalAdminResponse>('/api/sucursales', payload)
  return data
}

export async function updateSucursal(
  id: number,
  payload: SucursalRequest,
): Promise<SucursalAdminResponse> {
  const { data } = await api.put<SucursalAdminResponse>(`/api/sucursales/${id}`, payload)
  return data
}

export async function desactivarSucursal(id: number): Promise<void> {
  await api.delete(`/api/sucursales/${id}`)
}

export async function reactivarSucursal(id: number): Promise<SucursalAdminResponse> {
  const { data } = await api.patch<SucursalAdminResponse>(`/api/sucursales/${id}/reactivar`)
  return data
}

export async function getUsuarios(): Promise<UsuarioResponse[]> {
  const { data } = await api.get<UsuarioResponse[]>('/api/usuarios')
  return data
}

export async function createUsuario(payload: UsuarioRequest): Promise<UsuarioResponse> {
  const { data } = await api.post<UsuarioResponse>('/api/usuarios', payload)
  return data
}

export async function updateUsuario(
  id: number,
  payload: UsuarioRequest,
): Promise<UsuarioResponse> {
  const { data } = await api.put<UsuarioResponse>(`/api/usuarios/${id}`, payload)
  return data
}

export async function desactivarUsuario(id: number): Promise<void> {
  await api.delete(`/api/usuarios/${id}`)
}

export async function reactivarUsuario(id: number): Promise<UsuarioResponse> {
  const { data } = await api.patch<UsuarioResponse>(`/api/usuarios/${id}/reactivar`)
  return data
}