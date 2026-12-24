package com.portafolio.inventario.dto;

import com.portafolio.inventario.entity.RolUsuario;

import java.time.LocalDateTime;

public record UsuarioResponse(
        Long id,
        String nombre,
        String email,
        RolUsuario rol,
        Long sucursalId,
        String sucursalNombre,
        Boolean activo,
        LocalDateTime creadoEn,
        LocalDateTime actualizadoEn
) {
}