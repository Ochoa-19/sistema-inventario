package com.portafolio.inventario.repository;

import com.portafolio.inventario.dto.TopProductoResponse;
import com.portafolio.inventario.entity.EstadoVenta;
import com.portafolio.inventario.entity.Venta;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface VentaRepository extends JpaRepository<Venta, Long> {

    interface ResumenVentasProjection {
        Long getCantidadVentas();
        BigDecimal getTotalVendido();
    }

    boolean existsByFolio(String folio);

    @Query("""
            SELECT DISTINCT v FROM Venta v
            JOIN FETCH v.sucursal
            JOIN FETCH v.usuario
            LEFT JOIN FETCH v.detalles d
            LEFT JOIN FETCH d.producto
            ORDER BY v.creadoEn DESC, v.id DESC
            """)
    List<Venta> findAllConRelaciones();

    @Query("""
            SELECT DISTINCT v FROM Venta v
            JOIN FETCH v.sucursal s
            JOIN FETCH v.usuario
            LEFT JOIN FETCH v.detalles d
            LEFT JOIN FETCH d.producto
            WHERE s.id = :sucursalId
            ORDER BY v.creadoEn DESC, v.id DESC
            """)
    List<Venta> findBySucursalIdConRelaciones(@Param("sucursalId") Long sucursalId);

    @Query("""
            SELECT DISTINCT v FROM Venta v
            JOIN FETCH v.sucursal
            JOIN FETCH v.usuario
            LEFT JOIN FETCH v.detalles d
            LEFT JOIN FETCH d.producto
            WHERE v.id = :id
            """)
    Optional<Venta> findByIdConRelaciones(@Param("id") Long id);

    @Query("""
            SELECT COUNT(v) AS cantidadVentas, SUM(v.total) AS totalVendido
            FROM Venta v
            WHERE v.estado = :estado
              AND (:sucursalId IS NULL OR v.sucursal.id = :sucursalId)
              AND (:inicio IS NULL OR v.creadoEn >= :inicio)
              AND (:fin IS NULL OR v.creadoEn < :fin)
            """)
    ResumenVentasProjection obtenerResumenVentas(
            @Param("estado") EstadoVenta estado,
            @Param("sucursalId") Long sucursalId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin
    );

    @Query("""
            SELECT COUNT(v)
            FROM Venta v
            WHERE v.estado = :estado
              AND (:sucursalId IS NULL OR v.sucursal.id = :sucursalId)
              AND (:inicio IS NULL OR v.creadoEn >= :inicio)
              AND (:fin IS NULL OR v.creadoEn < :fin)
            """)
    long contarPorEstadoEnRango(
            @Param("estado") EstadoVenta estado,
            @Param("sucursalId") Long sucursalId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin
    );

    @Query("""
            SELECT new com.portafolio.inventario.dto.TopProductoResponse(
                p.id, p.sku, p.nombre, SUM(d.cantidad), SUM(d.subtotal)
            )
            FROM DetalleVenta d
            JOIN d.venta v
            JOIN d.producto p
            WHERE v.estado = :estado
              AND (:sucursalId IS NULL OR v.sucursal.id = :sucursalId)
              AND (:inicio IS NULL OR v.creadoEn >= :inicio)
              AND (:fin IS NULL OR v.creadoEn < :fin)
            GROUP BY p.id, p.sku, p.nombre
            ORDER BY SUM(d.cantidad) DESC, SUM(d.subtotal) DESC
            """)
    List<TopProductoResponse> findTopProductos(
            @Param("estado") EstadoVenta estado,
            @Param("sucursalId") Long sucursalId,
            @Param("inicio") LocalDateTime inicio,
            @Param("fin") LocalDateTime fin,
            Pageable pageable
    );
}