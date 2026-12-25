import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  ArrowLeftRight,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import { getProductos } from '../api/catalogos'
import { getApiErrorMessage } from '../api/client'
import {
  getInventario,
  getMovimientos,
  getMovimientosPorSucursal,
  registrarMovimiento,
  registrarTraspaso,
} from '../api/operaciones'
import { getSucursales } from '../api/reportes'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type { ProductoResponse } from '../types/catalogos'
import type {
  InventarioSucursalResponse,
  MovimientoInventarioResponse,
  TipoMovimiento,
  TipoMovimientoManual,
} from '../types/operaciones'
import type { SucursalResponse } from '../types/reportes'
import { formatDateTime, formatNumber } from '../utils/format'

const TIPO_META: Record<
  TipoMovimiento,
  { label: string; className: string; isPositive: boolean }
> = {
  ENTRADA: {
    label: 'Entrada',
    className: 'bg-emerald-100 text-emerald-700',
    isPositive: true,
  },
  AJUSTE_ENTRADA: {
    label: 'Ajuste entrada',
    className: 'bg-teal-100 text-teal-700',
    isPositive: true,
  },
  TRASPASO_ENTRADA: {
    label: 'Traspaso entrada',
    className: 'bg-sky-100 text-sky-700',
    isPositive: true,
  },
  SALIDA_VENTA: {
    label: 'Salida venta',
    className: 'bg-indigo-100 text-indigo-700',
    isPositive: false,
  },
  AJUSTE_SALIDA: {
    label: 'Ajuste salida',
    className: 'bg-amber-100 text-amber-700',
    isPositive: false,
  },
  TRASPASO_SALIDA: {
    label: 'Traspaso salida',
    className: 'bg-purple-100 text-purple-700',
    isPositive: false,
  },
}

const TIPOS_MANUALES: { value: TipoMovimientoManual; label: string; hint: string }[] = [
  { value: 'ENTRADA', label: 'Entrada', hint: 'Compra o recepción de mercancía (+)' },
  { value: 'AJUSTE_ENTRADA', label: 'Ajuste de entrada', hint: 'Corrección positiva (+)' },
  { value: 'AJUSTE_SALIDA', label: 'Ajuste de salida', hint: 'Merma o corrección negativa (-)' },
]

