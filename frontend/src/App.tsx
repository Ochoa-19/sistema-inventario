import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider, getHomeRouteForRole, useAuth } from './context/AuthContext'
import { CategoriasPage } from './pages/CategoriasPage'
import { DashboardPage } from './pages/DashboardPage'
import { InventarioPage } from './pages/InventarioPage'
import { LoginPage } from './pages/LoginPage'
import { MovimientosPage } from './pages/MovimientosPage'
import { ProductosPage } from './pages/ProductosPage'
import { ProveedoresPage } from './pages/ProveedoresPage'
import { PuntoVentaPage } from './pages/PuntoVentaPage'
import { SucursalesPage } from './pages/SucursalesPage'
import { UsuariosPage } from './pages/UsuariosPage'
import { VentasPage } from './pages/VentasPage'

function RoleHomeRedirect() {
  const { isAuthenticated, user } = useAuth()
  if (!isAuthenticated || !user) {
    return <Navigate to="/login" replace />
  }
  return <Navigate to={getHomeRouteForRole(user.rol)} replace />
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Toaster richColors position="top-right" />
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/" element={<RoleHomeRedirect />} />

          <Route element={<ProtectedRoute />}>
            <Route element={<AppLayout />}>
              <Route element={<ProtectedRoute roles={['ADMIN', 'GERENTE']} />}>
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/movimientos" element={<MovimientosPage />} />
              </Route>

              <Route path="/ventas/nueva" element={<PuntoVentaPage />} />
              <Route path="/ventas" element={<VentasPage />} />
              <Route path="/inventario" element={<InventarioPage />} />
              <Route path="/productos" element={<ProductosPage />} />
              <Route path="/categorias" element={<CategoriasPage />} />
              <Route path="/proveedores" element={<ProveedoresPage />} />

              <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                <Route path="/sucursales" element={<SucursalesPage />} />
                <Route path="/usuarios" element={<UsuariosPage />} />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<RoleHomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}