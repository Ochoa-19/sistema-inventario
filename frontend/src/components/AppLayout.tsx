import { useState, type ComponentType } from 'react'
import {
  ArrowLeftRight,
  Boxes,
  Building2,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  PackageCheck,
  ReceiptText,
  ShoppingCart,
  Tags,
  Truck,
  Users,
  X,
} from 'lucide-react'
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import type { RolUsuario } from '../types/auth'

interface NavItem {
  label: string
  to: string
  icon: ComponentType<{ className?: string }>
  roles: RolUsuario[]
}

interface NavGroup {
  title: string
  items: NavItem[]
}

const NAV_GROUPS: NavGroup[] = [
  {
    title: 'General',
    items: [
      { label: 'Dashboard', to: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'GERENTE'] },
    ],
  },
  {
    title: 'Ventas',
    items: [
      {
        label: 'Punto de Venta',
        to: '/ventas/nueva',
        icon: ShoppingCart,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
      {
        label: 'Historial de Ventas',
        to: '/ventas',
        icon: ReceiptText,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
    ],
  },
  {
    title: 'Catálogo e Inventario',
    items: [
      {
        label: 'Inventario',
        to: '/inventario',
        icon: Boxes,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
      {
        label: 'Movimientos y Traspasos',
        to: '/movimientos',
        icon: ArrowLeftRight,
        roles: ['ADMIN', 'GERENTE'],
      },
      {
        label: 'Productos',
        to: '/productos',
        icon: Package,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
      {
        label: 'Categorías',
        to: '/categorias',
        icon: Tags,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
      {
        label: 'Proveedores',
        to: '/proveedores',
        icon: Truck,
        roles: ['ADMIN', 'GERENTE', 'VENDEDOR'],
      },
    ],
  },
  {
    title: 'Administración',
    items: [
      { label: 'Sucursales', to: '/sucursales', icon: Building2, roles: ['ADMIN'] },
      { label: 'Usuarios', to: '/usuarios', icon: Users, roles: ['ADMIN'] },
    ],
  },
]

const ROLE_BADGE_STYLES: Record<RolUsuario, string> = {
  ADMIN: 'bg-indigo-100 text-indigo-700',
  GERENTE: 'bg-emerald-100 text-emerald-700',
  VENDEDOR: 'bg-sky-100 text-sky-700',
}

export function AppLayout() {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [sidebarOpen, setSidebarOpen] = useState(false)

  if (!user) return null

  const visibleGroups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) => item.roles.includes(user.rol)),
  })).filter((group) => group.items.length > 0)

  const handleLogout = () => {
    logout()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex min-h-screen bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col bg-slate-900 text-slate-100 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-16 items-center justify-between border-b border-slate-800 px-5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-500 text-white">
              <PackageCheck className="h-5 w-5" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold">InvVentas</p>
              <p className="text-[11px] text-slate-400">Gestión Multi-sucursal</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Cerrar menú"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-5">
          {visibleGroups.map((group) => (
            <div key={group.title}>
              <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                {group.title}
              </p>
              <ul className="space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon
                  return (
                    <li key={item.to}>
                      <NavLink
                        to={item.to}
                        end={item.to === '/ventas'}
                        onClick={() => setSidebarOpen(false)}
                        className={({ isActive }) =>
                          `flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition ${
                            isActive
                              ? 'bg-indigo-600 text-white shadow-sm'
                              : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                          }`
                        }
                      >
                        <Icon className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </NavLink>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium text-slate-300 transition hover:bg-slate-800 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between border-b border-slate-200 bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 lg:hidden"
              aria-label="Abrir menú"
            >
              <Menu className="h-5 w-5" />
            </button>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-700">
              <Building2 className="h-3.5 w-3.5 text-slate-500" />
              {user.sucursalNombre ?? 'Todas las sucursales'}
            </span>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm font-medium text-slate-900">{user.nombre}</p>
              <p className="text-xs text-slate-500">{user.email}</p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-xs font-semibold ${ROLE_BADGE_STYLES[user.rol]}`}
            >
              {user.rol}
            </span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}