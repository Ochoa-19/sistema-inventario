import { api } from './client'
import type {
  CategoriaRequest,
  CategoriaResponse,
  ProductoRequest,
  ProductoResponse,
  ProveedorRequest,
  ProveedorResponse,
} from '../types/catalogos'

export async function getCategorias(): Promise<CategoriaResponse[]> {
  const { data } = await api.get<CategoriaResponse[]>('/api/categorias')
  return data
}

export async function createCategoria(payload: CategoriaRequest): Promise<CategoriaResponse> {
  const { data } = await api.post<CategoriaResponse>('/api/categorias', payload)
  return data
}

export async function updateCategoria(
  id: number,
  payload: CategoriaRequest,
): Promise<CategoriaResponse> {
  const { data } = await api.put<CategoriaResponse>(`/api/categorias/${id}`, payload)
  return data
}

export async function desactivarCategoria(id: number): Promise<void> {
  await api.delete(`/api/categorias/${id}`)
}

export async function getProveedores(): Promise<ProveedorResponse[]> {
  const { data } = await api.get<ProveedorResponse[]>('/api/proveedores')
  return data
}

export async function createProveedor(payload: ProveedorRequest): Promise<ProveedorResponse> {
  const { data } = await api.post<ProveedorResponse>('/api/proveedores', payload)
  return data
}

export async function updateProveedor(
  id: number,
  payload: ProveedorRequest,
): Promise<ProveedorResponse> {
  const { data } = await api.put<ProveedorResponse>(`/api/proveedores/${id}`, payload)
  return data
}

export async function desactivarProveedor(id: number): Promise<void> {
  await api.delete(`/api/proveedores/${id}`)
}

export async function getProductos(): Promise<ProductoResponse[]> {
  const { data } = await api.get<ProductoResponse[]>('/api/productos')
  return data
}

export async function createProducto(payload: ProductoRequest): Promise<ProductoResponse> {
  const { data } = await api.post<ProductoResponse>('/api/productos', payload)
  return data
}

export async function updateProducto(
  id: number,
  payload: ProductoRequest,
): Promise<ProductoResponse> {
  const { data } = await api.put<ProductoResponse>(`/api/productos/${id}`, payload)
  return data
}

export async function desactivarProducto(id: number): Promise<void> {
  await api.delete(`/api/productos/${id}`)
}

export async function reactivarCategoria(id: number): Promise<CategoriaResponse> {
  const { data } = await api.patch<CategoriaResponse>(`/api/categorias/${id}/reactivar`)
  return data
}

export async function reactivarProveedor(id: number): Promise<ProveedorResponse> {
  const { data } = await api.patch<ProveedorResponse>(`/api/proveedores/${id}/reactivar`)
  return data
}

export async function reactivarProducto(id: number): Promise<ProductoResponse> {
  const { data } = await api.patch<ProductoResponse>(`/api/productos/${id}/reactivar`)
  return data
}