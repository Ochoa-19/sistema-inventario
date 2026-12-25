import { api } from './client'
import type {
  ReporteFiltroParams,
  ResumenVentasResponse,
  StockBajoReporteResponse,
  SucursalResponse,
  TopProductoResponse,
  TopProductosParams,
  ValorInventarioResponse,
} from '../types/reportes'

export async function getResumenVentas(
  params: ReporteFiltroParams = {},
): Promise<ResumenVentasResponse> {
  const { data } = await api.get<ResumenVentasResponse>('/api/reportes/resumen-ventas', {
    params,
  })
  return data
}

export async function getTopProductos(
  params: TopProductosParams = {},
): Promise<TopProductoResponse[]> {
  const { data } = await api.get<TopProductoResponse[]>('/api/reportes/top-productos', {
    params,
  })
  return data
}

export async function getValorInventario(
  sucursalId?: number,
): Promise<ValorInventarioResponse> {
  const { data } = await api.get<ValorInventarioResponse>('/api/reportes/valor-inventario', {
    params: sucursalId !== undefined ? { sucursalId } : undefined,
  })
  return data
}

export async function getStockBajo(
  sucursalId?: number,
): Promise<StockBajoReporteResponse> {
  const { data } = await api.get<StockBajoReporteResponse>('/api/reportes/stock-bajo', {
    params: sucursalId !== undefined ? { sucursalId } : undefined,
  })
  return data
}

export async function getSucursales(): Promise<SucursalResponse[]> {
  const { data } = await api.get<SucursalResponse[]>('/api/sucursales')
  return data
}