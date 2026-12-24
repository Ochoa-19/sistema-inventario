package com.portafolio.inventario.security;

import com.portafolio.inventario.entity.RolUsuario;
import org.springframework.security.access.AccessDeniedException;

public final class SucursalAccessValidator {

    private SucursalAccessValidator() {
    }

    public static void validarAcceso(UsuarioPrincipal principal, Long sucursalId) {
        if (principal == null) {
            throw new AccessDeniedException("Debes iniciar sesión para realizar esta acción");
        }
        if (principal.rol() == RolUsuario.ADMIN) {
            return;
        }
        if (principal.sucursalId() == null) {
            throw new AccessDeniedException("Tu usuario no tiene una sucursal asignada");
        }
        if (!principal.sucursalId().equals(sucursalId)) {
            throw new AccessDeniedException("No tienes permisos para acceder o operar en otra sucursal");
        }
    }

    public static Long resolverSucursalFiltro(UsuarioPrincipal principal, Long sucursalIdSolicitada) {
        if (principal == null) {
            throw new AccessDeniedException("Debes iniciar sesión para realizar esta acción");
        }
        if (principal.rol() == RolUsuario.ADMIN) {
            return sucursalIdSolicitada;
        }
        if (principal.sucursalId() == null) {
            throw new AccessDeniedException("Tu usuario no tiene una sucursal asignada");
        }
        if (sucursalIdSolicitada != null && !principal.sucursalId().equals(sucursalIdSolicitada)) {
            throw new AccessDeniedException("No tienes permisos para consultar datos de otra sucursal");
        }
        return principal.sucursalId();
    }
}