
import { useEffect, useMemo, useState } from 'react'
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  Building2,
  Calendar,
  DollarSign,
  Loader2,
  PackageX,
  Receipt,
  RefreshCw,
  TrendingUp,
} from 'lucide-react'
import { Link } from 'react-router-dom'
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { toast } from 'sonner'
import { getApiErrorMessage } from '../api/client'
import {
  getResumenVentas,
  getStockBajo,
  getSucursales,
  getTopProductos,
  getValorInventario,
} from '../api/reportes'
import { useAuth } from '../context/AuthContext'
import type {
  ResumenVentasResponse,
  StockBajoReporteResponse,
  SucursalResponse,
  TopProductoResponse,
  ValorInventarioResponse,
} from '../types/reportes'
import {
  formatCompactCurrency,
  formatCurrency,
  formatNumber,
  formatPercent,
  toLocalDateInput,
} from '../utils/format'

type PeriodoPreset = 'todo' | 'hoy' | '7d' | '30d' | 'mes' | 'custom'
type MetricaTop = 'unidades' | 'ingresos'

const PRESETS: { id: Exclude<PeriodoPreset, 'custom'>; label: string }[] = [
  { id: 'todo', label: 'Todo' },
  { id: 'hoy', label: 'Hoy' },
  { id: '7d', label: '7 días' },
  { id: '30d', label: '30 días' },
  { id: 'mes', label: 'Este mes' },
]

function calcularRangoPreset(preset: Exclude<PeriodoPreset, 'custom'>): {
  desde: string
  hasta: string
} {
  if (preset === 'todo') {
    return { desde: '', hasta: '' }
  }
  const hoy = new Date()
  const hasta = toLocalDateInput(hoy)

  if (preset === 'hoy') {
    return { desde: hasta, hasta }
  }
  if (preset === '7d') {
    const inicio = new Date(hoy)
    inicio.setDate(hoy.getDate() - 6)
    return { desde: toLocalDateInput(inicio), hasta }
  }
  if (preset === '30d') {
    const inicio = new Date(hoy)
    inicio.setDate(hoy.getDate() - 29)
    return { desde: toLocalDateInput(inicio), hasta }
  }
  const inicioMes = new Date(hoy.getFullYear(), hoy.getMonth(), 1)
  return { desde: toLocalDateInput(inicioMes), hasta }
}

function truncarTexto(texto: string, max = 22): string {
  return texto.length > max ? `${texto.slice(0, max - 1)}…` : texto
}

function pluralizar(
  cantidad: number | null | undefined,
  singular: string,
  plural: string,
): string {
  return Number(cantidad ?? 0) === 1 ? singular : plural
}

