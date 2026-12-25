# InvVentas — Sistema de Gestión de Inventario y Ventas Multi-sucursal

[![CI](https://github.com/Ochoa-19/sistema-inventario/actions/workflows/ci.yml/badge.svg)](https://github.com/Ochoa-19/sistema-inventario/actions/workflows/ci.yml)

Aplicación full-stack para administrar inventario, puntos de venta (POS), movimientos, traspasos entre sucursales y reportes ejecutivos con aislamiento de datos por sucursal y control de acceso basado en roles (RBAC).

![Dashboard ejecutivo](docs/screenshots/dashboard.png)

## Stack tecnológico

| Capa | Tecnologías |
| :--- | :--- |
| **Backend** | Java 21, Spring Boot 4.2.1, Spring Security (JWT stateless), Spring Data JPA / Hibernate, Jakarta Validation, Lombok, Springdoc OpenAPI 3.0 (`jjwt` 0.12.6) |
| **Frontend** | React 19, Vite 8, TypeScript, Tailwind CSS 4, Axios (interceptores), Recharts, Lucide React, Sonner |
| **Base de datos** | MySQL 8.4 (validación de esquema con `ddl-auto=validate`) |
| **Infraestructura** | Docker, Docker Compose, Nginx 1.27 (proxy inverso `/api/` + SPA fallback) |

## Funcionalidades principales

- **Autenticación y autorización:** Inicio de sesión con JWT, protección de rutas en frontend/backend e interceptores de Axios para adjuntar el token y cerrar sesión ante respuestas `401`.
- **Aislamiento multi-sucursal:** `SucursalAccessValidator` restringe las consultas y operaciones operativas (`GERENTE` y `VENDEDOR`) únicamente a su sucursal asignada; `ADMIN` opera a nivel global.
- **Dashboard ejecutivo:** KPIs de ventas, ticket promedio, valor de inventario (costo vs. venta), margen proyectado, ranking de productos más vendidos (unidades/ingresos), comparativa por sucursal y alertas de stock bajo/agotado.
- **Punto de venta (POS) e historial:** Registro de ventas en tiempo real según stock disponible de la sucursal activa, selección de método de pago (efectivo, tarjeta o transferencia) y cancelación transaccional para `ADMIN`/`GERENTE`.
- **Inventario, movimientos y traspasos:** Control de existencias por sucursal, entradas/salidas/ajustes y traspasos entre sucursales.
- **Catálogos y administración con reactivación:** CRUD completo con baja lógica y reactivación (`PATCH /{id}/reactivar`) para sucursales, usuarios, categorías, proveedores y productos (validando que categoría y proveedor estén activos antes de reactivar un producto).
- **Documentación OpenAPI / Swagger UI:** Exploración y prueba interactiva de todos los endpoints protegidos con Bearer JWT.

## Roles y permisos

| Módulo / Acción | ADMIN | GERENTE | VENDEDOR |
| :--- | :---: | :---: | :---: |
| Dashboard y reportes (`/api/reportes/**`) | Global | Su sucursal | — |
| Punto de venta (`POST /api/ventas`) | Sí | Sí | Su sucursal |
| Historial de ventas (`GET /api/ventas/**`) | Global | Su sucursal | Su sucursal |
| Cancelar ventas (`POST /api/ventas/{id}/cancelar`) | Sí | Su sucursal | — |
| Inventario (`GET /api/inventario/**`) | Global | Su sucursal | Su sucursal |
| Movimientos y traspasos (`/api/movimientos/**`) | Sí | Sí | — |
| Productos, Categorías y Proveedores (lectura) | Sí | Sí | Sí |
| Productos, Categorías y Proveedores (crear/editar/desactivar/reactivar) | Sí | Sí | — |
| Sucursales y Usuarios (`/api/sucursales/**`, `/api/usuarios/**`) | Sí | — | — |

## Estructura del proyecto

```text
sistema-inventario/
├── backend/                  # API REST Spring Boot (Java 21 + Maven + Dockerfile)
├── frontend/                 # SPA React + Vite + TypeScript + Nginx + Dockerfile
├── docker/
│   └── mysql/
│       └── init.sql          # Esquema y datos demo cargados al crear el volumen
├── docs/
│   ├── postman/              # Colección de pruebas para Postman
│   ├── screenshots/          # Capturas de pantalla del sistema
│   └── database_schema.sql   # Esquema SQL de referencia
├── docker-compose.yml        # Orquestación de MySQL, Backend y Frontend
├── .env.example              # Plantilla de variables de entorno
└── README.md
```

## Ejecución rápida con Docker

### Requisitos
- Docker Desktop encendido (no necesitas instalar Java, Node ni MySQL localmente).

### Pasos
1. Clona el repositorio y entra a la carpeta del proyecto:
   ```bash
   git clone [https://github.com/Ochoa-19/sistema-inventario.git](https://github.com/Ochoa-19/sistema-inventario.git)
   cd sistema-inventario
   ```
2. Crea tu archivo `.env` a partir de la plantilla:
   ```bash
   cp .env.example .env
   ```
   *(En PowerShell: `Copy-Item .env.example .env`)*
3. Edita `.env` y define contraseñas locales y una clave `JWT_SECRET` de al menos 32 caracteres.
4. Construye y levanta los servicios:
   ```bash
   docker compose up --build -d
   ```
5. Verifica el estado de los contenedores:
   ```bash
   docker compose ps
   ```

### Accesos locales

| Servicio | URL / Conexión |
| :--- | :--- |
| **Aplicación Web (Frontend + Nginx proxy)** | `http://localhost:3000` |
| **API Backend (Spring Boot)** | `http://localhost:8080` |
| **Swagger UI** | `http://localhost:8080/swagger-ui.html` |
| **MySQL (puerto en host)** | `localhost:3307` (BD: `inventario_ventas_db`) |

### Comandos útiles
```bash
docker compose logs -f backend   # Ver logs del arranque de Spring Boot
docker compose down              # Detener contenedores conservando datos
docker compose down -v           # Detener y reiniciar la BD desde init.sql
```

## Usuarios de prueba

> Credenciales ficticias de demostración precargadas en `docker/mysql/init.sql`.

| Rol | Correo | Contraseña |
| :--- | :--- | :--- |
| `ADMIN` | `admin@demo.com` | `Admin123!` |
| `VENDEDOR` | `vendedor@prueba.com` | `12345678` |

## Variables de entorno

Definidas en `.env.example`:

- `DB_NAME`, `DB_ROOT_PASSWORD`, `DB_USERNAME`, `DB_PASSWORD`, `MYSQL_PORT` — configuración de MySQL.
- `BACKEND_PORT`, `JWT_SECRET`, `JPA_SHOW_SQL`, `SWAGGER_ENABLED`, `CORS_ALLOWED_ORIGINS` — configuración de Spring Boot.
- `FRONTEND_PORT`, `VITE_API_URL` — configuración del contenedor frontend (`VITE_API_URL` vacío utiliza el proxy `/api/` de Nginx en el mismo origen).

## API principal (resumen)

- `POST /api/auth/login` — autenticación y emisión de token JWT.
- `/api/reportes/**` — resumen de ventas, top productos, valor de inventario y stock bajo.
- `/api/ventas` y `POST /api/ventas/{id}/cancelar` — registro, consulta y cancelación de ventas.
- `/api/inventario/**` y `/api/movimientos/**` — existencias, ajustes y traspasos.
- `/api/productos`, `/api/categorias`, `/api/proveedores`, `/api/sucursales`, `/api/usuarios` — CRUD completo + `PATCH /{id}/reactivar`.

## Desarrollo local (sin Docker)

- **Backend:** dentro de `backend/`, configura `DB_URL`, `DB_USERNAME`, `DB_PASSWORD` y `JWT_SECRET` en tu IDE o entorno y ejecuta `InventarioApplication` (o `mvn spring-boot:run`).
- **Frontend:** dentro de `frontend/`, ejecuta `npm install` y `npm run dev` (por defecto apunta a `http://localhost:8080`).

## Capturas

| Punto de venta (`VENDEDOR`) | Documentación Swagger UI |
| :---: | :---: |
| ![POS](docs/screenshots/pos.png) | ![Swagger](docs/screenshots/swagger.png) |

| Inventario por sucursal | Catálogo de productos |
| :---: | :---: |
| ![Inventario](docs/screenshots/inven.png) | ![Productos](docs/screenshots/produc.png) |

## Autor

**David Francisco Ochoa Malaga** — [@Ochoa-19](https://github.com/Ochoa-19)
