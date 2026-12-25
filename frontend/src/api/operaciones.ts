import { api } from './client'
import type {
  CancelarVentaRequest,
  InventarioSucursalResponse,
  MovimientoInventarioRequest,
  MovimientoInventarioResponse,
  TraspasoRequest,
  VentaRequest,
  VentaResponse,
} from '../types/operaciones'

export async function getInventario(): Promise<InventarioSucursalResponse[]> {
  const { data } = await api.get<InventarioSucursalResponse[]>('/api/inventario')
  return data
}

export async function getInventarioPorSucursal(
  sucursalId: number,
): Promise<InventarioSucursalResponse[]> {
  const { data } = await api.get<InventarioSucursalResponse[]>(
    `/api/inventario/sucursal/${sucursalId}`,
  )
  return data
}

export async function getInventarioStockBajo(): Promise<InventarioSucursalResponse[]> {
  const { data } = await api.get<InventarioSucursalResponse[]>('/api/inventario/stock-bajo')
  return data
}

export async function getMovimientos(): Promise<MovimientoInventarioResponse[]> {
  const { data } = await api.get<MovimientoInventarioResponse[]>('/api/movimientos')
  return data
}

export async function getMovimientosPorSucursal(
  sucursalId: number,
): Promise<MovimientoInventarioResponse[]> {
  const { data } = await api.get<MovimientoInventarioResponse[]>(
    `/api/movimientos/sucursal/${sucursalId}`,
  )
  return data
}

export async function registrarMovimiento(
  payload: MovimientoInventarioRequest,
): Promise<MovimientoInventarioResponse> {
  const { data } = await api.post<MovimientoInventarioResponse>('/api/movimientos', payload)
  return data
}

export async function registrarTraspaso(
  payload: TraspasoRequest,
): Promise<MovimientoInventarioResponse[]> {
  const { data } = await api.post<MovimientoInventarioResponse[]>(
    '/api/movimientos/traspaso',
    payload,
  )
  return data
}

export async function getVentas(): Promise<VentaResponse[]> {
  const { data } = await api.get<VentaResponse[]>('/api/ventas')
  return data
}

export async function getVentasPorSucursal(sucursalId: number): Promise<VentaResponse[]> {
  const { data } = await api.get<VentaResponse[]>(`/api/ventas/sucursal/${sucursalId}`)
  return data
}

export async function getVentaPorId(id: number): Promise<VentaResponse> {
  const { data } = await api.get<VentaResponse>(`/api/ventas/${id}`)
  return data
}

export async function registrarVenta(payload: VentaRequest): Promise<VentaResponse> {
  const { data } = await api.post<VentaResponse>('/api/ventas', payload)
  return data
}

export async function cancelarVenta(
  id: number,
  payload: CancelarVentaRequest,
): Promise<VentaResponse> {
  const { data } = await api.post<VentaResponse>(`/api/ventas/${id}/cancelar`, payload)
  return data
}