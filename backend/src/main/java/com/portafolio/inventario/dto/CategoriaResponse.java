package com.portafolio.inventario.dto;

public record CategoriaResponse(
        Long id,
        String nombre,
        String descripcion,
        Boolean activo
) {
}