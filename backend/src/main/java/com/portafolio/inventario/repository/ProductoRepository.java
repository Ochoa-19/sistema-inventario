package com.portafolio.inventario.repository;

import com.portafolio.inventario.entity.Producto;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface ProductoRepository extends JpaRepository<Producto, Long> {

    boolean existsBySkuIgnoreCase(String sku);

    boolean existsBySkuIgnoreCaseAndIdNot(String sku, Long id);

    @Query("""
            SELECT p FROM Producto p
            JOIN FETCH p.categoria
            JOIN FETCH p.proveedor
            ORDER BY p.id
            """)
    List<Producto> findAllConRelaciones();

    @Query("""
            SELECT p FROM Producto p
            JOIN FETCH p.categoria
            JOIN FETCH p.proveedor
            WHERE p.id = :id
            """)
    Optional<Producto> findByIdConRelaciones(@Param("id") Long id);
}