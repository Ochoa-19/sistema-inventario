package com.portafolio.inventario.dto;

import java.util.List;

public record StockBajoReporteResponse(
        Long sucursalId,
        String sucursalNombre,
        Long totalAlertas,
        Long totalAgotados,
        Long totalEnRiesgo,
        List<StockBajoItemResponse> items
) {
}