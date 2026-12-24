package com.portafolio.inventario.dto;

import java.math.BigDecimal;
import java.util.List;

public record ValorInventarioResponse(
        Long sucursalId,
        String sucursalNombre,
        Long productosActivos,
        Long totalUnidades,
        BigDecimal valorCostoTotal,
        BigDecimal valorVentaTotal,
        BigDecimal gananciaProyectadaTotal,
        BigDecimal margenProyectadoPorcentaje,
        List<ValorInventarioSucursalResponse> porSucursal
) {
}
