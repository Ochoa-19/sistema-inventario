export interface InventarioSucursalResponse {
  id: number
  sucursalId: number
  sucursalNombre: string
  productoId: number
  productoSku: string
  productoNombre: string
  stockActual: number
  stockMinimo: number
  stockBajo: boolean
  actualizadoEn: string | null
}

export type TipoMovimiento =
  | 'ENTRADA'
  | 'SALIDA_VENTA'
  | 'AJUSTE_ENTRADA'
  | 'AJUSTE_SALIDA'
  | 'TRASPASO_ENTRADA'
  | 'TRASPASO_SALIDA'

export type TipoMovimientoManual = 'ENTRADA' | 'AJUSTE_ENTRADA' | 'AJUSTE_SALIDA'

export interface MovimientoInventarioRequest {
  sucursalId: number
  productoId: number
  tipo: TipoMovimientoManual
  cantidad: number
  motivo: string
}

export interface TraspasoRequest {
  sucursalOrigenId: number
  sucursalDestinoId: number
  productoId: number
  cantidad: number
  motivo: string
}

export interface MovimientoInventarioResponse {
  id: number
  sucursalId: number
  sucursalNombre: string
  productoId: number
  productoSku: string
  productoNombre: string
  usuarioId: number
  usuarioNombre: string
  tipo: TipoMovimiento
  cantidad: number
  stockAnterior: number
  stockNuevo: number
  motivo: string
  creadoEn: string
}

export type MetodoPago = 'EFECTIVO' | 'TARJETA' | 'TRANSFERENCIA'
export type EstadoVenta = 'COMPLETADA' | 'CANCELADA'

export interface DetalleVentaRequest {
  productoId: number
  cantidad: number
}

export interface VentaRequest {
  sucursalId: number
  metodoPago: MetodoPago
  items: DetalleVentaRequest[]
}

export interface CancelarVentaRequest {
  motivo: string
}

export interface DetalleVentaResponse {
  id: number
  productoId: number
  productoSku: string
  productoNombre: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export interface VentaResponse {
  id: number
  folio: string
  sucursalId: number
  sucursalNombre: string
  usuarioId: number
  usuarioNombre: string
  total: number
  metodoPago: MetodoPago
  estado: EstadoVenta
  creadoEn: string
  detalles: DetalleVentaResponse[]
}