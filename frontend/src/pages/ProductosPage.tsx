import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Loader2,
  Package,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createProducto,
  desactivarProducto,
  getCategorias,
  getProductos,
  getProveedores,
  reactivarProducto,
  updateProducto,
} from '../api/catalogos'
import { getApiErrorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type {
  CategoriaResponse,
  ProductoResponse,
  ProveedorResponse,
} from '../types/catalogos'
import { formatCurrency, formatNumber, formatPercent } from '../utils/format'

type FiltroEstado = 'todos' | 'activos' | 'inactivos'

interface FormState {
  sku: string
  nombre: string
  descripcion: string
  categoriaId: string
  proveedorId: string
  precioCompra: string
  precioVenta: string
  stockMinimo: string
}

const INITIAL_FORM: FormState = {
  sku: '',
  nombre: '',
  descripcion: '',
  categoriaId: '',
  proveedorId: '',
  precioCompra: '',
  precioVenta: '',
  stockMinimo: '5',
}

const MONEY_PATTERN = /^\d{1,10}(\.\d{1,2})?$/

function calcularMargen(compra: number, venta: number): number {
  if (venta <= 0) return 0
  return ((venta - compra) / venta) * 100
}

export function ProductosPage() {
  const { hasRole } = useAuth()
  const canEdit = hasRole('ADMIN', 'GERENTE')

  const [productos, setProductos] = useState<ProductoResponse[]>([])
  const [categorias, setCategorias] = useState<CategoriaResponse[]>([])
  const [proveedores, setProveedores] = useState<ProveedorResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [categoriaFiltro, setCategoriaFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('todos')

  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<ProductoResponse | null>(null)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [aDesactivar, setADesactivar] = useState<ProductoResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<number | null>(null)

  const handleReactivar = async (prod: ProductoResponse) => {
    setReactivatingId(prod.id)
    try {
      await reactivarProducto(prod.id)
      toast.success(`Producto "${prod.nombre}" reactivado.`)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo reactivar el producto.'))
    } finally {
      setReactivatingId(null)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getProductos(), getCategorias(), getProveedores()])
      .then(([resProd, resCat, resProv]) => {
        if (!active) return
        setProductos(resProd)
        setCategorias(resCat)
        setProveedores(resProv)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudo cargar el catálogo.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadTick])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return productos.filter((p) => {
      if (estadoFiltro === 'activos' && !p.activo) return false
      if (estadoFiltro === 'inactivos' && p.activo) return false
      if (categoriaFiltro && String(p.categoriaId) !== categoriaFiltro) return false
      if (!q) return true
      return (
        p.sku.toLowerCase().includes(q) ||
        p.nombre.toLowerCase().includes(q) ||
        p.categoriaNombre.toLowerCase().includes(q) ||
        p.proveedorNombre.toLowerCase().includes(q)
      )
    })
  }, [productos, busqueda, categoriaFiltro, estadoFiltro])

  const categoriasParaForm = useMemo(
    () => categorias.filter((c) => c.activo || c.id === editando?.categoriaId),
    [categorias, editando],
  )

  const proveedoresParaForm = useMemo(
    () => proveedores.filter((p) => p.activo || p.id === editando?.proveedorId),
    [proveedores, editando],
  )

  const previewCompra = Number(form.precioCompra)
  const previewVenta = Number(form.precioVenta)
  const mostrarPreviewMargen =
    form.precioCompra !== '' &&
    form.precioVenta !== '' &&
    Number.isFinite(previewCompra) &&
    Number.isFinite(previewVenta) &&
    previewVenta > 0

  const openCreate = () => {
    setEditando(null)
    setForm(INITIAL_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (prod: ProductoResponse) => {
    setEditando(prod)
    setForm({
      sku: prod.sku,
      nombre: prod.nombre,
      descripcion: prod.descripcion ?? '',
      categoriaId: String(prod.categoriaId),
      proveedorId: String(prod.proveedorId),
      precioCompra: String(prod.precioCompra),
      precioVenta: String(prod.precioVenta),
      stockMinimo: String(prod.stockMinimo ?? 0),
    })
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const sku = form.sku.trim()
    const nombre = form.nombre.trim()
    const descripcion = form.descripcion.trim()
    const compraRaw = form.precioCompra.trim()
    const ventaRaw = form.precioVenta.trim()
    const stockRaw = form.stockMinimo.trim()

    if (!sku) {
      setFormError('El SKU es obligatorio.')
      return
    }
    if (!nombre) {
      setFormError('El nombre del producto es obligatorio.')
      return
    }
    if (!form.categoriaId) {
      setFormError('Selecciona una categoría.')
      return
    }
    if (!form.proveedorId) {
      setFormError('Selecciona un proveedor.')
      return
    }
    if (!MONEY_PATTERN.test(compraRaw)) {
      setFormError('El precio de compra debe ser >= 0 y tener hasta 10 enteros y 2 decimales.')
      return
    }
    if (!MONEY_PATTERN.test(ventaRaw)) {
      setFormError('El precio de venta debe ser >= 0 y tener hasta 10 enteros y 2 decimales.')
      return
    }
    const stockMinimo = stockRaw === '' ? 0 : Number(stockRaw)
    if (!Number.isInteger(stockMinimo) || stockMinimo < 0) {
      setFormError('El stock mínimo debe ser un número entero mayor o igual a 0.')
      return
    }

    setFormError(null)
    setSaving(true)
    const payload = {
      sku,
      nombre,
      descripcion: descripcion || null,
      categoriaId: Number(form.categoriaId),
      proveedorId: Number(form.proveedorId),
      precioCompra: Number(compraRaw),
      precioVenta: Number(ventaRaw),
      stockMinimo,
    }

    try {
      if (editando) {
        await updateProducto(editando.id, payload)
        toast.success('Producto actualizado.')
      } else {
        await createProducto(payload)
        toast.success('Producto creado.')
      }
      setModalOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo guardar el producto.')
      setFormError(msg)
      toast.error(msg)
    } finally {
      setSaving(false)
    }
  }

  const handleDesactivar = async () => {
    if (!aDesactivar) return
    setDeactivating(true)
    try {
      await desactivarProducto(aDesactivar.id)
      toast.success(`Producto "${aDesactivar.nombre}" desactivado.`)
      setADesactivar(null)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo desactivar el producto.'))
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Productos</h1>
            {!canEdit && (
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Solo lectura
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Catálogo maestro de SKU, precios de compra/venta y umbrales de stock mínimo.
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
          {canEdit && (
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Nuevo producto
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por SKU, nombre, categoría o proveedor..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={categoriaFiltro}
            onChange={(e) => setCategoriaFiltro(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todas las categorías</option>
            {categorias.map((c) => (
              <option key={c.id} value={String(c.id)}>
                {c.nombre}
                {!c.activo ? ' (Inactiva)' : ''}
              </option>
            ))}
          </select>

          <select
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value as FiltroEstado)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="todos">Todos los estados</option>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && productos.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando productos...
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Package className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron productos</p>
            <p className="text-xs text-slate-500">
              Ajusta los filtros o da de alta un producto nuevo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Producto</th>
                  <th className="px-5 py-3">Categoría / Proveedor</th>
                  <th className="px-5 py-3 text-right">Costo</th>
                  <th className="px-5 py-3 text-right">Precio venta</th>
                  <th className="px-5 py-3 text-right">Margen</th>
                  <th className="px-5 py-3 text-right">Stock mín.</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  {canEdit && <th className="px-5 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((prod) => {
                  const margen = calcularMargen(prod.precioCompra, prod.precioVenta)
                  return (
                    <tr key={prod.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{prod.nombre}</p>
                        <p className="font-mono text-xs text-slate-500">{prod.sku}</p>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="text-slate-800">{prod.categoriaNombre}</p>
                        <p className="text-xs text-slate-500">{prod.proveedorNombre}</p>
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-600">
                        {formatCurrency(prod.precioCompra)}
                      </td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatCurrency(prod.precioVenta)}
                      </td>
                      <td
                        className={`px-5 py-3.5 text-right text-xs font-semibold ${
                          margen < 0 ? 'text-red-600' : 'text-emerald-700'
                        }`}
                      >
                        {formatPercent(margen)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-700">
                        {formatNumber(prod.stockMinimo)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            prod.activo
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {prod.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      {canEdit && (
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-1">
                            <button
                              type="button"
                              onClick={() => openEdit(prod)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                              title="Editar"
                              aria-label={`Editar ${prod.nombre}`}
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            {prod.activo ? (
                              <button
                                type="button"
                                onClick={() => setADesactivar(prod)}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                                title="Desactivar"
                                aria-label={`Desactivar ${prod.nombre}`}
                              >
                                <Ban className="h-4 w-4" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleReactivar(prod)}
                                disabled={reactivatingId !== null}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                                title="Reactivar"
                                aria-label={`Reactivar ${prod.nombre}`}
                              >
                                {reactivatingId === prod.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <RotateCcw className="h-4 w-4" />
                                )}
                              </button>
                            )}
                          </div>
                        </td>
                      )}
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editando ? 'Editar producto' : 'Nuevo producto'}
        subtitle={
          editando ? `SKU actual: ${editando.sku}` : 'El stock inicial por sucursal se ajusta en Movimientos.'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="xl"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="prod-sku" className="mb-1.5 block text-sm font-medium text-slate-700">
                SKU <span className="text-red-500">*</span>
              </label>
              <input
                id="prod-sku"
                type="text"
                maxLength={50}
                value={form.sku}
                onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                placeholder="MON-024"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div className="sm:col-span-2">
              <label
                htmlFor="prod-nombre"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Nombre <span className="text-red-500">*</span>
              </label>
              <input
                id="prod-nombre"
                type="text"
                maxLength={150}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder='Ej. Monitor 24" Full HD'
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prod-categoria"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Categoría <span className="text-red-500">*</span>
              </label>
              <select
                id="prod-categoria"
                value={form.categoriaId}
                onChange={(e) => setForm((f) => ({ ...f, categoriaId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              >
                <option value="">Selecciona una categoría</option>
                {categoriasParaForm.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.nombre}
                    {!c.activo ? ' (Inactiva)' : ''}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="prod-proveedor"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Proveedor <span className="text-red-500">*</span>
              </label>
              <select
                id="prod-proveedor"
                value={form.proveedorId}
                onChange={(e) => setForm((f) => ({ ...f, proveedorId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              >
                <option value="">Selecciona un proveedor</option>
                {proveedoresParaForm.map((p) => (
                  <option key={p.id} value={String(p.id)}>
                    {p.nombre}
                    {!p.activo ? ' (Inactivo)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="prod-compra"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Precio compra <span className="text-red-500">*</span>
              </label>
              <input
                id="prod-compra"
                type="number"
                min="0"
                step="0.01"
                value={form.precioCompra}
                onChange={(e) => setForm((f) => ({ ...f, precioCompra: e.target.value }))}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label
                htmlFor="prod-venta"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Precio venta <span className="text-red-500">*</span>
              </label>
              <input
                id="prod-venta"
                type="number"
                min="0"
                step="0.01"
                value={form.precioVenta}
                onChange={(e) => setForm((f) => ({ ...f, precioVenta: e.target.value }))}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label
                htmlFor="prod-minimo"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Stock mínimo
              </label>
              <input
                id="prod-minimo"
                type="number"
                min="0"
                step="1"
                value={form.stockMinimo}
                onChange={(e) => setForm((f) => ({ ...f, stockMinimo: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          {mostrarPreviewMargen && (
            <p
              className={`text-xs font-medium ${
                previewVenta < previewCompra ? 'text-amber-700' : 'text-emerald-700'
              }`}
            >
              {previewVenta < previewCompra
                ? `Atención: el precio de venta es menor al costo (margen ${formatPercent(calcularMargen(previewCompra, previewVenta))}).`
                : `Margen estimado: ${formatPercent(calcularMargen(previewCompra, previewVenta))} (${formatCurrency(previewVenta - previewCompra)} por unidad).`}
            </p>
          )}

          <div>
            <label
              htmlFor="prod-descripcion"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Descripción
            </label>
            <textarea
              id="prod-descripcion"
              rows={2}
              value={form.descripcion}
              onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))}
              placeholder="Características o especificaciones opcionales"
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              disabled={saving}
              className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" />}
              {editando ? 'Guardar cambios' : 'Crear producto'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(aDesactivar)}
        title="Desactivar producto"
        description={`¿Seguro que deseas desactivar "${aDesactivar?.nombre ?? ''}" (${aDesactivar?.sku ?? ''})? No podrá venderse ni recibir nuevos movimientos hasta que vuelva a reactivarse.`}
        confirmLabel="Desactivar"
        loading={deactivating}
        onConfirm={handleDesactivar}
        onClose={() => setADesactivar(null)}
      />
    </div>
  )
}