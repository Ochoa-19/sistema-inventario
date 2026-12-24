package com.portafolio.inventario.dto;

import com.portafolio.inventario.entity.RolUsuario;

public record LoginResponse(
        String token,
        String tipo,
        long expiraEnMs,
        Long usuarioId,
        String nombre,
        String email,
        RolUsuario rol,
        Long sucursalId,
        String sucursalNombre
) {
}