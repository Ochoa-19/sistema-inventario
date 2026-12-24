package com.portafolio.inventario.repository;

import com.portafolio.inventario.entity.Usuario;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface UsuarioRepository extends JpaRepository<Usuario, Long> {

    boolean existsByEmailIgnoreCase(String email);

    boolean existsByEmailIgnoreCaseAndIdNot(String email, Long id);

    @Query("""
            SELECT u FROM Usuario u
            LEFT JOIN FETCH u.sucursal
            ORDER BY u.id
            """)
    List<Usuario> findAllConSucursal();

    @Query("""
            SELECT u FROM Usuario u
            LEFT JOIN FETCH u.sucursal
            WHERE u.id = :id
            """)
    Optional<Usuario> findByIdConSucursal(@Param("id") Long id);

    @Query("""
            SELECT u FROM Usuario u
            LEFT JOIN FETCH u.sucursal
            WHERE LOWER(u.email) = LOWER(:email)
            """)
    Optional<Usuario> findByEmailIgnoreCaseConSucursal(@Param("email") String email);
}