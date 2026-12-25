import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Eye,
  Loader2,
  Plus,
  ReceiptText,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { getApiErrorMessage } from '../api/client'
import { cancelarVenta, getVentas, getVentasPorSucursal } from '../api/operaciones'
import { getSucursales } from '../api/reportes'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type { EstadoVenta, MetodoPago, VentaResponse } from '../types/operaciones'
import type { SucursalResponse } from '../types/reportes'
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format'

export function VentasPage() {
  const { user, hasRole } = useAuth()
  const isAdmin = user?.rol === 'ADMIN'
  const canCancel = hasRole('ADMIN', 'GERENTE')

  const [ventas, setVentas] = useState<VentaResponse[]>([])
  const [sucursales, setSucursales] = useState<SucursalResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [sucursalFiltro, setSucursalFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<EstadoVenta | ''>('')
  const [metodoFiltro, setMetodoFiltro] = useState<MetodoPago | ''>('')
  const [busqueda, setBusqueda] = useState('')

  const [detalleVenta, setDetalleVenta] = useState<VentaResponse | null>(null)

  const [ventaACancelar, setVentaACancelar] = useState<VentaResponse | null>(null)
  const [motivoCancelacion, setMotivoCancelacion] = useState('')
  const [cancelError, setCancelError] = useState<string | null>(null)
  const [canceling, setCanceling] = useState(false)

  useEffect(() => {
    if (!isAdmin) return
    let active = true
    getSucursales()
      .then((data) => {
        if (active) setSucursales(data)
      })
      .catch(() => {
        if (active) setSucursales([])
      })
    return () => {
      active = false
    }
  }, [isAdmin])

  useEffect(() => {
    let active = true
    setLoading(true)
    const request =
      isAdmin && sucursalFiltro
        ? getVentasPorSucursal(Number(sucursalFiltro))
        : getVentas()

    request
      .then((data) => {
        if (active) setVentas(data)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudo cargar el historial de ventas.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAdmin, sucursalFiltro, reloadTick])

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return ventas.filter((v) => {
      if (estadoFiltro && v.estado !== estadoFiltro) return false
      if (metodoFiltro && v.metodoPago !== metodoFiltro) return false
      if (!q) return true
      return (
        v.folio.toLowerCase().includes(q) ||
        v.usuarioNombre.toLowerCase().includes(q) ||
        v.sucursalNombre.toLowerCase().includes(q)
      )
    })
  }, [ventas, estadoFiltro, metodoFiltro, busqueda])

  const resumen = useMemo(() => {
    let completadas = 0
    let canceladas = 0
    let montoCompletadas = 0
    for (const v of filtradas) {
      if (v.estado === 'COMPLETADA') {
        completadas += 1
        montoCompletadas += Number(v.total ?? 0)
      } else {
        canceladas += 1
      }
    }
    return { total: filtradas.length, completadas, canceladas, montoCompletadas }
  }, [filtradas])

  const openCancelar = (venta: VentaResponse) => {
    setVentaACancelar(venta)
    setMotivoCancelacion('')
    setCancelError(null)
  }

  const handleConfirmarCancelacion = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    if (!ventaACancelar) return
    const motivo = motivoCancelacion.trim()
    if (!motivo) {
      setCancelError('El motivo de cancelación es obligatorio.')
      return
    }
    if (motivo.length > 200) {
      setCancelError('El motivo no puede superar los 200 caracteres.')
      return
    }

    setCancelError(null)
    setCanceling(true)
    try {
      const updated = await cancelarVenta(ventaACancelar.id, { motivo })
      toast.success(`Venta ${updated.folio} cancelada y stock repuesto.`)
      setVentaACancelar(null)
      if (detalleVenta?.id === updated.id) setDetalleVenta(updated)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo cancelar la venta.')
      setCancelError(msg)
      toast.error(msg)
    } finally {
      setCanceling(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Historial de ventas
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Consulta general de tickets y cancelaciones con devolución de inventario.'
              : `Tickets registrados en ${user?.sucursalNombre ?? 'tu sucursal'}.`}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <Link
            to="/ventas/nueva"
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Nueva venta
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Monto ventas completadas</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatCurrency(resumen.montoCompletadas)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Ventas completadas</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatNumber(resumen.completadas)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Ventas canceladas</p>
          <p className="mt-1.5 text-2xl font-bold text-rose-700">
            {formatNumber(resumen.canceladas)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por folio, vendedor o sucursal..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {isAdmin && (
            <select
              value={sucursalFiltro}
              onChange={(e) => setSucursalFiltro(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            >
              <option value="">Todas las sucursales</option>
              {sucursales.map((s) => (
                <option key={s.id} value={String(s.id)}>
                  {s.nombre}
                  {!s.activo ? ' (Inactiva)' : ''}
                </option>
              ))}
            </select>
          )}

          <select
            value={metodoFiltro}
            onChange={(e) => setMetodoFiltro(e.target.value as MetodoPago | '')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todos los pagos</option>
            <option value="EFECTIVO">Efectivo</option>
            <option value="TARJETA">Tarjeta</option>
            <option value="TRANSFERENCIA">Transferencia</option>
          </select>

          <select
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value as EstadoVenta | '')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todos los estados</option>
            <option value="COMPLETADA">Completadas</option>
            <option value="CANCELADA">Canceladas</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && ventas.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando ventas...
          </div>
        ) : filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ReceiptText className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron ventas</p>
            <p className="text-xs text-slate-500">
              Cambia los filtros o registra una venta en el Punto de Venta.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Folio</th>
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Sucursal</th>
                  <th className="px-5 py-3">Vendedor</th>
                  <th className="px-5 py-3">Pago</th>
                  <th className="px-5 py-3 text-center">Partidas</th>
                  <th className="px-5 py-3 text-right">Total</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((v) => {
                  const completada = v.estado === 'COMPLETADA'
                  return (
                    <tr key={v.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                        {v.folio}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(v.creadoEn)}
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{v.sucursalNombre}</td>
                      <td className="px-5 py-3.5 text-slate-600">{v.usuarioNombre}</td>
                      <td className="px-5 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {v.metodoPago}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-center text-slate-600">
                        {formatNumber(v.detalles.length)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatCurrency(v.total)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            completada
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-red-100 text-red-700'
                          }`}
                        >
                          {v.estado}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setDetalleVenta(v)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                            title="Ver detalle"
                            aria-label={`Ver detalle ${v.folio}`}
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          {canCancel && completada && (
                            <button
                              type="button"
                              onClick={() => openCancelar(v)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                              title="Cancelar venta"
                              aria-label={`Cancelar venta ${v.folio}`}
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Detalle de venta */}
      <Modal
        open={Boolean(detalleVenta)}
        title={detalleVenta ? `Ticket ${detalleVenta.folio}` : 'Detalle de venta'}
        subtitle={
          detalleVenta
            ? `${detalleVenta.sucursalNombre} · ${formatDateTime(detalleVenta.creadoEn)}`
            : undefined
        }
        onClose={() => setDetalleVenta(null)}
        maxWidth="lg"
      >
        {detalleVenta && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-xl bg-slate-50 p-3.5 text-xs sm:grid-cols-3">
              <div>
                <p className="text-slate-500">Vendedor</p>
                <p className="mt-0.5 font-semibold text-slate-900">{detalleVenta.usuarioNombre}</p>
              </div>
              <div>
                <p className="text-slate-500">Método de pago</p>
                <p className="mt-0.5 font-semibold text-slate-900">{detalleVenta.metodoPago}</p>
              </div>
              <div>
                <p className="text-slate-500">Estado</p>
                <span
                  className={`mt-0.5 inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                    detalleVenta.estado === 'COMPLETADA'
                      ? 'bg-emerald-100 text-emerald-700'
                      : 'bg-red-100 text-red-700'
                  }`}
                >
                  {detalleVenta.estado}
                </span>
              </div>
            </div>

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-4 py-2.5">Producto</th>
                    <th className="px-4 py-2.5 text-right">Cant.</th>
                    <th className="px-4 py-2.5 text-right">Precio u.</th>
                    <th className="px-4 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detalleVenta.detalles.map((d) => (
                    <tr key={d.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">{d.productoNombre}</p>
                        <p className="font-mono text-xs text-slate-500">{d.productoSku}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-700">
                        {formatNumber(d.cantidad)}
                      </td>
                      <td className="px-4 py-2.5 text-right text-slate-600">
                        {formatCurrency(d.precioUnitario)}
                      </td>
                      <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                        {formatCurrency(d.subtotal)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3">
              <span className="text-sm font-medium text-slate-600">Total del ticket</span>
              <span className="text-xl font-bold text-slate-900">
                {formatCurrency(detalleVenta.total)}
              </span>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              {canCancel && detalleVenta.estado === 'COMPLETADA' && (
                <button
                  type="button"
                  onClick={() => openCancelar(detalleVenta)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <Ban className="h-4 w-4" />
                  Cancelar venta
                </button>
              )}
              <button
                type="button"
                onClick={() => setDetalleVenta(null)}
                className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
              >
                Cerrar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal: Cancelar venta */}
      <Modal
        open={Boolean(ventaACancelar)}
        title="Cancelar venta"
        subtitle={
          ventaACancelar
            ? `Folio ${ventaACancelar.folio} · Total ${formatCurrency(ventaACancelar.total)}`
            : undefined
        }
        onClose={() => setVentaACancelar(null)}
        maxWidth="md"
      >
        <form onSubmit={handleConfirmarCancelacion} className="space-y-4" noValidate>
          <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            Al cancelar, el stock de cada producto se devolverá automáticamente a{' '}
            <span className="font-semibold">{ventaACancelar?.sucursalNombre}</span> mediante un
            ajuste de entrada.
          </p>

          {cancelError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {cancelError}
            </div>
          )}

          <div>
            <label
              htmlFor="cancel-motivo"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Motivo de cancelación <span className="text-red-500">*</span>
            </label>
            <textarea
              id="cancel-motivo"
              rows={3}
              maxLength={200}
              value={motivoCancelacion}
              onChange={(e) => setMotivoCancelacion(e.target.value)}
              placeholder="Ej. Error en el cobro o devolución solicitada por el cliente"
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setVentaACancelar(null)}
              disabled={canceling}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Volver
            </button>
            <button
              type="submit"
              disabled={canceling}
              className="inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-red-700 disabled:opacity-60"
            >
              {canceling && <Loader2 className="h-4 w-4 animate-spin" />}
              Confirmar cancelación
            </button>
          </div>
        </form>
      </Modal>
    </div>
  )
}