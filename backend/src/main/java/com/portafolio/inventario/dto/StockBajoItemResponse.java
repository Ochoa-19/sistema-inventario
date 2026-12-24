package com.portafolio.inventario.dto;

public record StockBajoItemResponse(
        Long sucursalId,
        String sucursalNombre,
        Long productoId,
        String productoSku,
        String productoNombre,
        Integer stockActual,
        Integer stockMinimo,
        Integer faltante,
        String estadoStock
) {
}