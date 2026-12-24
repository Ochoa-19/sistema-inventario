package com.portafolio.inventario.dto;

import java.time.LocalDateTime;

public record ProveedorResponse(
        Long id,
        String nombre,
        String contacto,
        String telefono,
        String email,
        String direccion,
        Boolean activo,
        LocalDateTime creadoEn
) {
}