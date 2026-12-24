package com.portafolio.inventario.dto;

import java.time.LocalDateTime;

public record InventarioSucursalResponse(
        Long id,
        Long sucursalId,
        String sucursalNombre,
        Long productoId,
        String productoSku,
        String productoNombre,
        Integer stockActual,
        Integer stockMinimo,
        Boolean stockBajo,
        LocalDateTime actualizadoEn
) {
}