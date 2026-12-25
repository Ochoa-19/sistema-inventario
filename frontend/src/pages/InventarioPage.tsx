import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowLeftRight,
  Boxes,
  Loader2,
  PackageX,
  RefreshCw,
  Search,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import { toast } from 'sonner'
import { getApiErrorMessage } from '../api/client'
import { getInventario, getInventarioPorSucursal } from '../api/operaciones'
import { getSucursales } from '../api/reportes'
import { useAuth } from '../context/AuthContext'
import type { InventarioSucursalResponse } from '../types/operaciones'
import type { SucursalResponse } from '../types/reportes'
import { formatDateTime, formatNumber } from '../utils/format'

type FiltroStock = 'todos' | 'bajo' | 'agotados' | 'ok'

export function InventarioPage() {
  const { user, hasRole } = useAuth()
  const isAdmin = user?.rol === 'ADMIN'
  const canMove = hasRole('ADMIN', 'GERENTE')

  const [items, setItems] = useState<InventarioSucursalResponse[]>([])
  const [sucursales, setSucursales] = useState<SucursalResponse[]>([])
  const [sucursalFiltro, setSucursalFiltro] = useState('')
  const [stockFiltro, setStockFiltro] = useState<FiltroStock>('todos')
  const [busqueda, setBusqueda] = useState('')
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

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
        ? getInventarioPorSucursal(Number(sucursalFiltro))
        : getInventario()

    request
      .then((data) => {
        if (active) setItems(data)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudo cargar el inventario.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [isAdmin, sucursalFiltro, reloadTick])

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return items.filter((item) => {
      if (stockFiltro === 'agotados' && item.stockActual > 0) return false
      if (stockFiltro === 'bajo' && !item.stockBajo) return false
      if (stockFiltro === 'ok' && item.stockBajo) return false
      if (!q) return true
      return (
        item.productoNombre.toLowerCase().includes(q) ||
        item.productoSku.toLowerCase().includes(q) ||
        item.sucursalNombre.toLowerCase().includes(q)
      )
    })
  }, [items, busqueda, stockFiltro])

  const resumen = useMemo(() => {
    let totalUnidades = 0
    let stockBajo = 0
    let agotados = 0
    for (const item of items) {
      totalUnidades += item.stockActual
      if (item.stockActual <= 0) agotados += 1
      else if (item.stockBajo) stockBajo += 1
    }
    return {
      registros: items.length,
      totalUnidades,
      enRiesgo: stockBajo,
      agotados,
    }
  }, [items])

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Inventario</h1>
          <p className="mt-1 text-sm text-slate-500">
            {isAdmin
              ? 'Existencias actuales por sucursal y alertas de reposición.'
              : `Existencias actuales en ${user?.sucursalNombre ?? 'tu sucursal'}.`}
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
          {canMove && (
            <Link
              to="/movimientos"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
            >
              <ArrowLeftRight className="h-4 w-4" />
              Movimientos y traspasos
            </Link>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Registros de inventario</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatNumber(resumen.registros)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Unidades totales</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatNumber(resumen.totalUnidades)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">En riesgo (stock bajo)</p>
            <AlertTriangle className="h-4 w-4 text-amber-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-amber-700">
            {formatNumber(resumen.enRiesgo)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <p className="text-xs font-medium text-slate-500">Agotados</p>
            <PackageX className="h-4 w-4 text-red-500" />
          </div>
          <p className="mt-1.5 text-2xl font-bold text-red-700">
            {formatNumber(resumen.agotados)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center lg:justify-between">
        <div className="relative flex-1 lg:max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por SKU, producto o sucursal..."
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
            value={stockFiltro}
            onChange={(e) => setStockFiltro(e.target.value as FiltroStock)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="todos">Todo el stock</option>
            <option value="bajo">Stock bajo (incluye agotados)</option>
            <option value="agotados">Solo agotados</option>
            <option value="ok">Stock saludable</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && items.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando inventario...
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Boxes className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">Sin registros para mostrar</p>
            <p className="text-xs text-slate-500">
              Ajusta los filtros o registra una entrada en Movimientos.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Producto</th>
                  <th className="px-5 py-3">Sucursal</th>
                  <th className="px-5 py-3 text-right">Stock actual</th>
                  <th className="px-5 py-3 text-right">Mínimo</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  <th className="px-5 py-3">Última actualización</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((item) => {
                  const agotado = item.stockActual <= 0
                  const badgeClass = agotado
                    ? 'bg-red-100 text-red-700'
                    : item.stockBajo
                      ? 'bg-amber-100 text-amber-700'
                      : 'bg-emerald-100 text-emerald-700'
                  const badgeText = agotado ? 'Agotado' : item.stockBajo ? 'Stock bajo' : 'OK'

                  return (
                    <tr key={item.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <p className="font-medium text-slate-900">{item.productoNombre}</p>
                        <p className="font-mono text-xs text-slate-500">{item.productoSku}</p>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">{item.sucursalNombre}</td>
                      <td className="px-5 py-3.5 text-right font-semibold text-slate-900">
                        {formatNumber(item.stockActual)}
                      </td>
                      <td className="px-5 py-3.5 text-right text-slate-600">
                        {formatNumber(item.stockMinimo)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${badgeClass}`}
                        >
                          {badgeText}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(item.actualizadoEn)}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}