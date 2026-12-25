import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Tags,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createCategoria,
  desactivarCategoria,
  getCategorias,
  reactivarCategoria,
  updateCategoria,
} from '../api/catalogos'
import { getApiErrorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type { CategoriaResponse } from '../types/catalogos'

type FiltroEstado = 'todas' | 'activas' | 'inactivas'

export function CategoriasPage() {
  const { hasRole } = useAuth()
  const canEdit = hasRole('ADMIN', 'GERENTE')

  const [categorias, setCategorias] = useState<CategoriaResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('todas')

  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<CategoriaResponse | null>(null)
  const [nombre, setNombre] = useState('')
  const [descripcion, setDescripcion] = useState('')
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [aDesactivar, setADesactivar] = useState<CategoriaResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<number | null>(null)

  const handleReactivar = async (cat: CategoriaResponse) => {
    setReactivatingId(cat.id)
    try {
      await reactivarCategoria(cat.id)
      toast.success(`Categoría "${cat.nombre}" reactivada.`)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo reactivar la categoría.'))
    } finally {
      setReactivatingId(null)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    getCategorias()
      .then((data) => {
        if (active) setCategorias(data)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudieron cargar las categorías.'))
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
    return categorias.filter((c) => {
      if (estadoFiltro === 'activas' && !c.activo) return false
      if (estadoFiltro === 'inactivas' && c.activo) return false
      if (!q) return true
      return (
        c.nombre.toLowerCase().includes(q) ||
        (c.descripcion ?? '').toLowerCase().includes(q)
      )
    })
  }, [categorias, busqueda, estadoFiltro])

  const openCreate = () => {
    setEditando(null)
    setNombre('')
    setDescripcion('')
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (cat: CategoriaResponse) => {
    setEditando(cat)
    setNombre(cat.nombre)
    setDescripcion(cat.descripcion ?? '')
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombreLimpio = nombre.trim()
    const descLimpia = descripcion.trim()

    if (!nombreLimpio) {
      setFormError('El nombre de la categoría es obligatorio.')
      return
    }
    if (nombreLimpio.length > 80) {
      setFormError('El nombre no puede superar los 80 caracteres.')
      return
    }
    if (descLimpia.length > 255) {
      setFormError('La descripción no puede superar los 255 caracteres.')
      return
    }

    setFormError(null)
    setSaving(true)
    const payload = {
      nombre: nombreLimpio,
      descripcion: descLimpia || null,
    }

    try {
      if (editando) {
        await updateCategoria(editando.id, payload)
        toast.success('Categoría actualizada.')
      } else {
        await createCategoria(payload)
        toast.success('Categoría creada.')
      }
      setModalOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo guardar la categoría.')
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
      await desactivarCategoria(aDesactivar.id)
      toast.success(`Categoría "${aDesactivar.nombre}" desactivada.`)
      setADesactivar(null)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo desactivar la categoría.'))
    } finally {
      setDeactivating(false)
    }
  }

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">Categorías</h1>
            {!canEdit && (
              <span className="rounded-full bg-slate-200 px-2.5 py-0.5 text-xs font-medium text-slate-700">
                Solo lectura
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            Organiza el catálogo de productos por líneas o familias.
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
              Nueva categoría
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
            placeholder="Buscar por nombre o descripción..."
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
        {loading && categorias.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando categorías...
          </div>
        ) : filtradas.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Tags className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron categorías</p>
            <p className="text-xs text-slate-500">
              Ajusta el filtro de búsqueda o crea una categoría nueva.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Nombre</th>
                  <th className="px-5 py-3">Descripción</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  {canEdit && <th className="px-5 py-3 text-right">Acciones</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtradas.map((cat) => (
                  <tr key={cat.id} className="transition hover:bg-slate-50/70">
                    <td className="px-5 py-3.5 font-medium text-slate-900">{cat.nombre}</td>
                    <td className="px-5 py-3.5 text-slate-600">
                      {cat.descripcion || <span className="text-slate-400">Sin descripción</span>}
                    </td>
                    <td className="px-5 py-3.5 text-center">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                          cat.activo
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-slate-200 text-slate-600'
                        }`}
                      >
                        {cat.activo ? 'Activa' : 'Inactiva'}
                      </span>
                    </td>
                    {canEdit && (
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                            title="Editar"
                            aria-label={`Editar ${cat.nombre}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {cat.activo ? (
                            <button
                              type="button"
                              onClick={() => setADesactivar(cat)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                              title="Desactivar"
                              aria-label={`Desactivar ${cat.nombre}`}
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleReactivar(cat)}
                              disabled={reactivatingId !== null}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                              title="Reactivar"
                              aria-label={`Reactivar ${cat.nombre}`}
                            >
                              {reactivatingId === cat.id ? (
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
        title={editando ? 'Editar categoría' : 'Nueva categoría'}
        subtitle={editando ? `Editando ID #${editando.id}` : 'Completa los datos básicos.'}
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
            <label htmlFor="cat-nombre" className="mb-1.5 block text-sm font-medium text-slate-700">
              Nombre <span className="text-red-500">*</span>
            </label>
            <input
              id="cat-nombre"
              type="text"
              maxLength={80}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej. Periféricos"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              required
            />
          </div>

          <div>
            <label
              htmlFor="cat-descripcion"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Descripción
            </label>
            <textarea
              id="cat-descripcion"
              rows={3}
              maxLength={255}
              value={descripcion}
              onChange={(e) => setDescripcion(e.target.value)}
              placeholder="Descripción opcional de la categoría"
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
              {editando ? 'Guardar cambios' : 'Crear categoría'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(aDesactivar)}
        title="Desactivar categoría"
        description={`¿Seguro que deseas desactivar "${aDesactivar?.nombre ?? ''}"? Dejará de estar disponible para nuevos registros.`}
        confirmLabel="Desactivar"
        loading={deactivating}
        onConfirm={handleDesactivar}
        onClose={() => setADesactivar(null)}
      />
    </div>
  )
}