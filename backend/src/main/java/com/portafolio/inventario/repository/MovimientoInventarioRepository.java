package com.portafolio.inventario.repository;

import com.portafolio.inventario.entity.MovimientoInventario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface MovimientoInventarioRepository extends JpaRepository<MovimientoInventario, Long> {

    @Query("""
            SELECT m FROM MovimientoInventario m
            JOIN FETCH m.sucursal
            JOIN FETCH m.producto
            JOIN FETCH m.usuario
            ORDER BY m.creadoEn DESC, m.id DESC
            """)
    List<MovimientoInventario> findAllConRelaciones();

    @Query("""
            SELECT m FROM MovimientoInventario m
            JOIN FETCH m.sucursal s
            JOIN FETCH m.producto
            JOIN FETCH m.usuario
            WHERE s.id = :sucursalId
            ORDER BY m.creadoEn DESC, m.id DESC
            """)
    List<MovimientoInventario> findBySucursalIdConRelaciones(@Param("sucursalId") Long sucursalId);

    @Query("""
            SELECT m FROM MovimientoInventario m
            JOIN FETCH m.sucursal
            JOIN FETCH m.producto p
            JOIN FETCH m.usuario
            WHERE p.id = :productoId
            ORDER BY m.creadoEn DESC, m.id DESC
            """)
    List<MovimientoInventario> findByProductoIdConRelaciones(@Param("productoId") Long productoId);
}