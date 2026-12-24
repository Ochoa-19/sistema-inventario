import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import { Toaster } from 'sonner'
import { AppLayout } from './components/AppLayout'
import { ProtectedRoute } from './components/ProtectedRoute'
import { AuthProvider, getHomeRouteForRole, useAuth } from './context/AuthContext'
import { LoginPage } from './pages/LoginPage'
import { PlaceholderPage } from './pages/PlaceholderPage'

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
                <Route
                  path="/dashboard"
                  element={
                    <PlaceholderPage
                      title="Dashboard ejecutivo"
                      description="Siguiente paso: KPIs de ventas, top productos, valoración de inventario y alertas de stock bajo."
                      endpoint="GET /api/reportes/**"
                    />
                  }
                />
                <Route
                  path="/movimientos"
                  element={
                    <PlaceholderPage
                      title="Movimientos y traspasos"
                      description="Entradas, ajustes y traspasos atómicos entre sucursales."
                      endpoint="/api/movimientos/**"
                    />
                  }
                />
              </Route>

              <Route
                path="/ventas/nueva"
                element={
                  <PlaceholderPage
                    title="Punto de venta"
                    description="Registro rápido de ventas con validación de stock en tiempo real."
                    endpoint="POST /api/ventas"
                  />
                }
              />
              <Route
                path="/ventas"
                element={
                  <PlaceholderPage
                    title="Historial de ventas"
                    description="Consulta de ventas por sucursal y cancelaciones con devolución de stock."
                    endpoint="GET /api/ventas"
                  />
                }
              />
              <Route
                path="/inventario"
                element={
                  <PlaceholderPage
                    title="Inventario"
                    description="Existencias actuales por sucursal y alertas de stock mínimo."
                    endpoint="GET /api/inventario"
                  />
                }
              />
              <Route
                path="/productos"
                element={
                  <PlaceholderPage
                    title="Productos"
                    description="Catálogo general con SKU, precios y stock mínimo."
                    endpoint="/api/productos"
                  />
                }
              />
              <Route
                path="/categorias"
                element={
                  <PlaceholderPage
                    title="Categorías"
                    description="Administración de categorías de productos."
                    endpoint="/api/categorias"
                  />
                }
              />
              <Route
                path="/proveedores"
                element={
                  <PlaceholderPage
                    title="Proveedores"
                    description="Directorio de proveedores activos."
                    endpoint="/api/proveedores"
                  />
                }
              />

              <Route element={<ProtectedRoute roles={['ADMIN']} />}>
                <Route
                  path="/sucursales"
                  element={
                    <PlaceholderPage
                      title="Sucursales"
                      description="Alta, edición y activación de sucursales."
                      endpoint="/api/sucursales"
                    />
                  }
                />
                <Route
                  path="/usuarios"
                  element={
                    <PlaceholderPage
                      title="Usuarios"
                      description="Gestión de cuentas, roles y asignación de sucursal."
                      endpoint="/api/usuarios"
                    />
                  }
                />
              </Route>
            </Route>
          </Route>

          <Route path="*" element={<RoleHomeRedirect />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  )
}