export function MovimientosPage() {
  const { user } = useAuth()
  const isAdmin = user?.rol === 'ADMIN'

  const [movimientos, setMovimientos] = useState<MovimientoInventarioResponse[]>([])
  const [sucursales, setSucursales] = useState<SucursalResponse[]>([])
  const [productos, setProductos] = useState<ProductoResponse[]>([])
  const [inventario, setInventario] = useState<InventarioSucursalResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [sucursalFiltro, setSucursalFiltro] = useState('')
  const [tipoFiltro, setTipoFiltro] = useState<TipoMovimiento | ''>('')
  const [busqueda, setBusqueda] = useState('')

  // Modal movimiento
  const [movOpen, setMovOpen] = useState(false)
  const [movSucursalId, setMovSucursalId] = useState('')
  const [movProductoId, setMovProductoId] = useState('')
  const [movTipo, setMovTipo] = useState<TipoMovimientoManual>('ENTRADA')
  const [movCantidad, setMovCantidad] = useState('1')
  const [movMotivo, setMovMotivo] = useState('')
  const [movError, setMovError] = useState<string | null>(null)
  const [movSaving, setMovSaving] = useState(false)

  // Modal traspaso
  const [trasOpen, setTrasOpen] = useState(false)
  const [trasOrigenId, setTrasOrigenId] = useState('')
  const [trasDestinoId, setTrasDestinoId] = useState('')
  const [trasProductoId, setTrasProductoId] = useState('')
  const [trasCantidad, setTrasCantidad] = useState('1')
  const [trasMotivo, setTrasMotivo] = useState('')
  const [trasError, setTrasError] = useState<string | null>(null)
  const [trasSaving, setTrasSaving] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([getSucursales(), getProductos()])
      .then(([resSuc, resProd]) => {
        if (!active) return
        setSucursales(resSuc)
        setProductos(resProd)
      })
      .catch((err) => {
        if (active) {
          toast.error(getApiErrorMessage(err, 'No se pudieron cargar sucursales o productos.'))
        }
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    let active = true
    setLoading(true)
    const movRequest =
      isAdmin && sucursalFiltro
        ? getMovimientosPorSucursal(Number(sucursalFiltro))
        : getMovimientos()

    Promise.all([movRequest, getInventario()])
      .then(([resMov, resInv]) => {
        if (!active) return
        setMovimientos(resMov)
        setInventario(resInv)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudieron cargar los movimientos.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAdmin, sucursalFiltro, reloadTick])

  const sucursalesActivas = useMemo(
    () => sucursales.filter((s) => s.activo),
    [sucursales],
  )

  const productosActivos = useMemo(
    () => productos.filter((p) => p.activo),
    [productos],
  )

  const stockMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of inventario) {
      map.set(`${row.sucursalId}-${row.productoId}`, row.stockActual)
    }
    return map
  }, [inventario])

  const getStockConocido = (sucId: string, prodId: string): number | null => {
    if (!sucId || !prodId) return null
    const key = `${sucId}-${prodId}`
    if (stockMap.has(key)) return stockMap.get(key) ?? 0
    if (isAdmin || (!isAdmin && Number(sucId) === user?.sucursalId)) return 0
    return null
  }

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return movimientos.filter((m) => {
      if (tipoFiltro && m.tipo !== tipoFiltro) return false
      if (!q) return true
      return (
        m.productoNombre.toLowerCase().includes(q) ||
        m.productoSku.toLowerCase().includes(q) ||
        m.motivo.toLowerCase().includes(q) ||
        m.usuarioNombre.toLowerCase().includes(q) ||
        m.sucursalNombre.toLowerCase().includes(q)
      )
    })
  }, [movimientos, tipoFiltro, busqueda])

  const openMovimientoModal = () => {
    const defaultSucursal = isAdmin
      ? String(sucursalFiltro || sucursalesActivas[0]?.id || '')
      : String(user?.sucursalId ?? '')
    setMovSucursalId(defaultSucursal)
    setMovProductoId(String(productosActivos[0]?.id ?? ''))
    setMovTipo('ENTRADA')
    setMovCantidad('1')
    setMovMotivo('')
    setMovError(null)
    setMovOpen(true)
  }

  const openTraspasoModal = () => {
    const origen = isAdmin
      ? String(sucursalFiltro || sucursalesActivas[0]?.id || '')
      : String(user?.sucursalId ?? '')
    const destino = sucursalesActivas.find((s) => String(s.id) !== origen)
    setTrasOrigenId(origen)
    setTrasDestinoId(destino ? String(destino.id) : '')
    setTrasProductoId(String(productosActivos[0]?.id ?? ''))
    setTrasCantidad('1')
    setTrasMotivo('')
    setTrasError(null)
    setTrasOpen(true)
  }

  const movStockActual = getStockConocido(movSucursalId, movProductoId)
  const trasStockOrigen = getStockConocido(trasOrigenId, trasProductoId)
  const trasStockDestino = getStockConocido(trasDestinoId, trasProductoId)

  const handleSubmitMovimiento = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cantidad = Number(movCantidad)
    const motivo = movMotivo.trim()

    if (!movSucursalId) {
      setMovError('Selecciona una sucursal.')
      return
    }
    if (!movProductoId) {
      setMovError('Selecciona un producto.')
      return
    }
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      setMovError('La cantidad debe ser un número entero mayor a 0.')
      return
    }
    if (movTipo === 'AJUSTE_SALIDA' && movStockActual !== null && cantidad > movStockActual) {
      setMovError(`Stock insuficiente. Disponible: ${movStockActual}.`)
      return
    }
    if (!motivo) {
      setMovError('El motivo es obligatorio.')
      return
    }

    setMovError(null)
    setMovSaving(true)
    try {
      await registrarMovimiento({
        sucursalId: Number(movSucursalId),
        productoId: Number(movProductoId),
        tipo: movTipo,
        cantidad,
        motivo,
      })
      toast.success('Movimiento registrado y stock actualizado.')
      setMovOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo registrar el movimiento.')
      setMovError(msg)
      toast.error(msg)
    } finally {
      setMovSaving(false)
    }
  }

  const handleSubmitTraspaso = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const cantidad = Number(trasCantidad)
    const motivo = trasMotivo.trim()

    if (!trasOrigenId || !trasDestinoId) {
      setTrasError('Selecciona las sucursales de origen y destino.')
      return
    }
    if (trasOrigenId === trasDestinoId) {
      setTrasError('La sucursal de origen y destino deben ser distintas.')
      return
    }
    if (!trasProductoId) {
      setTrasError('Selecciona un producto.')
      return
    }
    if (!Number.isInteger(cantidad) || cantidad < 1) {
      setTrasError('La cantidad debe ser un número entero mayor a 0.')
      return
    }
    if (trasStockOrigen !== null && cantidad > trasStockOrigen) {
      setTrasError(`Stock insuficiente en la sucursal de origen. Disponible: ${trasStockOrigen}.`)
      return
    }
    if (!motivo) {
      setTrasError('El motivo del traspaso es obligatorio.')
      return
    }

    setTrasError(null)
    setTrasSaving(true)
    try {
      await registrarTraspaso({
        sucursalOrigenId: Number(trasOrigenId),
        sucursalDestinoId: Number(trasDestinoId),
        productoId: Number(trasProductoId),
        cantidad,
        motivo,
      })
      toast.success('Traspaso completado en ambas sucursales.')
      setTrasOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo completar el traspaso.')
      setTrasError(msg)
      toast.error(msg)
    } finally {
      setTrasSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Movimientos y traspasos
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Kardex de entradas, ajustes, salidas por venta y traspasos entre sucursales.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setReloadTick((n) => n + 1)}
            disabled={loading}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Actualizar
          </button>
          <button
            type="button"
            onClick={openTraspasoModal}
            className="inline-flex items-center gap-2 rounded-lg border border-indigo-200 bg-indigo-50 px-4 py-2 text-sm font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <ArrowLeftRight className="h-4 w-4" />
            Nuevo traspaso
          </button>
          <button
            type="button"
            onClick={openMovimientoModal}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Registrar movimiento
          </button>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por producto, SKU, motivo o usuario..."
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
            value={tipoFiltro}
            onChange={(e) => setTipoFiltro(e.target.value as TipoMovimiento | '')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todos los tipos</option>
            {(Object.keys(TIPO_META) as TipoMovimiento[]).map((tipo) => (
              <option key={tipo} value={tipo}>
                {TIPO_META[tipo].label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && movimientos.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando movimientos...
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <ArrowLeftRight className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">Sin movimientos registrados</p>
            <p className="text-xs text-slate-500">
              Prueba cambiando los filtros o registra una entrada o traspaso.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Fecha</th>
                  <th className="px-5 py-3">Producto</th>
                  <th className="px-5 py-3">Sucursal</th>
                  <th className="px-5 py-3">Tipo</th>
                  <th className="px-5 py-3 text-right">Cantidad</th>
                  <th className="px-5 py-3 text-center">Stock</th>
                  <th className="px-5 py-3">Motivo</th>
                  <th className="px-5 py-3">Usuario</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((m) => {
                  const meta = TIPO_META[m.tipo]
                  return (
                    <tr key={m.id} className="transition hover:bg-slate-50/70">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500">
                        {formatDateTime(m.creadoEn)}
                      </td>
                      <td className="px-5 py-3">
                        <p className="font-medium text-slate-900">{m.productoNombre}</p>
                        <p className="font-mono text-xs text-slate-500">{m.productoSku}</p>
                      </td>
                      <td className="px-5 py-3 text-slate-700">{m.sucursalNombre}</td>
                      <td className="px-5 py-3">
                        <span
                          className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td
                        className={`px-5 py-3 text-right font-semibold ${
                          meta.isPositive ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {meta.isPositive ? '+' : '-'}
                        {formatNumber(m.cantidad)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-center font-mono text-xs text-slate-600">
                        {m.stockAnterior} → <span className="font-semibold text-slate-900">{m.stockNuevo}</span>
                      </td>
                      <td className="max-w-xs px-5 py-3 text-xs text-slate-600">{m.motivo}</td>
                      <td className="px-5 py-3 text-xs text-slate-600">{m.usuarioNombre}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal: Registrar movimiento */}
      <Modal
        open={movOpen}
        title="Registrar movimiento"
        subtitle="Entradas y ajustes manuales de stock por sucursal."
        onClose={() => setMovOpen(false)}
        maxWidth="md"
      >
        <form onSubmit={handleSubmitMovimiento} className="space-y-4" noValidate>
          {movError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {movError}
            </div>
          )}

          <div>
            <label htmlFor="mov-sucursal" className="mb-1.5 block text-sm font-medium text-slate-700">
              Sucursal <span className="text-red-500">*</span>
            </label>
            {isAdmin ? (
              <select
                id="mov-sucursal"
                value={movSucursalId}
                onChange={(e) => setMovSucursalId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              >
                <option value="">Selecciona una sucursal</option>
                {sucursalesActivas.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.nombre}
                  </option>
                ))}
              </select>
            ) : (
              <input
                type="text"
                readOnly
                value={user?.sucursalNombre ?? 'Sucursal asignada'}
                className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
              />
            )}
          </div>

          <div>
            <label htmlFor="mov-producto" className="mb-1.5 block text-sm font-medium text-slate-700">
              Producto <span className="text-red-500">*</span>
            </label>
            <select
              id="mov-producto"
              value={movProductoId}
              onChange={(e) => setMovProductoId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            >
              <option value="">Selecciona un producto</option>
              {productosActivos.map((p) => (
                <option key={p.id} value={String(p.id)}>
                  {p.sku} — {p.nombre}
                </option>
              ))}
            </select>
            {movStockActual !== null && (
              <p className="mt-1 text-xs text-slate-500">
                Stock actual en esta sucursal:{' '}
                <span className="font-semibold text-slate-800">
                  {formatNumber(movStockActual)} uds
                </span>
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="mov-tipo" className="mb-1.5 block text-sm font-medium text-slate-700">
                Tipo <span className="text-red-500">*</span>
              </label>
              <select
                id="mov-tipo"
                value={movTipo}
                onChange={(e) => setMovTipo(e.target.value as TipoMovimientoManual)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                {TIPOS_MANUALES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="mov-cantidad"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Cantidad <span className="text-red-500">*</span>
              </label>
              <input
                id="mov-cantidad"
                type="number"
                min="1"
                step="1"
                value={movCantidad}
                onChange={(e) => setMovCantidad(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          </div>

          <p className="-mt-2 text-xs text-slate-500">
            {TIPOS_MANUALES.find((t) => t.value === movTipo)?.hint}
          </p>

          <div>
            <label htmlFor="mov-motivo" className="mb-1.5 block text-sm font-medium text-slate-700">
              Motivo <span className="text-red-500">*</span>
            </label>
            <textarea
              id="mov-motivo"
              rows={2}
              maxLength={255}
              value={movMotivo}
              onChange={(e) => setMovMotivo(e.target.value)}
              placeholder="Ej. Compra factura #1042 o ajuste por conteo físico"
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setMovOpen(false)}
              disabled={movSaving}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={movSaving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {movSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Registrar movimiento
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal: Nuevo traspaso */}
      <Modal
        open={trasOpen}
        title="Traspaso entre sucursales"
        subtitle="Descuenta stock en origen y lo suma en destino de forma atómica."
        onClose={() => setTrasOpen(false)}
        maxWidth="md"
      >
        {sucursalesActivas.length < 2 ? (
          <p className="text-sm text-slate-600">
            Se necesitan al menos 2 sucursales activas para realizar traspasos.
          </p>
        ) : (
          <form onSubmit={handleSubmitTraspaso} className="space-y-4" noValidate>
            {trasError && (
              <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
                {trasError}
              </div>
            )}

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="tras-origen"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Origen <span className="text-red-500">*</span>
                </label>
                {isAdmin ? (
                  <select
                    id="tras-origen"
                    value={trasOrigenId}
                    onChange={(e) => {
                      const nextOrigen = e.target.value
                      setTrasOrigenId(nextOrigen)
                      if (nextOrigen === trasDestinoId) {
                        const alt = sucursalesActivas.find((s) => String(s.id) !== nextOrigen)
                        setTrasDestinoId(alt ? String(alt.id) : '')
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    required
                  >
                    {sucursalesActivas.map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.nombre}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value={user?.sucursalNombre ?? 'Tu sucursal'}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700"
                  />
                )}
              </div>

              <div>
                <label
                  htmlFor="tras-destino"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Destino <span className="text-red-500">*</span>
                </label>
                <select
                  id="tras-destino"
                  value={trasDestinoId}
                  onChange={(e) => setTrasDestinoId(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  required
                >
                  <option value="">Selecciona destino</option>
                  {sucursalesActivas
                    .filter((s) => String(s.id) !== trasOrigenId)
                    .map((s) => (
                      <option key={s.id} value={String(s.id)}>
                        {s.nombre}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div>
              <label
                htmlFor="tras-producto"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Producto <span className="text-red-500">*</span>
              </label>
              <select
                id="tras-producto"
                value={trasProductoId}
                onChange={(e) => setTrasProductoId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              >
                <option value="">Selecciona un producto</option>
                {productosActivos.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.sku} — {p.nombre}
                  </option>
                ))}
              </select>
              <div className="mt-1 flex flex-wrap gap-x-4 text-xs text-slate-500">
                {trasStockOrigen !== null && (
                  <span>
                    Disponible en origen:{' '}
                    <span className="font-semibold text-slate-800">
                      {formatNumber(trasStockOrigen)} uds
                    </span>
                  </span>
                )}
                {trasStockDestino !== null && (
                  <span>
                    Actual en destino:{' '}
                    <span className="font-semibold text-slate-800">
                      {formatNumber(trasStockDestino)} uds
                    </span>
                  </span>
                )}
              </div>
            </div>

            <div>
              <label
                htmlFor="tras-cantidad"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Cantidad a transferir <span className="text-red-500">*</span>
              </label>
              <input
                id="tras-cantidad"
                type="number"
                min="1"
                step="1"
                value={trasCantidad}
                onChange={(e) => setTrasCantidad(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label
                htmlFor="tras-motivo"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Motivo <span className="text-red-500">*</span>
              </label>
              <textarea
                id="tras-motivo"
                rows={2}
                maxLength={255}
                value={trasMotivo}
                onChange={(e) => setTrasMotivo(e.target.value)}
                placeholder="Ej. Reabasto semanal por alta demanda"
                className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setTrasOpen(false)}
                disabled={trasSaving}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={trasSaving}
                className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
              >
                {trasSaving && <Loader2 className="h-4 w-4 animate-spin" />}
                Confirmar traspaso
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  )
}