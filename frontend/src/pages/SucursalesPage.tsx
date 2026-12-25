import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Building2,
  Loader2,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createSucursal,
  desactivarSucursal,
  getSucursalesAdmin,
  reactivarSucursal,
  updateSucursal,
} from '../api/admin'
import { getApiErrorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import type { SucursalAdminResponse } from '../types/admin'
import { formatDateTime, formatNumber } from '../utils/format'

type FiltroEstado = 'todas' | 'activas' | 'inactivas'

interface FormState {
  nombre: string
  direccion: string
  telefono: string
}

const INITIAL_FORM: FormState = {
  nombre: '',
  direccion: '',
  telefono: '',
}

export function SucursalesPage() {
  const [sucursales, setSucursales] = useState<SucursalAdminResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('todas')

  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<SucursalAdminResponse | null>(null)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [aDesactivar, setADesactivar] = useState<SucursalAdminResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<number | null>(null)

  const handleReactivar = async (suc: SucursalAdminResponse) => {
    setReactivatingId(suc.id)
    try {
      await reactivarSucursal(suc.id)
      toast.success(`Sucursal "${suc.nombre}" reactivada.`)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo reactivar la sucursal.'))
    } finally {
      setReactivatingId(null)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    getSucursalesAdmin()
      .then((data) => {
        if (active) setSucursales(data)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudieron cargar las sucursales.'))
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [reloadTick])

  const filtradas = useMemo(() => {
    const q = busqueda.trim().toLowerCase()
    return sucursales.filter((s) => {
      if (estadoFiltro === 'activas' && !s.activo) return false
      if (estadoFiltro === 'inactivas' && s.activo) return false
      if (!q) return true
      return (
        s.nombre.toLowerCase().includes(q) ||
        (s.direccion ?? '').toLowerCase().includes(q) ||
        (s.telefono ?? '').toLowerCase().includes(q)
      )
    })
  }, [sucursales, busqueda, estadoFiltro])

  const resumen = useMemo(() => {
    let activas = 0
    let inactivas = 0
    for (const s of sucursales) {
      if (s.activo) activas += 1
      else inactivas += 1
    }
    return { total: sucursales.length, activas, inactivas }
  }, [sucursales])

  const openCreate = () => {
    setEditando(null)
    setForm(INITIAL_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (suc: SucursalAdminResponse) => {
    setEditando(suc)
    setForm({
      nombre: suc.nombre,
      direccion: suc.direccion ?? '',
      telefono: suc.telefono ?? '',
    })
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombre = form.nombre.trim()
    const direccion = form.direccion.trim()
    const telefono = form.telefono.trim()

    if (!nombre) {
      setFormError('El nombre de la sucursal es obligatorio.')
      return
    }
    if (nombre.length > 100) {
      setFormError('El nombre no puede superar los 100 caracteres.')
      return
    }
    if (!direccion) {
      setFormError('La dirección es obligatoria.')
      return
    }
    if (direccion.length > 255) {
      setFormError('La dirección no puede superar los 255 caracteres.')
      return
    }
    if (telefono.length > 20) {
      setFormError('El teléfono no puede superar los 20 caracteres.')
      return
    }

    setFormError(null)
    setSaving(true)
    const payload = {
      nombre,
      direccion,
      telefono: telefono || null,
    }

    try {
      if (editando) {
        await updateSucursal(editando.id, payload)
        toast.success('Sucursal actualizada.')
      } else {
        await createSucursal(payload)
        toast.success('Sucursal creada.')
      }
      setModalOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo guardar la sucursal.')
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
      await desactivarSucursal(aDesactivar.id)
      toast.success(`Sucursal "${aDesactivar.nombre}" desactivada.`)
      setADesactivar(null)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo desactivar la sucursal.'))
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Sucursales</h1>
          <p className="mt-1 text-sm text-slate-500">
            Administra los puntos físicos donde se opera el inventario y las ventas.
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
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Nueva sucursal
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Total registradas</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatNumber(resumen.total)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Sucursales activas</p>
          <p className="mt-1.5 text-2xl font-bold text-emerald-700">
            {formatNumber(resumen.activas)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Sucursales inactivas</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-600">
            {formatNumber(resumen.inactivas)}
          </p>
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, dirección o teléfono..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex items-center gap-2">
          <span className="text-xs font-medium text-slate-500">Estado:</span>
          <select
            value={estadoFiltro}
            onChange={(e) => setEstadoFiltro(e.target.value as FiltroEstado)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="todas">Todas</option>
            <option value="activas">Activas</option>
            <option value="inactivas">Inactivas</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && sucursales.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando sucursales...
          </div>
        ) : filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron sucursales</p>
            <p className="text-xs text-slate-500">
              Ajusta el filtro o da de alta una nueva sucursal.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[740px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Sucursal</th>
                  <th className="px-5 py-3">Dirección</th>
                  <th className="px-5 py-3">Teléfono</th>
                  <th className="px-5 py-3">Alta</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((suc) => (
                  <tr key={suc.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{suc.nombre}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {suc.direccion ? (
                        <span className="flex items-center gap-1.5">
                          <MapPin className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                          {suc.direccion}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {suc.telefono ? (
                        <span className="flex items-center gap-1.5 text-xs">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {suc.telefono}
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                      {formatDateTime(suc.creadoEn)}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          suc.activo
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {suc.activo ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEdit(suc)}
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                          title="Editar"
                          aria-label={`Editar ${suc.nombre}`}
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {suc.activo ? (
                          <button
                            type="button"
                            onClick={() => setADesactivar(suc)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                            title="Desactivar"
                            aria-label={`Desactivar ${suc.nombre}`}
                          >
                            <Ban className="h-4 w-4" />
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleReactivar(suc)}
                            disabled={reactivatingId !== null}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                            title="Reactivar"
                            aria-label={`Reactivar ${suc.nombre}`}
                          >
                            {reactivatingId === suc.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <RotateCcw className="h-4 w-4" />
                            )}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editando ? 'Editar sucursal' : 'Nueva sucursal'}
        subtitle={
          editando ? `Editando ID #${editando.id}` : 'Registra los datos de ubicación y contacto.'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="suc-nombre" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre <span className="text-red-500">*</span>
            </label>
            <input
              id="suc-nombre"
              type="text"
              maxLength={100}
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej. Sucursal Sur"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="suc-direccion"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Dirección <span className="text-red-500">*</span>
            </label>
            <textarea
              id="suc-direccion"
              rows={2}
              maxLength={255}
              value={form.direccion}
              onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
              placeholder="Av. Principal #123, Colonia Centro"
              className="w-full resize-none rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="suc-telefono"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Teléfono
            </label>
            <input
              id="suc-telefono"
              type="text"
              maxLength={20}
              value={form.telefono}
              onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
              placeholder="Ej. 5512345678"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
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
              {editando ? 'Guardar cambios' : 'Crear sucursal'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(aDesactivar)}
        title="Desactivar sucursal"
        description={`¿Seguro que deseas desactivar "${aDesactivar?.nombre ?? ''}"? Dejará de estar disponible para nuevas ventas, traspasos y movimientos.`}
        confirmLabel="Desactivar"
        loading={deactivating}
        onConfirm={handleDesactivar}
        onClose={() => setADesactivar(null)}
      />
    </div>
  )
}