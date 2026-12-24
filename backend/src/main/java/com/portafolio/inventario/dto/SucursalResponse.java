package com.portafolio.inventario.dto;

import java.time.LocalDateTime;

public record SucursalResponse(
        Long id,
        String nombre,
        String direccion,
        String telefono,
        Boolean activo,
        LocalDateTime creadoEn
) {
}