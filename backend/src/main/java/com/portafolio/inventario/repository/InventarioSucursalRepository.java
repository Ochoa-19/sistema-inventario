package com.portafolio.inventario.repository;

import com.portafolio.inventario.dto.ValorInventarioSucursalResponse;
import com.portafolio.inventario.entity.InventarioSucursal;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface InventarioSucursalRepository extends JpaRepository<InventarioSucursal, Long> {

    @Query("""
            SELECT i FROM InventarioSucursal i
            JOIN FETCH i.sucursal s
            JOIN FETCH i.producto p
            ORDER BY s.id, p.id
            """)
    List<InventarioSucursal> findAllConRelaciones();

    @Query("""
            SELECT i FROM InventarioSucursal i
            JOIN FETCH i.sucursal s
            JOIN FETCH i.producto p
            WHERE s.id = :sucursalId
            ORDER BY p.nombre
            """)
    List<InventarioSucursal> findBySucursalIdConRelaciones(@Param("sucursalId") Long sucursalId);

    @Query("""
            SELECT i FROM InventarioSucursal i
            JOIN FETCH i.sucursal s
            JOIN FETCH i.producto p
            WHERE p.id = :productoId
            ORDER BY s.nombre
            """)
    List<InventarioSucursal> findByProductoIdConRelaciones(@Param("productoId") Long productoId);

    @Query("""
            SELECT i FROM InventarioSucursal i
            JOIN FETCH i.sucursal s
            JOIN FETCH i.producto p
            WHERE i.stockActual <= p.stockMinimo
              AND p.activo = true
              AND s.activo = true
            ORDER BY i.stockActual ASC, p.nombre ASC
            """)
    List<InventarioSucursal> findStockBajoConRelaciones();

    @Query("""
            SELECT i FROM InventarioSucursal i
            JOIN FETCH i.sucursal s
            JOIN FETCH i.producto p
            WHERE s.id = :sucursalId
              AND i.stockActual <= p.stockMinimo
              AND p.activo = true
              AND s.activo = true
            ORDER BY i.stockActual ASC, p.nombre ASC
            """)
    List<InventarioSucursal> findStockBajoPorSucursalConRelaciones(@Param("sucursalId") Long sucursalId);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("""
            SELECT i FROM InventarioSucursal i
            WHERE i.sucursal.id = :sucursalId
              AND i.producto.id = :productoId
            """)
    Optional<InventarioSucursal> findBySucursalIdAndProductoIdForUpdate(
            @Param("sucursalId") Long sucursalId,
            @Param("productoId") Long productoId
    );

    @Query("""
            SELECT new com.portafolio.inventario.dto.ValorInventarioSucursalResponse(
                s.id,
                s.nombre,
                COUNT(DISTINCT p.id),
                SUM(i.stockActual),
                SUM(i.stockActual * p.precioCompra),
                SUM(i.stockActual * p.precioVenta)
            )
            FROM InventarioSucursal i
            JOIN i.sucursal s
            JOIN i.producto p
            WHERE p.activo = true
              AND s.activo = true
              AND (:sucursalId IS NULL OR s.id = :sucursalId)
            GROUP BY s.id, s.nombre
            ORDER BY s.nombre ASC
            """)
    List<ValorInventarioSucursalResponse> obtenerValorInventarioPorSucursal(@Param("sucursalId") Long sucursalId);

    @Query("""
            SELECT COUNT(DISTINCT p.id)
            FROM InventarioSucursal i
            JOIN i.sucursal s
            JOIN i.producto p
            WHERE p.activo = true
              AND s.activo = true
              AND (:sucursalId IS NULL OR s.id = :sucursalId)
            """)
    long contarProductosDistintos(@Param("sucursalId") Long sucursalId);
}