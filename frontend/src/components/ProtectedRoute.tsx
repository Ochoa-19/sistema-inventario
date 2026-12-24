import { ShieldAlert } from 'lucide-react'
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom'
import { getHomeRouteForRole, useAuth } from '../context/AuthContext'
import type { RolUsuario } from '../types/auth'

interface ProtectedRouteProps {
  roles?: RolUsuario[]
}

export function ProtectedRoute({ roles }: ProtectedRouteProps) {
  const { isAuthenticated, user } = useAuth()
  const location = useLocation()

  if (!isAuthenticated || !user) {
    return <Navigate to="/login" state={{ from: location }} replace />
  }

  if (roles && !roles.includes(user.rol)) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-amber-700">
          <ShieldAlert className="h-6 w-6" />
        </div>
        <h2 className="text-lg font-semibold text-slate-900">Acceso restringido</h2>
        <p className="mt-2 text-sm text-slate-600">
          Tu rol (<span className="font-medium">{user.rol}</span>) no tiene permisos para acceder a esta sección.
        </p>
        <Link
          to={getHomeRouteForRole(user.rol)}
          className="mt-5 inline-flex items-center justify-center rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition hover:bg-slate-800"
        >
          Volver al inicio
        </Link>
      </div>
    )
  }

  return <Outlet />
}