import { useEffect, useMemo, useState, type ComponentType } from 'react'
import {
  AlertTriangle,
  Banknote,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Loader2,
  Minus,
  Plus,
  Search,
  ShoppingCart,
  Trash2,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { getCategorias, getProductos } from '../api/catalogos'
import { getApiErrorMessage } from '../api/client'
import { getInventario, registrarVenta } from '../api/operaciones'
import { getSucursales } from '../api/reportes'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type { CategoriaResponse, ProductoResponse } from '../types/catalogos'
import type {
  InventarioSucursalResponse,
  MetodoPago,
  VentaResponse,
} from '../types/operaciones'
import type { SucursalResponse } from '../types/reportes'
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format'

interface CartItem {
  producto: ProductoResponse
  cantidad: number
}

const METODOS_PAGO: {
  id: MetodoPago
  label: string
  icon: ComponentType<{ className?: string }>
}[] = [
  { id: 'EFECTIVO', label: 'Efectivo', icon: Banknote },
  { id: 'TARJETA', label: 'Tarjeta', icon: CreditCard },
  { id: 'TRANSFERENCIA', label: 'Transfer.', icon: Landmark },
]

export function PuntoVentaPage() {
  const { user } = useAuth()
  const isAdmin = user?.rol === 'ADMIN'

  const [productos, setProductos] = useState<ProductoResponse[]>([])
  const [categorias, setCategorias] = useState<CategoriaResponse[]>([])
  const [inventario, setInventario] = useState<InventarioSucursalResponse[]>([])
  const [sucursales, setSucursales] = useState<SucursalResponse[]>([])
  const [loading, setLoading] = useState(true)

  const [sucursalId, setSucursalId] = useState<number | null>(
    isAdmin ? null : (user?.sucursalId ?? null),
  )
  const [busqueda, setBusqueda] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')

  const [cart, setCart] = useState<CartItem[]>([])
  const [metodoPago, setMetodoPago] = useState<MetodoPago>('EFECTIVO')
  const [efectivoRecibido, setEfectivoRecibido] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [recibo, setRecibo] = useState<VentaResponse | null>(null)

  const cargarInventario = async () => {
    const data = await getInventario()
    setInventario(data)
  }

  useEffect(() => {
    let active = true
    setLoading(true)

    const baseRequests = Promise.all([getProductos(), getCategorias(), getInventario()])
    const sucursalesRequest = isAdmin ? getSucursales() : Promise.resolve<SucursalResponse[]>([])

    Promise.all([baseRequests, sucursalesRequest])
      .then(([[resProd, resCat, resInv], resSuc]) => {
        if (!active) return
        setProductos(resProd.filter((p) => p.activo))
        setCategorias(resCat.filter((c) => c.activo))
        setInventario(resInv)
        if (isAdmin) {
          const activas = resSuc.filter((s) => s.activo)
          setSucursales(activas)
          setSucursalId((prev) => prev ?? activas[0]?.id ?? null)
        }
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudo inicializar el punto de venta.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAdmin])

  const stockMap = useMemo(() => {
    const map = new Map<string, number>()
    for (const row of inventario) {
      map.set(`${row.sucursalId}-${row.productoId}`, row.stockActual)
    }
    return map
  }, [inventario])

  const getStock = (productoId: number): number => {
    if (!sucursalId) return 0
    return stockMap.get(`${sucursalId}-${productoId}`) ?? 0
  }

  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return productos.filter((p) => {
      if (categoriaFiltro && String(p.categoriaId) !== categoriaFiltro) return false
      if (!q) return true
      return p.nombre.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q)
    })
  }, [productos, busqueda, categoriaFiltro])

  const total = useMemo(
    () => cart.reduce((acc, item) => acc + item.producto.precioVenta * item.cantidad, 0),
    [cart],
  )

  const totalUnidades = useMemo(
    () => cart.reduce((acc, item) => acc + item.cantidad, 0),
    [cart],
  )

  const hayExcesoStock = useMemo(
    () => cart.some((item) => item.cantidad > getStock(item.producto.id)),
    [cart, stockMap, sucursalId],
  )

  const addToCart = (producto: ProductoResponse) => {
    const disponible = getStock(producto.id)
    if (disponible <= 0) {
      toast.error(`Sin stock disponible de "${producto.nombre}".`)
      return
    }
    setCart((prev) => {
      const existing = prev.find((item) => item.producto.id === producto.id)
      if (existing) {
        if (existing.cantidad >= disponible) {
          toast.warning(`Stock máximo alcanzado (${disponible} uds) para ${producto.nombre}.`)
          return prev
        }
        return prev.map((item) =>
          item.producto.id === producto.id
            ? { ...item, cantidad: item.cantidad + 1 }
            : item,
        )
      }
      return [...prev, { producto, cantidad: 1 }]
    })
  }

  const updateCantidad = (productoId: number, nextQty: number) => {
    const disponible = getStock(productoId)
    if (nextQty <= 0) {
      setCart((prev) => prev.filter((item) => item.producto.id !== productoId))
      return
    }
    const finalQty = disponible > 0 ? Math.min(nextQty, disponible) : nextQty
    setCart((prev) =>
      prev.map((item) =>
        item.producto.id === productoId ? { ...item, cantidad: finalQty } : item,
      ),
    )
  }

  const removeFromCart = (productoId: number) => {
    setCart((prev) => prev.filter((item) => item.producto.id !== productoId))
  }

  const montoRecibido = Number(efectivoRecibido)
  const mostrarCalculoCambio =
    metodoPago === 'EFECTIVO' &&
    efectivoRecibido.trim() !== '' &&
    Number.isFinite(montoRecibido) &&
    total > 0

  const handleConfirmarVenta = async () => {
    if (!sucursalId) {
      toast.error('Selecciona una sucursal antes de registrar la venta.')
      return
    }
    if (cart.length === 0) {
      toast.error('Agrega al menos un producto al ticket.')
      return
    }
    if (hayExcesoStock) {
      toast.error('Ajusta los productos que exceden el stock disponible.')
      return
    }

    setSubmitting(true)
    try {
      const venta = await registrarVenta({
        sucursalId,
        metodoPago,
        items: cart.map((item) => ({
          productoId: item.producto.id,
          cantidad: item.cantidad,
        })),
      })
      setRecibo(venta)
      setCart([])
      setEfectivoRecibido('')
      toast.success(`Venta ${venta.folio} registrada con éxito.`)
      await cargarInventario().catch(() => {})
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo registrar la venta.'))
    } finally {
      setSubmitting(false)
    }
  }

  const nombreSucursalActual = isAdmin
    ? (sucursales.find((s) => s.id === sucursalId)?.nombre ?? 'Sin seleccionar')
    : (user?.sucursalNombre ?? 'Tu sucursal')

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Punto de venta</h1>
          <p className="mt-1 text-sm text-slate-500">
            Sucursal activa: <span className="font-medium text-slate-700">{nombreSucursalActual}</span>
          </p>
        </div>

        <Link
          to="/ventas"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
        >
          Ver historial
        </Link>
      </div>

      {loading ? (
        <div className="flex h-64 items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-sm text-slate-500 shadow-sm">
          <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
          Cargando catálogo y existencias...
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Catálogo */}
          <div className="space-y-4 lg:col-span-7 xl:col-span-8">
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar producto por nombre o SKU..."
                  className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                />
              </div>

              <select
                value={categoriaFiltro}
                onChange={(e) => setCategoriaFiltro(e.target.value)}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="">Todas las categorías</option>
                {categorias.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nombre}
                  </option>
                ))}
              </select>
            </div>

            {productosFiltrados.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center text-sm text-slate-500">
                No se encontraron productos activos para esa búsqueda.
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
                {productosFiltrados.map((prod) => {
                  const stock = getStock(prod.id)
                  const enCarrito = cart.find((c) => c.producto.id === prod.id)?.cantidad ?? 0
                  const agotado = stock <= 0
                  const bajo = !agotado && stock <= prod.stockMinimo

                  return (
                    <div
                      key={prod.id}
                      className={`flex flex-col justify-between rounded-2xl border bg-white p-4 shadow-sm transition ${
                        agotado
                          ? 'border-slate-200 opacity-70'
                          : enCarrito > 0
                            ? 'border-indigo-300 ring-1 ring-indigo-200'
                            : 'border-slate-200 hover:border-indigo-200'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-mono text-[11px] font-medium text-slate-500">
                            {prod.sku}
                          </span>
                          <span
                            className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                              agotado
                                ? 'bg-red-100 text-red-700'
                                : bajo
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-emerald-100 text-emerald-700'
                            }`}
                          >
                            {agotado ? 'Sin stock' : `${formatNumber(stock)} uds`}
                          </span>
                        </div>
                        <h3 className="mt-2 line-clamp-2 text-sm font-semibold text-slate-900">
                          {prod.nombre}
                        </h3>
                        <p className="mt-0.5 text-xs text-slate-500">{prod.categoriaNombre}</p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2">
                        <span className="text-lg font-bold text-slate-900">
                          {formatCurrency(prod.precioVenta)}
                        </span>
                        <button
                          type="button"
                          disabled={agotado || enCarrito >= stock}
                          onClick={() => addToCart(prod)}
                          className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:bg-slate-200 disabled:text-slate-500"
                        >
                          <Plus className="h-3.5 w-3.5" />
                          {enCarrito > 0 ? `Agregar (${enCarrito})` : 'Agregar'}
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Ticket / Carrito */}
          <div className="lg:col-span-5 xl:col-span-4">
            <div className="sticky top-22 flex flex-col rounded-2xl border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-4">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <ShoppingCart className="h-5 w-5 text-indigo-600" />
                    <h2 className="text-base font-semibold text-slate-900">Ticket actual</h2>
                    <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-xs font-semibold text-indigo-700">
                      {formatNumber(totalUnidades)} uds
                    </span>
                  </div>
                  {cart.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setCart([])}
                      className="text-xs font-medium text-slate-500 transition hover:text-red-600"
                    >
                      Vaciar
                    </button>
                  )}
                </div>

                {isAdmin ? (
                  <div className="mt-3">
                    <label
                      htmlFor="pos-sucursal"
                      className="mb-1 block text-xs font-medium text-slate-600"
                    >
                      Sucursal de venta
                    </label>
                    <select
                      id="pos-sucursal"
                      value={sucursalId ?? ''}
                      onChange={(e) => setSucursalId(e.target.value ? Number(e.target.value) : null)}
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                    >
                      {sucursales.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                ) : (
                  <div className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                    <Building2 className="h-3.5 w-3.5 text-slate-500" />
                    {user?.sucursalNombre ?? 'Sucursal asignada'}
                  </div>
                )}
              </div>

              <div className="max-h-80 divide-y divide-slate-100 overflow-y-auto px-4">
                {cart.length === 0 ? (
                  <div className="py-10 text-center text-sm text-slate-500">
                    Agrega productos desde el catálogo para iniciar la venta.
                  </div>
                ) : (
                  cart.map((item) => {
                    const disponible = getStock(item.producto.id)
                    const excede = item.cantidad > disponible
                    return (
                      <div key={item.producto.id} className="space-y-2 py-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-slate-900">
                              {item.producto.nombre}
                            </p>
                            <p className="text-xs text-slate-500">
                              {formatCurrency(item.producto.precioVenta)} c/u
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.producto.id)}
                            className="rounded-md p-1 text-slate-400 transition hover:bg-red-50 hover:text-red-600"
                            aria-label={`Quitar ${item.producto.nombre}`}
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between">
                          <div className="inline-flex items-center rounded-lg border border-slate-300 bg-white">
                            <button
                              type="button"
                              onClick={() => updateCantidad(item.producto.id, item.cantidad - 1)}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100"
                              aria-label="Disminuir cantidad"
                            >
                              <Minus className="h-3.5 w-3.5" />
                            </button>
                            <input
                              type="number"
                              min={1}
                              max={Math.max(1, disponible)}
                              value={item.cantidad}
                              onChange={(e) => {
                                const val = Number(e.target.value)
                                if (Number.isInteger(val)) updateCantidad(item.producto.id, val)
                              }}
                              className="w-12 border-x border-slate-200 py-1 text-center text-xs font-semibold text-slate-900 outline-none"
                            />
                            <button
                              type="button"
                              disabled={item.cantidad >= disponible}
                              onClick={() => updateCantidad(item.producto.id, item.cantidad + 1)}
                              className="px-2 py-1 text-slate-600 hover:bg-slate-100 disabled:opacity-40"
                              aria-label="Aumentar cantidad"
                            >
                              <Plus className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <span className="text-sm font-semibold text-slate-900">
                            {formatCurrency(item.producto.precioVenta * item.cantidad)}
                          </span>
                        </div>

                        {excede && (
                          <div className="flex items-center justify-between gap-2 rounded-md bg-red-50 px-2.5 py-1.5 text-xs text-red-700">
                            <span className="flex items-center gap-1">
                              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                              Stock disponible: {disponible}
                            </span>
                            {disponible > 0 ? (
                              <button
                                type="button"
                                onClick={() => updateCantidad(item.producto.id, disponible)}
                                className="font-semibold underline"
                              >
                                Ajustar
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => removeFromCart(item.producto.id)}
                                className="font-semibold underline"
                              >
                                Quitar
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    )
                  })
                )}
              </div>

              <div className="space-y-4 border-t border-slate-200 p-4">
                <div>
                  <span className="mb-2 block text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Método de pago
                  </span>
                  <div className="grid grid-cols-3 gap-2">
                    {METODOS_PAGO.map((m) => {
                      const Icon = m.icon
                      const active = metodoPago === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => setMetodoPago(m.id)}
                          className={`flex flex-col items-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-semibold transition ${
                            active
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                              : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                          }`}
                        >
                          <Icon className="h-4 w-4" />
                          {m.label}
                        </button>
                      )
                    })}
                  </div>
                </div>

                {metodoPago === 'EFECTIVO' && cart.length > 0 && (
                  <div className="space-y-1.5 rounded-xl bg-slate-50 p-3">
                    <label
                      htmlFor="pos-recibido"
                      className="block text-xs font-medium text-slate-600"
                    >
                      Efectivo recibido (opcional)
                    </label>
                    <input
                      id="pos-recibido"
                      type="number"
                      min="0"
                      step="0.01"
                      value={efectivoRecibido}
                      onChange={(e) => setEfectivoRecibido(e.target.value)}
                      placeholder="0.00"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
                    />
                    {mostrarCalculoCambio && (
                      <p
                        className={`text-xs font-semibold ${
                          montoRecibido >= total ? 'text-emerald-700' : 'text-amber-700'
                        }`}
                      >
                        {montoRecibido >= total
                          ? `Cambio: ${formatCurrency(montoRecibido - total)}`
                          : `Faltan: ${formatCurrency(total - montoRecibido)}`}
                      </p>
                    )}
                  </div>
                )}

                <div className="flex items-baseline justify-between border-t border-slate-100 pt-3">
                  <span className="text-sm font-medium text-slate-600">Total a cobrar</span>
                  <span className="text-2xl font-bold tracking-tight text-slate-900">
                    {formatCurrency(total)}
                  </span>
                </div>

                {hayExcesoStock && (
                  <p className="text-xs font-medium text-red-600">
                    Ajusta las cantidades que exceden el stock de la sucursal seleccionada.
                  </p>
                )}

                <button
                  type="button"
                  disabled={cart.length === 0 || submitting || hayExcesoStock || !sucursalId}
                  onClick={handleConfirmarVenta}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Procesando venta...
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="h-4 w-4" />
                      Confirmar venta
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal: Recibo de venta registrada */}
      <Modal
        open={Boolean(recibo)}
        title="Venta registrada"
        subtitle={recibo ? `Folio: ${recibo.folio}` : undefined}
        onClose={() => setRecibo(null)}
        maxWidth="md"
      >
        {recibo && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-emerald-800">
              <CheckCircle2 className="h-5 w-5 shrink-0" />
              <div className="text-sm">
                <p className="font-semibold">Cobro completado ({recibo.metodoPago})</p>
                <p className="text-xs text-emerald-700">
                  {recibo.sucursalNombre} · {formatDateTime(recibo.creadoEn)}
                </p>
              </div>
            </div>

            <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
              {recibo.detalles.map((d) => (
                <div key={d.id} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-slate-900">{d.productoNombre}</p>
                    <p className="text-xs text-slate-500">
                      {d.cantidad} × {formatCurrency(d.precioUnitario)}
                    </p>
                  </div>
                  <span className="font-semibold text-slate-900">
                    {formatCurrency(d.subtotal)}
                  </span>
                </div>
              ))}
              <div className="flex items-center justify-between bg-slate-50 px-4 py-3 font-bold text-slate-900">
                <span>Total</span>
                <span className="text-lg">{formatCurrency(recibo.total)}</span>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-1">
              <Link
                to="/ventas"
                onClick={() => setRecibo(null)}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
              >
                Ir al historial
              </Link>
              <button
                type="button"
                onClick={() => setRecibo(null)}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
              >
                Nueva venta
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}