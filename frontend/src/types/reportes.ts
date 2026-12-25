export interface ResumenVentasResponse {
  desde: string | null
  hasta: string | null
  sucursalId: number | null
  sucursalNombre: string | null
  cantidadVentas: number
  ventasCanceladas: number
  totalVendido: number
  ticketPromedio: number
}

export interface TopProductoResponse {
  productoId: number
  sku: string
  nombre: string
  unidadesVendidas: number
  totalIngresos: number
}

export interface ValorInventarioSucursalResponse {
  sucursalId: number
  sucursalNombre: string
  productosActivos: number
  totalUnidades: number
  valorCosto: number
  valorVenta: number
  gananciaProyectada: number
}

export interface ValorInventarioResponse {
  sucursalId: number | null
  sucursalNombre: string | null
  productosActivos: number
  totalUnidades: number
  valorCostoTotal: number
  valorVentaTotal: number
  gananciaProyectadaTotal: number
  margenProyectadoPorcentaje: number
  porSucursal: ValorInventarioSucursalResponse[]
}

export interface StockBajoItemResponse {
  sucursalId: number
  sucursalNombre: string
  productoId: number
  productoSku: string
  productoNombre: string
  stockActual: number
  stockMinimo: number
  faltante: number
  estadoStock: 'AGOTADO' | 'BAJO'
}

export interface StockBajoReporteResponse {
  sucursalId: number | null
  sucursalNombre: string | null
  totalAlertas: number
  totalAgotados: number
  totalEnRiesgo: number
  items: StockBajoItemResponse[]
}

export interface SucursalResponse {
  id: number
  nombre: string
  direccion: string | null
  telefono: string | null
  activo: boolean
  creadoEn: string
}

export interface ReporteFiltroParams {
  desde?: string
  hasta?: string
  sucursalId?: number
}

export interface TopProductosParams extends ReporteFiltroParams {
  limite?: number
}