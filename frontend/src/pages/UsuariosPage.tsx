import { useEffect, useMemo, useState, type FormEvent } from 'react'
import {
  Ban,
  Building2,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Pencil,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { toast } from 'sonner'
import {
  createUsuario,
  desactivarUsuario,
  getSucursalesAdmin,
  getUsuarios,
  reactivarUsuario,
  updateUsuario,
} from '../api/admin'
import { getApiErrorMessage } from '../api/client'
import { ConfirmDialog } from '../components/ConfirmDialog'
import { Modal } from '../components/Modal'
import { useAuth } from '../context/AuthContext'
import type {
  RolUsuario,
  SucursalAdminResponse,
  UsuarioResponse,
} from '../types/admin'
import { formatDateTime, formatNumber } from '../utils/format'

type FiltroEstado = 'todos' | 'activos' | 'inactivos'

const ROL_META: Record<RolUsuario, { label: string; className: string; hint: string }> = {
  ADMIN: {
    label: 'ADMIN',
    className: 'bg-indigo-100 text-indigo-700',
    hint: 'Acceso total a todas las sucursales, reportes y administración.',
  },
  GERENTE: {
    label: 'GERENTE',
    className: 'bg-sky-100 text-sky-700',
    hint: 'Gestiona catálogo, movimientos, traspasos y cancelaciones de su sucursal.',
  },
  VENDEDOR: {
    label: 'VENDEDOR',
    className: 'bg-amber-100 text-amber-700',
    hint: 'Opera punto de venta, historial e inventario de solo lectura en su sucursal.',
  },
}

interface FormState {
  nombre: string
  email: string
  password: string
  rol: RolUsuario
  sucursalId: string
}

const INITIAL_FORM: FormState = {
  nombre: '',
  email: '',
  password: '',
  rol: 'VENDEDOR',
  sucursalId: '',
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function UsuariosPage() {
  const { user: currentUser } = useAuth()

  const [usuarios, setUsuarios] = useState<UsuarioResponse[]>([])
  const [sucursales, setSucursales] = useState<SucursalAdminResponse[]>([])
  const [loading, setLoading] = useState(true)
  const [reloadTick, setReloadTick] = useState(0)

  const [busqueda, setBusqueda] = useState('')
  const [rolFiltro, setRolFiltro] = useState<RolUsuario | ''>('')
  const [sucursalFiltro, setSucursalFiltro] = useState('')
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstado>('todos')

  const [modalOpen, setModalOpen] = useState(false)
  const [editando, setEditando] = useState<UsuarioResponse | null>(null)
  const [form, setForm] = useState<FormState>(INITIAL_FORM)
  const [showPassword, setShowPassword] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)

  const [aDesactivar, setADesactivar] = useState<UsuarioResponse | null>(null)
  const [deactivating, setDeactivating] = useState(false)
  const [reactivatingId, setReactivatingId] = useState<number | null>(null)

  const handleReactivar = async (usr: UsuarioResponse) => {
    setReactivatingId(usr.id)
    try {
      await reactivarUsuario(usr.id)
      toast.success(`Usuario "${usr.nombre}" reactivado.`)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo reactivar el usuario.'))
    } finally {
      setReactivatingId(null)
    }
  }

  useEffect(() => {
    let active = true
    setLoading(true)
    Promise.all([getUsuarios(), getSucursalesAdmin()])
      .then(([resUsers, resSuc]) => {
        if (!active) return
        setUsuarios(resUsers)
        setSucursales(resSuc)
      })
      .catch((err) => {
        if (active) toast.error(getApiErrorMessage(err, 'No se pudieron cargar los usuarios.'))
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
    return usuarios.filter((u) => {
      if (rolFiltro && u.rol !== rolFiltro) return false
      if (estadoFiltro === 'activos' && !u.activo) return false
      if (estadoFiltro === 'inactivos' && u.activo) return false
      if (sucursalFiltro === 'global' && u.sucursalId !== null) return false
      if (sucursalFiltro && sucursalFiltro !== 'global' && String(u.sucursalId) !== sucursalFiltro) {
        return false
      }
      if (!q) return true
      return (
        u.nombre.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        (u.sucursalNombre ?? '').toLowerCase().includes(q)
      )
    })
  }, [usuarios, busqueda, rolFiltro, sucursalFiltro, estadoFiltro])

  const resumen = useMemo(() => {
    let activos = 0
    let admins = 0
    let gerentes = 0
    let vendedores = 0
    for (const u of usuarios) {
      if (u.activo) activos += 1
      if (u.rol === 'ADMIN') admins += 1
      else if (u.rol === 'GERENTE') gerentes += 1
      else vendedores += 1
    }
    return { total: usuarios.length, activos, admins, gerentes, vendedores }
  }, [usuarios])

  const sucursalesParaForm = useMemo(
    () => sucursales.filter((s) => s.activo || s.id === editando?.sucursalId),
    [sucursales, editando],
  )

  const openCreate = () => {
    setEditando(null)
    setForm({
      ...INITIAL_FORM,
      sucursalId: String(sucursales.find((s) => s.activo)?.id ?? ''),
    })
    setShowPassword(false)
    setFormError(null)
    setModalOpen(true)
  }

  const openEdit = (usr: UsuarioResponse) => {
    setEditando(usr)
    setForm({
      nombre: usr.nombre,
      email: usr.email,
      password: '',
      rol: usr.rol,
      sucursalId: usr.sucursalId !== null ? String(usr.sucursalId) : '',
    })
    setShowPassword(false)
    setFormError(null)
    setModalOpen(true)
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    const nombre = form.nombre.trim()
    const email = form.email.trim()
    const password = form.password

    if (!nombre) {
      setFormError('El nombre es obligatorio.')
      return
    }
    if (nombre.length > 120) {
      setFormError('El nombre no puede superar los 120 caracteres.')
      return
    }
    if (!email || !EMAIL_PATTERN.test(email)) {
      setFormError('Ingresa un correo electrónico válido.')
      return
    }
    if (!editando && !password) {
      setFormError('La contraseña es obligatoria para crear un usuario.')
      return
    }
    if (password && (password.length < 8 || password.length > 100)) {
      setFormError('La contraseña debe tener entre 8 y 100 caracteres.')
      return
    }
    if (form.rol !== 'ADMIN' && !form.sucursalId) {
      setFormError(`Debes asignar una sucursal para el rol ${form.rol}.`)
      return
    }

    setFormError(null)
    setSaving(true)
    const payload = {
      nombre,
      email,
      password: password || null,
      rol: form.rol,
      sucursalId: form.sucursalId ? Number(form.sucursalId) : null,
    }

    try {
      if (editando) {
        await updateUsuario(editando.id, payload)
        toast.success('Usuario actualizado.')
      } else {
        await createUsuario(payload)
        toast.success('Usuario creado.')
      }
      setModalOpen(false)
      setReloadTick((n) => n + 1)
    } catch (err) {
      const msg = getApiErrorMessage(err, 'No se pudo guardar el usuario.')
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
      await desactivarUsuario(aDesactivar.id)
      toast.success(`Usuario "${aDesactivar.nombre}" desactivado.`)
      setADesactivar(null)
      setReloadTick((n) => n + 1)
    } catch (err) {
      toast.error(getApiErrorMessage(err, 'No se pudo desactivar el usuario.'))
    } finally {
      setDeactivating(false)
    }
  }

  const esCuentaActual = (usr: UsuarioResponse) =>
    Boolean(currentUser?.email) && usr.email.toLowerCase() === currentUser?.email.toLowerCase()

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900">Usuarios</h1>
          <p className="mt-1 text-sm text-slate-500">
            Gestión de cuentas, roles de acceso y asignación de sucursal.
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
            Nuevo usuario
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Usuarios activos</p>
          <p className="mt-1.5 text-2xl font-bold text-slate-900">
            {formatNumber(resumen.activos)}
            <span className="ml-1.5 text-sm font-normal text-slate-400">
              / {formatNumber(resumen.total)}
            </span>
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Administradores</p>
          <p className="mt-1.5 text-2xl font-bold text-indigo-700">
            {formatNumber(resumen.admins)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Gerentes</p>
          <p className="mt-1.5 text-2xl font-bold text-sky-700">
            {formatNumber(resumen.gerentes)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <p className="text-xs font-medium text-slate-500">Vendedores</p>
          <p className="mt-1.5 text-2xl font-bold text-amber-700">
            {formatNumber(resumen.vendedores)}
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
            placeholder="Buscar por nombre, correo o sucursal..."
            className="w-full rounded-lg border border-slate-300 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          />
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={rolFiltro}
            onChange={(e) => setRolFiltro(e.target.value as RolUsuario | '')}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todos los roles</option>
            <option value="ADMIN">ADMIN</option>
            <option value="GERENTE">GERENTE</option>
            <option value="VENDEDOR">VENDEDOR</option>
          </select>

          <select
            value={sucursalFiltro}
            onChange={(e) => setSucursalFiltro(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
          >
            <option value="">Todas las sucursales</option>
            <option value="global">Acceso global (sin sucursal)</option>
            {sucursales.map((s) => (
              <option key={s.id} value={String(s.id)}>
                {s.nombre}
                {!s.activo ? ' (Inactiva)' : ''}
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
        {loading && usuarios.length === 0 ? (
          <div className="flex h-48 items-center justify-center gap-2 text-sm text-slate-500">
            <Loader2 className="h-5 w-5 animate-spin text-indigo-600" />
            Cargando usuarios...
          </div>
        ) : filtrados.length === 0 ? (
          <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-100 text-slate-400">
              <Users className="h-5 w-5" />
            </div>
            <p className="text-sm font-medium text-slate-800">No se encontraron usuarios</p>
            <p className="text-xs text-slate-500">
              Cambia los filtros o crea una cuenta nueva.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <th className="px-5 py-3">Usuario</th>
                  <th className="px-5 py-3">Rol</th>
                  <th className="px-5 py-3">Sucursal</th>
                  <th className="px-5 py-3">Última actualización</th>
                  <th className="px-5 py-3 text-center">Estado</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtrados.map((usr) => {
                  const meta = ROL_META[usr.rol]
                  const isSelf = esCuentaActual(usr)
                  return (
                    <tr key={usr.id} className="transition hover:bg-slate-50/70">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-slate-900">{usr.nombre}</span>
                          {isSelf && (
                            <span className="rounded-full bg-indigo-50 px-2 py-0.5 text-[10px] font-semibold text-indigo-700">
                              Tú
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 flex items-center gap-1.5 text-xs text-slate-500">
                          <Mail className="h-3.5 w-3.5 text-slate-400" />
                          {usr.email}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${meta.className}`}
                        >
                          {meta.label}
                        </span>
                      </td>
                      <td className="px-5 py-3.5 text-slate-700">
                        {usr.sucursalNombre ? (
                          <span className="flex items-center gap-1.5 text-xs font-medium text-slate-700">
                            <Building2 className="h-3.5 w-3.5 text-slate-400" />
                            {usr.sucursalNombre}
                          </span>
                        ) : (
                          <span className="flex items-center gap-1.5 text-xs font-medium text-indigo-700">
                            <ShieldCheck className="h-3.5 w-3.5" />
                            Todas (global)
                          </span>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500">
                        {formatDateTime(usr.actualizadoEn ?? usr.creadoEn)}
                      </td>
                      <td className="px-5 py-3.5 text-center">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            usr.activo
                              ? 'bg-emerald-100 text-emerald-700'
                              : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {usr.activo ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(usr)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-50 hover:text-indigo-600"
                            title="Editar"
                            aria-label={`Editar ${usr.nombre}`}
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {usr.activo && !isSelf && (
                            <button
                              type="button"
                              onClick={() => setADesactivar(usr)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-red-50 hover:text-red-600"
                              title="Desactivar"
                              aria-label={`Desactivar ${usr.nombre}`}
                            >
                              <Ban className="h-4 w-4" />
                            </button>
                          )}
                          {!usr.activo && (
                            <button
                              type="button"
                              onClick={() => handleReactivar(usr)}
                              disabled={reactivatingId !== null}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-600 disabled:opacity-50"
                              title="Reactivar"
                              aria-label={`Reactivar ${usr.nombre}`}
                            >
                              {reactivatingId === usr.id ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : (
                                <RotateCcw className="h-4 w-4" />
                              )}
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

      <Modal
        open={modalOpen}
        title={editando ? 'Editar usuario' : 'Nuevo usuario'}
        subtitle={
          editando
            ? `Editando cuenta ID #${editando.id}`
            : 'Crea una cuenta con rol y acceso a sucursal.'
        }
        onClose={() => setModalOpen(false)}
        maxWidth="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {editando && esCuentaActual(editando) && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
              Estás editando tu propia cuenta. Si cambias tu correo, rol o contraseña, vuelve a
              iniciar sesión después de guardar.
            </div>
          )}

          {formError && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="usr-nombre"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Nombre completo <span className="text-red-500">*</span>
              </label>
              <input
                id="usr-nombre"
                type="text"
                maxLength={120}
                value={form.nombre}
                onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))}
                placeholder="Ej. María López"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>

            <div>
              <label
                htmlFor="usr-email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Correo electrónico <span className="text-red-500">*</span>
              </label>
              <input
                id="usr-email"
                type="email"
                maxLength={150}
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="usuario@empresa.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="usr-password"
              className="mb-1.5 block text-sm font-medium text-slate-700"
            >
              Contraseña {!editando && <span className="text-red-500">*</span>}
            </label>
            <div className="relative">
              <input
                id="usr-password"
                type={showPassword ? 'text' : 'password'}
                maxLength={100}
                autoComplete="new-password"
                value={form.password}
                onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))}
                placeholder={
                  editando
                    ? 'Dejar en blanco para conservar la contraseña actual'
                    : 'Mínimo 8 caracteres'
                }
                className="w-full rounded-lg border border-slate-300 py-2 pl-3 pr-10 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required={!editando}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="usr-rol" className="mb-1.5 block text-sm font-medium text-slate-700">
                Rol <span className="text-red-500">*</span>
              </label>
              <select
                id="usr-rol"
                value={form.rol}
                onChange={(e) => {
                  const nextRol = e.target.value as RolUsuario
                  setForm((f) => ({ ...f, rol: nextRol }))
                }}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
              >
                <option value="ADMIN">ADMIN</option>
                <option value="GERENTE">GERENTE</option>
                <option value="VENDEDOR">VENDEDOR</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="usr-sucursal"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Sucursal {form.rol !== 'ADMIN' && <span className="text-red-500">*</span>}
              </label>
              <select
                id="usr-sucursal"
                value={form.sucursalId}
                onChange={(e) => setForm((f) => ({ ...f, sucursalId: e.target.value }))}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                required={form.rol !== 'ADMIN'}
              >
                <option value="">
                  {form.rol === 'ADMIN'
                    ? 'Todas las sucursales (global)'
                    : 'Selecciona una sucursal'}
                </option>
                {sucursalesParaForm.map((s) => (
                  <option key={s.id} value={String(s.id)}>
                    {s.nombre}
                    {!s.activo ? ' (Inactiva)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <p className="-mt-2 text-xs text-slate-500">{ROL_META[form.rol].hint}</p>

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
              {editando ? 'Guardar cambios' : 'Crear usuario'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(aDesactivar)}
        title="Desactivar usuario"
        description={`¿Seguro que deseas desactivar la cuenta de "${aDesactivar?.nombre ?? ''}" (${aDesactivar?.email ?? ''})? Ya no podrá iniciar sesión.`}
        confirmLabel="Desactivar"
        loading={deactivating}
        onConfirm={handleDesactivar}
        onClose={() => setADesactivar(null)}
      />
    </div>
  )
}