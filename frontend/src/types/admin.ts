export type RolUsuario = 'ADMIN' | 'GERENTE' | 'VENDEDOR'

export interface SucursalRequest {
  nombre: string
  direccion: string
  telefono: string | null
}

export interface SucursalAdminResponse {
  id: number
  nombre: string
  direccion?: string | null
  telefono?: string | null
  activo: boolean
  creadoEn?: string | null
}

export interface UsuarioRequest {
  nombre: string
  email: string
  password: string | null
  rol: RolUsuario
  sucursalId: number | null
}

export interface UsuarioResponse {
  id: number
  nombre: string
  email: string
  rol: RolUsuario
  sucursalId: number | null
  sucursalNombre: string | null
  activo: boolean
  creadoEn: string
  actualizadoEn: string | null
}