export function DashboardPage() {
  const { user } = useAuth()
  const isAdmin = user?.rol === 'ADMIN'

  const [preset, setPreset] = useState<PeriodoPreset>('todo')
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [sucursalId, setSucursalId] = useState('')
  const [limiteTop, setLimiteTop] = useState(5)
  const [metricaTop, setMetricaTop] = useState<MetricaTop>('unidades')
  const [reloadTick, setReloadTick] = useState(0)

  const [sucursales, setSucursales] = useState<SucursalResponse[]>([])
  const [resumen, setResumen] = useState<ResumenVentasResponse | null>(null)
  const [topProductos, setTopProductos] = useState<TopProductoResponse[]>([])
  const [valorInventario, setValorInventario] = useState<ValorInventarioResponse | null>(null)
  const [stockBajo, setStockBajo] = useState<StockBajoReporteResponse | null>(null)

  const [loading, setLoading] = useState(true)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  const rangoInvalido = Boolean(desde && hasta && desde > hasta)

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
    if (rangoInvalido) {
      setErrorMessage("La fecha 'Desde' no puede ser posterior a 'Hasta'.")
      setLoading(false)
      return
    }

    let active = true
    const sucursalFiltro = isAdmin && sucursalId ? Number(sucursalId) : undefined
    const filtroVentas = {
      desde: desde || undefined,
      hasta: hasta || undefined,
      sucursalId: sucursalFiltro,
    }

    setLoading(true)
    setErrorMessage(null)

    Promise.all([
      getResumenVentas(filtroVentas),
      getTopProductos({ ...filtroVentas, limite: limiteTop }),
      getValorInventario(sucursalFiltro),
      getStockBajo(sucursalFiltro),
    ])
      .then(([resVentas, resTop, resValor, resStock]) => {
        if (!active) return
        setResumen(resVentas)
        setTopProductos(resTop)
        setValorInventario(resValor)
        setStockBajo(resStock)
      })
      .catch((err) => {
        if (!active) return
        const msg = getApiErrorMessage(err, 'No se pudieron cargar los reportes del dashboard.')
        setErrorMessage(msg)
        toast.error(msg)
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [desde, hasta, sucursalId, limiteTop, isAdmin, rangoInvalido, reloadTick])

  const handleSelectPreset = (nextPreset: Exclude<PeriodoPreset, 'custom'>) => {
    const rango = calcularRangoPreset(nextPreset)
    setPreset(nextPreset)
    setDesde(rango.desde)
    setHasta(rango.hasta)
  }

  const topChartData = useMemo(
    () =>
      topProductos.map((item) => ({
        ...item,
        label: truncarTexto(item.nombre, 20),
      })),
    [topProductos],
  )

  const valorChartData = valorInventario?.porSucursal ?? []

  const descripcionPeriodo = useMemo(() => {
    if (desde && hasta) return `${desde} al ${hasta}`
    if (desde) return `Desde ${desde}`
    if (hasta) return `Hasta ${hasta}`
    return 'Histórico completo'
  }, [desde, hasta])

  const nombreSucursalActiva =
    resumen?.sucursalNombre ??
    valorInventario?.sucursalNombre ??
    (isAdmin ? 'Todas las sucursales' : (user?.sucursalNombre ?? 'Tu sucursal'))

  const primeraCarga = loading && !resumen && !valorInventario

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      {/* Encabezado */}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">
            Dashboard ejecutivo
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            {nombreSucursalActiva} · {descripcionPeriodo}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setReloadTick((prev) => prev + 1)}
          disabled={loading}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Actualizar
        </button>
      </div>

      {/* Filtros */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2">
            <span className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <Calendar className="h-3.5 w-3.5" />
              Periodo de ventas
            </span>
            <div className="flex flex-wrap gap-1.5">
              {PRESETS.map((item) => {
                const activo = preset === item.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectPreset(item.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      activo
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {item.label}
                  </button>
                )
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:flex lg:flex-wrap lg:items-end">
            <div>
              <label
                htmlFor="dash-desde"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Desde
              </label>
              <input
                id="dash-desde"
                type="date"
                value={desde}
                onChange={(e) => {
                  setPreset('custom')
                  setDesde(e.target.value)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="dash-hasta"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Hasta
              </label>
              <input
                id="dash-hasta"
                type="date"
                value={hasta}
                onChange={(e) => {
                  setPreset('custom')
                  setHasta(e.target.value)
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            {isAdmin ? (
              <div>
                <label
                  htmlFor="dash-sucursal"
                  className="mb-1 block text-xs font-medium text-slate-600"
                >
                  Sucursal
                </label>
                <select
                  id="dash-sucursal"
                  value={sucursalId}
                  onChange={(e) => setSucursalId(e.target.value)}
                  className="w-full min-w-44 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                >
                  <option value="">Todas las sucursales</option>
                  {sucursales.map((s) => (
                    <option key={s.id} value={String(s.id)}>
                      {s.nombre}
                      {!s.activo ? ' (Inactiva)' : ''}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <span className="mb-1 block text-xs font-medium text-slate-600">Sucursal</span>
                <div className="inline-flex h-[34px] items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm text-slate-700">
                  <Building2 className="h-3.5 w-3.5 text-slate-500" />
                  {user?.sucursalNombre ?? 'Asignada'}
                </div>
              </div>
            )}

            <div>
              <label
                htmlFor="dash-limite"
                className="mb-1 block text-xs font-medium text-slate-600"
              >
                Top productos
              </label>
              <select
                id="dash-limite"
                value={limiteTop}
                onChange={(e) => setLimiteTop(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-800 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value={5}>Top 5</option>
                <option value={10}>Top 10</option>
                <option value={20}>Top 20</option>
              </select>
            </div>
          </div>
        </div>
      </div>

      {/* Error */}
      {errorMessage && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
          {!rangoInvalido && (
            <button
              type="button"
              onClick={() => setReloadTick((prev) => prev + 1)}
              className="rounded-md bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
            >
              Reintentar
            </button>
          )}
        </div>
      )}

      {primeraCarga ? (
        <div className="flex h-64 flex-col items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-slate-500 shadow-sm">
          <Loader2 className="h-7 w-7 animate-spin text-indigo-600" />
          <p className="text-sm font-medium">Cargando métricas del sistema...</p>
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Total vendido</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
                  <DollarSign className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                {formatCurrency(resumen?.totalVendido)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                <span className="font-semibold text-emerald-700">
                  {formatNumber(resumen?.cantidadVentas)}
                </span>{' '}
                {pluralizar(resumen?.cantidadVentas, 'completada', 'completadas')} ·{' '}
                <span className="font-semibold text-rose-600">
                  {formatNumber(resumen?.ventasCanceladas)}
                </span>{' '}
                {pluralizar(resumen?.ventasCanceladas, 'cancelada', 'canceladas')}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Ticket promedio</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                  <Receipt className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                {formatCurrency(resumen?.ticketPromedio)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">{descripcionPeriodo}</p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Valor inventario (venta)</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                  <Boxes className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                {formatCurrency(valorInventario?.valorVentaTotal)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Costo: {formatCurrency(valorInventario?.valorCostoTotal)} ·{' '}
                {formatNumber(valorInventario?.totalUnidades)} uds (
                {formatNumber(valorInventario?.productosActivos)} prod.)
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <p className="text-sm font-medium text-slate-500">Ganancia proyectada</p>
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
                  <TrendingUp className="h-5 w-5" />
                </div>
              </div>
              <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
                {formatCurrency(valorInventario?.gananciaProyectadaTotal)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Margen proyectado:{' '}
                <span className="font-semibold text-emerald-700">
                  {formatPercent(valorInventario?.margenProyectadoPorcentaje)}
                </span>
              </p>
            </div>
          </div>

          {/* Gráficas */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Top productos */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-slate-900">
                    Top productos vendidos
                  </h2>
                  <p className="text-xs text-slate-500">
                    Ranking según {metricaTop === 'unidades' ? 'unidades vendidas' : 'ingresos generados'}
                  </p>
                </div>

                <div className="inline-flex rounded-lg bg-slate-100 p-0.5 text-xs font-medium">
                  <button
                    type="button"
                    onClick={() => setMetricaTop('unidades')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      metricaTop === 'unidades'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Unidades
                  </button>
                  <button
                    type="button"
                    onClick={() => setMetricaTop('ingresos')}
                    className={`rounded-md px-2.5 py-1 transition ${
                      metricaTop === 'ingresos'
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Ingresos
                  </button>
                </div>
              </div>

              {topChartData.length === 0 ? (
                <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">
                  No hay ventas completadas en el periodo seleccionado.
                </div>
              ) : (
                <div className="w-full min-w-0">
                  <ResponsiveContainer width="100%" height={288}>
                    <BarChart
                      data={topChartData}
                      layout="vertical"
                      margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                      <XAxis
                        type="number"
                        allowDecimals={metricaTop === 'ingresos'}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(v) =>
                          metricaTop === 'ingresos'
                            ? formatCompactCurrency(Number(v ?? 0))
                            : formatNumber(Number(v ?? 0))
                        }
                      />
                      <YAxis
                        type="category"
                        dataKey="label"
                        width={140}
                        tick={{ fontSize: 12, fill: '#334155' }}
                      />
                      <Tooltip
                        formatter={(value) =>
                          metricaTop === 'ingresos'
                            ? formatCurrency(Number(value ?? 0))
                            : `${formatNumber(Number(value ?? 0))} uds`
                        }
                      />
                      <Bar
                        dataKey={metricaTop === 'unidades' ? 'unidadesVendidas' : 'totalIngresos'}
                        name={metricaTop === 'unidades' ? 'Unidades' : 'Ingresos'}
                        fill={metricaTop === 'unidades' ? '#4f46e5' : '#0ea5e9'}
                        radius={[0, 6, 6, 0]}
                        barSize={24}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>

            {/* Valor de inventario por sucursal */}
            <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="mb-4">
                <h2 className="text-base font-semibold text-slate-900">
                  Valor de inventario por sucursal
                </h2>
                <p className="text-xs text-slate-500">
                  Comparativa entre costo invertido y valor de venta actual
                </p>
              </div>

              {valorChartData.length === 0 ? (
                <div className="flex h-72 items-center justify-center rounded-xl border border-dashed border-slate-200 text-sm text-slate-500">
                  No hay inventario registrado para mostrar.
                </div>
              ) : (
                <div className="w-full min-w-0">
                  <ResponsiveContainer width="100%" height={288}>
                    <BarChart
                      data={valorChartData}
                      margin={{ top: 8, right: 16, left: 4, bottom: 8 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="sucursalNombre"
                        tick={{ fontSize: 12, fill: '#334155' }}
                      />
                      <YAxis
                        width={72}
                        tick={{ fontSize: 11, fill: '#64748b' }}
                        tickFormatter={(v) => formatCompactCurrency(Number(v ?? 0))}
                      />
                      <Tooltip formatter={(value) => formatCurrency(Number(value ?? 0))} />
                      <Legend wrapperStyle={{ fontSize: '12px' }} />
                      <Bar
                        dataKey="valorCosto"
                        name="Valor costo"
                        fill="#94a3b8"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={90}
                      />
                      <Bar
                        dataKey="valorVenta"
                        name="Valor venta"
                        fill="#4f46e5"
                        radius={[6, 6, 0, 0]}
                        maxBarSize={90}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </div>
          </div>

          {/* Alertas de stock bajo */}
          <div className="rounded-2xl border border-slate-200 bg-white shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-semibold text-slate-900">
                  Alertas de stock bajo
                </h2>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
                  {formatNumber(stockBajo?.totalAlertas)}{' '}
                  {pluralizar(stockBajo?.totalAlertas, 'alerta', 'alertas')}
                </span>
                <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-semibold text-red-700">
                  {formatNumber(stockBajo?.totalAgotados)}{' '}
                  {pluralizar(stockBajo?.totalAgotados, 'agotado', 'agotados')}
                </span>
                <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
                  {formatNumber(stockBajo?.totalEnRiesgo)} en riesgo
                </span>
              </div>

              <Link
                to="/movimientos"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-600 transition hover:text-indigo-700"
              >
                Ir a Movimientos
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {!stockBajo || stockBajo.items.length === 0 ? (
              <div className="flex flex-col items-center justify-center gap-2 px-6 py-10 text-center">
                <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-600">
                  <PackageX className="h-5 w-5" />
                </div>
                <p className="text-sm font-medium text-slate-800">
                  Todo el stock está por encima del mínimo
                </p>
                <p className="text-xs text-slate-500">
                  No hay productos agotados ni en riesgo para el filtro actual.
                </p>
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <th className="px-5 py-3">Producto</th>
                      <th className="px-5 py-3">Sucursal</th>
                      <th className="px-5 py-3 text-right">Stock actual</th>
                      <th className="px-5 py-3 text-right">Mínimo</th>
                      <th className="px-5 py-3 text-right">Faltante</th>
                      <th className="px-5 py-3 text-center">Estado</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {stockBajo.items.map((item) => {
                      const agotado = item.estadoStock === 'AGOTADO'
                      return (
                        <tr
                          key={`${item.sucursalId}-${item.productoId}`}
                          className="transition hover:bg-slate-50/70"
                        >
                          <td className="px-5 py-3">
                            <p className="font-medium text-slate-900">{item.productoNombre}</p>
                            <p className="font-mono text-xs text-slate-500">{item.productoSku}</p>
                          </td>
                          <td className="px-5 py-3 text-slate-700">{item.sucursalNombre}</td>
                          <td className="px-5 py-3 text-right font-semibold text-slate-900">
                            {formatNumber(item.stockActual)}
                          </td>
                          <td className="px-5 py-3 text-right text-slate-600">
                            {formatNumber(item.stockMinimo)}
                          </td>
                          <td className="px-5 py-3 text-right font-medium text-slate-700">
                            {formatNumber(item.faltante)}
                          </td>
                          <td className="px-5 py-3 text-center">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                agotado
                                  ? 'bg-red-100 text-red-700'
                                  : 'bg-amber-100 text-amber-700'
                              }`}
                            >
                              {agotado ? 'AGOTADO' : 'BAJO'}
                            </span>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}