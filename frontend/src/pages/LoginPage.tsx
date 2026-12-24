import { useState, type FormEvent } from 'react'
import {
  AlertCircle,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  PackageCheck,
} from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { toast } from 'sonner'
import { getApiErrorMessage } from '../api/client'
import { getHomeRouteForRole, useAuth } from '../context/AuthContext'

interface LocationState {
  from?: { pathname: string }
}

export function LoginPage() {
  const { isAuthenticated, user, login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const state = location.state as LocationState | null

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading, setLoading] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)

  if (isAuthenticated && user) {
    return <Navigate to={getHomeRouteForRole(user.rol)} replace />
  }

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setErrorMessage(null)

    if (!email.trim() || !password) {
      setErrorMessage('Ingresa tu correo electrónico y contraseña.')
      return
    }

    setLoading(true)
    try {
      const loggedUser = await login({ email: email.trim(), password })
      toast.success(`Bienvenido, ${loggedUser.nombre}`)
      const requestedPath = state?.from?.pathname
      const target =
        requestedPath && requestedPath !== '/login'
          ? requestedPath
          : getHomeRouteForRole(loggedUser.rol)
      navigate(target, { replace: true })
    } catch (err) {
      const msg = getApiErrorMessage(err, 'Credenciales inválidas.')
      setErrorMessage(msg)
      toast.error(msg)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="hidden w-1/2 flex-col justify-between bg-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500">
            <PackageCheck className="h-6 w-6" />
          </div>
          <div>
            <p className="text-lg font-semibold tracking-tight">InvVentas</p>
            <p className="text-xs text-slate-400">Sistema de Inventario y Ventas</p>
          </div>
        </div>

        <div className="max-w-md space-y-6">
          <h1 className="text-4xl font-bold leading-tight tracking-tight">
            Control operativo y reportes en tiempo real por sucursal.
          </h1>
          <p className="text-slate-300">
            Gestiona existencias con trazabilidad completa, traspasos atómicos, punto de
            venta y tableros ejecutivos protegidos por roles.
          </p>
          <div className="grid grid-cols-2 gap-3 pt-2 text-sm text-slate-200">
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-3">
              JWT + RBAC estricto
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-3">
              Aislamiento por sucursal
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-3">
              Ventas y cancelaciones
            </div>
            <div className="rounded-xl border border-slate-800 bg-slate-800/50 p-3">
              KPIs y alertas de stock
            </div>
          </div>
        </div>

        <p className="text-xs text-slate-500">
          Spring Boot · MySQL · React + TypeScript
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <PackageCheck className="h-6 w-6" />
            </div>
            <div>
              <p className="text-lg font-semibold text-slate-900">InvVentas</p>
              <p className="text-xs text-slate-500">Sistema de Inventario y Ventas</p>
            </div>
          </div>

          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            Iniciar sesión
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">
            Ingresa tus credenciales para acceder al sistema.
          </p>

          {errorMessage && (
            <div className="mt-5 flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{errorMessage}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-6 space-y-5" noValidate>
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Correo electrónico
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  type="email"
                  autoComplete="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@demo.com"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-3 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-sm font-medium text-slate-700"
              >
                Contraseña
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-10 pr-10 text-sm text-slate-900 outline-none transition focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
                  aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validando acceso...
                </>
              ) : (
                'Entrar'
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}