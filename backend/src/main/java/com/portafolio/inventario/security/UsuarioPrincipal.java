package com.portafolio.inventario.security;

import com.portafolio.inventario.entity.RolUsuario;

public record UsuarioPrincipal(
        Long id,
        String email,
        RolUsuario rol,
        Long sucursalId
) {
}