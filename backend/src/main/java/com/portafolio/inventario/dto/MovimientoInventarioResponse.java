package com.portafolio.inventario.dto;

import com.portafolio.inventario.entity.TipoMovimiento;

import java.time.LocalDateTime;

public record MovimientoInventarioResponse(
        Long id,
        Long sucursalId,
        String sucursalNombre,
        Long productoId,
        String productoSku,
        String productoNombre,
        Long usuarioId,
        String usuarioNombre,
        TipoMovimiento tipo,
        Integer cantidad,
        Integer stockAnterior,
        Integer stockNuevo,
        String motivo,
        LocalDateTime creadoEn
) {
}