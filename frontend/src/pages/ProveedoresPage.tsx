import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Loader2,
  Mail,
  Pencil,
  Phone,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Truck,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createProveedor,
  desactivarProveedor,
  getProveedores,
  reactivarProveedor,
  updateProveedor,
} from '../api/catalogos'
import { getApiErrorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type { ProveedorResponse } from '../types/catalogos'

type FiltroEstado = 'todos' | 'activos' | 'inactivos'

interface FormState {
  nombre: string
  contacto: string
  telefono: string
  email: string
  direccion: string
}

const INITIAL_FORM: FormState = {
  nombre: '',
  contacto: '',
  telefono: '',
  email: '',
  direccion: '',
}

export function ProveedoresPage() {
  const { hasRole } = useAuth()
  const canEdit = hasRole('ADMIN', 'GERENTE')

  const [proveedores, setProveedores] = useState<ProveedorResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('todos')

  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<ProveedorResponse | null>(null)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [aDesactivar, setADesactivar] = useState<ProveedorResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<number | null>(null)

  const handleReactivar = async (prov: ProveedorResponse) => {
    setReactivatingId(prov.id)
    try {
      await reactivarProveedor(prov.id)
      toast.success(`Proveedor "${prov.nombre}" reactivado.`)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo reactivar el proveedor.'))
    } finally {
      setReactivatingId(null)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    getProveedores()
      .then((data) => {
        if (active) setProveedores(data)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudieron cargar los proveedores.'))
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
    return proveedores.filter((p) => {
      if (estadoFiltro === 'activos' && !p.activo) return false
      if (estadoFiltro === 'inactivos' && p.activo) return false
      if (!q) return true
      return (
        p.nombre.toLowerCase().includes(q) ||
        (p.contacto ?? '').toLowerCase().includes(q) ||
        (p.email ?? '').toLowerCase().includes(q) ||
        (p.telefono ?? '').toLowerCase().includes(q)
      )
    })
  }, [proveedores, busqueda, estadoFiltro])

  const openCreate = () => {
    setEditando(null)
    setForm(INITIAL_FORM)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (prov: ProveedorResponse) => {
    setEditando(prov)
    setForm({
      nombre: prov.nombre,
      contacto: prov.contacto ?? '',
      telefono: prov.telefono ?? '',
      email: prov.email ?? '',
      direccion: prov.direccion ?? '',
    })
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombre = form.nombre.trim()
    const contacto = form.contacto.trim()
    const telefono = form.telefono.trim()
    const email = form.email.trim()
    const direccion = form.direccion.trim()

    if (!nombre) {
      setFormError('El nombre del proveedor es obligatorio.')
      return
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setFormError('El correo electrónico no tiene un formato válido.')
      return
    }

    setFormError(null)
    setSaving(true)
    const payload = {
      nombre,
      contacto: contacto || null,
      telefono: telefono || null,
      email: email || null,
      direccion: direccion || null,
    }

    try {
      if (editando) {
        await updateProveedor(editando.id, payload)
        toast.success('Proveedor actualizado.')
      } else {
        await createProveedor(payload)
        toast.success('Proveedor creado.')
      }
      setModalOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo guardar el proveedor.')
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
      await desactivarProveedor(aDesactivar.id)
      toast.success(`Proveedor "${aDesactivar.nombre}" desactivado.`)
      setADesactivar(null)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo desactivar el proveedor.'))
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Proveedores</h1>
            {!canEdit && (
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Solo lectura
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Directorio de proveedores y datos de contacto comercial.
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
              Nuevo proveedor
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 sm:max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar por nombre, contacto, teléfono o correo..."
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
            <option value="todos">Todos</option>
            <option value="activos">Activos</option>
            <option value="inactivos">Inactivos</option>
          </select>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {loading && proveedores.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando proveedores...
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Truck className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron proveedores</p>
            <p className="text-xs text-slate-500">
              Ajusta el filtro de búsqueda o registra un proveedor nuevo.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Proveedor</th>
                  <th className="px-5 py-3">Contacto</th>
                  <th className="px-5 py-3">Teléfono / Correo</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  {canEdit && <th className="px-5 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((prov) => (
                  <tr key={prov.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5">
                      <p className="font-medium text-slate-900">{prov.nombre}</p>
                      {prov.direccion && (
                        <p className="mt-0.5 text-xs text-slate-500">{prov.direccion}</p>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-slate-700">
                      {prov.contacto || <span className="text-slate-400">—</span>}
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-600">
                      {prov.telefono || prov.email ? (
                        <div className="space-y-1">
                          {prov.telefono && (
                            <p className="flex items-center gap-1.5">
                              <Phone className="h-3.5 w-3.5 text-slate-400" />
                              {prov.telefono}
                            </p>
                          )}
                          {prov.email && (
                            <p className="flex items-center gap-1.5">
                              <Mail className="h-3.5 w-3.5 text-slate-400" />
                              {prov.email}
                            </p>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">Sin datos</span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          prov.activo
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {prov.activo ? 'Activo' : 'Inactivo'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(prov)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                            title="Editar"
                            aria-label={`Editar ${prov.nombre}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {prov.activo ? (
                            <button
                              type="button"
                              onClick={() => setADesactivar(prov)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                              title="Desactivar"
                              aria-label={`Desactivar ${prov.nombre}`}
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReactivar(prov)}
                              disabled={reactivatingId !== null}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                              title="Reactivar"
                              aria-label={`Reactivar ${prov.nombre}`}
                            >
                              {reactivatingId === prov.id ? (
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
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Modal
        open={modalOpen}
        title={editando ? 'Editar proveedor' : 'Nuevo proveedor'}
        subtitle={editando ? `Editando ID #${editando.id}` : 'Ingresa la información comercial.'}
        onClose={() => setModalOpen(false)}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div>
            <label htmlFor="prov-nombre" className="mb-1.5 block text-sm font-medium text-slate-700">
              Razón social / Nombre <span className="text-red-500">*</span>
            </label>
            <input
              id="prov-nombre"
              type="text"
              maxLength={120}
              value={form.nombre}
              onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
              placeholder="Ej. TechDist Mayorista"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="prov-contacto"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Persona de contacto
              </label>
              <input
                id="prov-contacto"
                type="text"
                maxLength={120}
                value={form.contacto}
                onChange={(e) => setForm((f) => ({ ...f, contacto: e.target.value }))}
                placeholder="Ej. Laura Gómez"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="prov-telefono"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Teléfono
              </label>
              <input
                id="prov-telefono"
                type="text"
                maxLength={20}
                value={form.telefono}
                onChange={(e) => setForm((f) => ({ ...f, telefono: e.target.value }))}
                placeholder="Ej. 5512345678"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              />
            </div>
          </div>

          <div>
            <label htmlFor="prov-email" className="mb-1.5 block text-sm font-medium text-slate-700">
              Correo electrónico
            </label>
            <input
              id="prov-email"
              type="email"
              maxLength={150}
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              placeholder="ventas@proveedor.com"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="prov-direccion"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Dirección
            </label>
            <textarea
              id="prov-direccion"
              rows={2}
              maxLength={255}
              value={form.direccion}
              onChange={(e) => setForm((f) => ({ ...f, direccion: e.target.value }))}
              placeholder="Calle, número, colonia, ciudad"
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
              {editando ? 'Guardar cambios' : 'Crear proveedor'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(aDesactivar)}
        title="Desactivar proveedor"
        description={`¿Seguro que deseas desactivar "${aDesactivar?.nombre ?? ''}"? Dejará de aparecer como opción para nuevos productos.`}
        confirmLabel="Desactivar"
        loading={deactivating}
        onConfirm={handleDesactivar}
        onClose={() => setADesactivar(null)}
      />
    </div>
  )
}