package com.portafolio.inventario.dto;

import java.math.BigDecimal;

public record TopProductoResponse(
        Long productoId,
        String sku,
        String nombre,
        Long unidadesVendidas,
        BigDecimal totalIngresos
) {
}