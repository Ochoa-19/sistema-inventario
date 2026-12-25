export interface CategoriaRequest {
  nombre: string
  descripcion: string | null
}

export interface CategoriaResponse {
  id: number
  nombre: string
  descripcion: string | null
  activo: boolean
}

export interface ProveedorRequest {
  nombre: string
  contacto: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
}

export interface ProveedorResponse {
  id: number
  nombre: string
  contacto: string | null
  telefono: string | null
  email: string | null
  direccion: string | null
  activo: boolean
  creadoEn: string
}

export interface ProductoRequest {
  sku: string
  nombre: string
  descripcion: string | null
  categoriaId: number
  proveedorId: number
  precioCompra: number
  precioVenta: number
  stockMinimo: number | null
}

export interface ProductoResponse {
  id: number
  sku: string
  nombre: string
  descripcion: string | null
  categoriaId: number
  categoriaNombre: string
  proveedorId: number
  proveedorNombre: string
  precioCompra: number
  precioVenta: number
  stockMinimo: number
  activo: boolean
  creadoEn: string
  actualizadoEn: string | null
}