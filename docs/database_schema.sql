CREATE DATABASE inventario_ventas_db
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE inventario_ventas_db;

-- 1. Sucursales
CREATE TABLE sucursales (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    direccion VARCHAR(255) NOT NULL,
    telefono VARCHAR(20),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. Usuarios (sucursal_id en NULL representa un ADMIN con acceso global)
CREATE TABLE usuarios (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    email VARCHAR(150) NOT NULL UNIQUE,
    password_hash VARCHAR(255) NOT NULL,
    rol ENUM('ADMIN', 'GERENTE', 'VENDEDOR') NOT NULL,
    sucursal_id BIGINT NULL,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT fk_usuarios_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 3. Categorías
CREATE TABLE categorias (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(80) NOT NULL UNIQUE,
    descripcion VARCHAR(255),
    activo BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- 4. Proveedores
CREATE TABLE proveedores (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(120) NOT NULL,
    contacto VARCHAR(120),
    telefono VARCHAR(20),
    email VARCHAR(150),
    direccion VARCHAR(255),
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 5. Productos (catálogo maestro; el stock vive por sucursal)
CREATE TABLE productos (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sku VARCHAR(50) NOT NULL UNIQUE,
    nombre VARCHAR(150) NOT NULL,
    descripcion TEXT,
    categoria_id BIGINT NOT NULL,
    proveedor_id BIGINT NOT NULL,
    precio_compra DECIMAL(12, 2) NOT NULL,
    precio_venta DECIMAL(12, 2) NOT NULL,
    stock_minimo INT NOT NULL DEFAULT 5,
    activo BOOLEAN NOT NULL DEFAULT TRUE,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT chk_productos_precios CHECK (precio_compra >= 0 AND precio_venta >= 0),
    CONSTRAINT chk_productos_stock_min CHECK (stock_minimo >= 0),
    CONSTRAINT fk_productos_categoria
        FOREIGN KEY (categoria_id) REFERENCES categorias(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_productos_proveedor
        FOREIGN KEY (proveedor_id) REFERENCES proveedores(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 6. Inventario por sucursal
CREATE TABLE inventario_sucursal (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sucursal_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    stock_actual INT NOT NULL DEFAULT 0,
    actualizado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    CONSTRAINT uq_inventario_sucursal_producto UNIQUE (sucursal_id, producto_id),
    CONSTRAINT chk_inventario_stock_no_negativo CHECK (stock_actual >= 0),
    CONSTRAINT fk_inventario_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_inventario_producto
        FOREIGN KEY (producto_id) REFERENCES productos(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 7. Ventas (encabezado)
CREATE TABLE ventas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    folio VARCHAR(30) NOT NULL UNIQUE,
    sucursal_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    total DECIMAL(12, 2) NOT NULL,
    metodo_pago ENUM('EFECTIVO', 'TARJETA', 'TRANSFERENCIA') NOT NULL,
    estado ENUM('COMPLETADA', 'CANCELADA') NOT NULL DEFAULT 'COMPLETADA',
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_ventas_total CHECK (total >= 0),
    CONSTRAINT fk_ventas_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_ventas_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 8. Detalle de ventas (congela precio_unitario del día de la venta)
CREATE TABLE detalle_ventas (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    venta_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    cantidad INT NOT NULL,
    precio_unitario DECIMAL(12, 2) NOT NULL,
    subtotal DECIMAL(12, 2) NOT NULL,
    CONSTRAINT chk_detalle_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_detalle_precio CHECK (precio_unitario >= 0 AND subtotal >= 0),
    CONSTRAINT fk_detalle_venta
        FOREIGN KEY (venta_id) REFERENCES ventas(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_detalle_producto
        FOREIGN KEY (producto_id) REFERENCES productos(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- 9. Movimientos de inventario (Kardex / Auditoría)
CREATE TABLE movimientos_inventario (
    id BIGINT AUTO_INCREMENT PRIMARY KEY,
    sucursal_id BIGINT NOT NULL,
    producto_id BIGINT NOT NULL,
    usuario_id BIGINT NOT NULL,
    tipo ENUM('ENTRADA', 'SALIDA_VENTA', 'AJUSTE_ENTRADA', 'AJUSTE_SALIDA', 'TRASPASO_ENTRADA', 'TRASPASO_SALIDA') NOT NULL,
    cantidad INT NOT NULL,
    stock_anterior INT NOT NULL,
    stock_nuevo INT NOT NULL,
    motivo VARCHAR(255) NOT NULL,
    creado_en TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT chk_movimiento_cantidad CHECK (cantidad > 0),
    CONSTRAINT chk_movimiento_stocks CHECK (stock_anterior >= 0 AND stock_nuevo >= 0),
    CONSTRAINT fk_movimientos_sucursal
        FOREIGN KEY (sucursal_id) REFERENCES sucursales(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimientos_producto
        FOREIGN KEY (producto_id) REFERENCES productos(id)
        ON UPDATE CASCADE ON DELETE RESTRICT,
    CONSTRAINT fk_movimientos_usuario
        FOREIGN KEY (usuario_id) REFERENCES usuarios(id)
        ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB;

-- Índices para acelerar reportes y filtros por fecha/producto
CREATE INDEX idx_ventas_fecha ON ventas (creado_en);
CREATE INDEX idx_ventas_sucursal_fecha ON ventas (sucursal_id, creado_en);
CREATE INDEX idx_movimientos_producto_fecha ON movimientos_inventario (producto_id, creado_en);

-- ============================================================
-- DATOS DE PRUEBA (SEED)
-- ============================================================

INSERT INTO sucursales (nombre, direccion, telefono) VALUES
('Sucursal Centro', 'Av. Principal #101, Col. Centro', '2941000001'),
('Sucursal Norte', 'Blvd. Norte #450, Local 3', '2941000002');

-- Nota: los hashes reales con BCrypt los generaremos desde Spring Boot al activar Security
INSERT INTO usuarios (nombre, email, password_hash, rol, sucursal_id) VALUES
('Admin General', 'admin@demo.com', 'PENDIENTE_BCRYPT', 'ADMIN', NULL),
('Gerente Centro', 'gerente.centro@demo.com', 'PENDIENTE_BCRYPT', 'GERENTE', 1),
('Vendedor Centro', 'vendedor.centro@demo.com', 'PENDIENTE_BCRYPT', 'VENDEDOR', 1);

INSERT INTO categorias (nombre, descripcion) VALUES
('Periféricos', 'Teclados, ratones y accesorios de entrada'),
('Monitores', 'Pantallas de escritorio para oficina y gaming'),
('Cables y Adaptadores', 'Conectividad de video, red y carga');

INSERT INTO proveedores (nombre, contacto, telefono, email, direccion) VALUES
('TechMayorista SA', 'Laura Méndez', '5511112222', 'ventas@techmayorista.example', 'CDMX'),
('ConectaPlus Distribuciones', 'Carlos Ruiz', '5533334444', 'pedidos@conectaplus.example', 'Guadalajara');

INSERT INTO productos (sku, nombre, descripcion, categoria_id, proveedor_id, precio_compra, precio_venta, stock_minimo) VALUES
('TEC-001', 'Teclado Mecánico RGB', 'Switch azul, español latino', 1, 1, 450.00, 799.00, 5),
('MOU-001', 'Mouse Inalámbrico', 'Sensor óptico 1600 DPI', 1, 1, 180.00, 349.00, 8),
('MON-001', 'Monitor 24 Full HD', 'Panel IPS 75Hz con HDMI', 2, 1, 1800.00, 2699.00, 3),
('CAB-001', 'Cable HDMI 2.1 (2m)', 'Soporte 4K y malla trenzada', 3, 2, 60.00, 149.00, 10),
('AUD-001', 'Audífonos Diadema USB', 'Micrófono con cancelación de ruido', 1, 2, 280.00, 520.00, 5);

-- Incluye productos en stock bajo a propósito para probar alertas desde el día 1
INSERT INTO inventario_sucursal (sucursal_id, producto_id, stock_actual) VALUES
(1, 1, 12),
(1, 2, 20),
(1, 3, 2),   -- Alerta: <= 3
(1, 4, 35),
(1, 5, 8),
(2, 1, 4),   -- Alerta: <= 5
(2, 2, 15),
(2, 3, 6),
(2, 4, 9),   -- Alerta: <= 10
(2, 5, 10);

-- Venta de ejemplo en Sucursal Centro
INSERT INTO ventas (folio, sucursal_id, usuario_id, total, metodo_pago, estado) VALUES
('VTA-2026-0001', 1, 3, 1097.00, 'TARJETA', 'COMPLETADA');

INSERT INTO detalle_ventas (venta_id, producto_id, cantidad, precio_unitario, subtotal) VALUES
(1, 1, 1, 799.00, 799.00),
(1, 4, 2, 149.00, 298.00);

-- Movimientos coherentes con el stock actual de los productos vendidos
INSERT INTO movimientos_inventario (sucursal_id, producto_id, usuario_id, tipo, cantidad, stock_anterior, stock_nuevo, motivo) VALUES
(1, 1, 2, 'ENTRADA', 13, 0, 13, 'Stock inicial de apertura'),
(1, 4, 2, 'ENTRADA', 37, 0, 37, 'Stock inicial de apertura'),
(1, 1, 3, 'SALIDA_VENTA', 1, 13, 12, 'Venta folio VTA-2026-0001'),
(1, 4, 3, 'SALIDA_VENTA', 2, 37, 35, 'Venta folio VTA-2026-0001');

-- Prueba rápida: consulta de alertas de stock bajo por sucursal
SELECT
    s.nombre AS sucursal,
    p.sku,
    p.nombre AS producto,
    i.stock_actual,
    p.stock_minimo
FROM inventario_sucursal i
JOIN sucursales s ON s.id = i.sucursal_id
JOIN productos p ON p.id = i.producto_id
WHERE i.stock_actual <= p.stock_minimo
ORDER BY s.nombre, i.stock_actual ASC;

