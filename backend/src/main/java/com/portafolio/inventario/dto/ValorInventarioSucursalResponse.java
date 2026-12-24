package com.portafolio.inventario.dto;

import java.math.BigDecimal;
import java.math.RoundingMode;

public record ValorInventarioSucursalResponse(
        Long sucursalId,
        String sucursalNombre,
        Long productosActivos,
        Long totalUnidades,
        BigDecimal valorCosto,
        BigDecimal valorVenta,
        BigDecimal gananciaProyectada
) {
    public ValorInventarioSucursalResponse(
            Long sucursalId,
            String sucursalNombre,
            Long productosActivos,
            Long totalUnidades,
            BigDecimal valorCosto,
            BigDecimal valorVenta
    ) {
        this(
                sucursalId,
                sucursalNombre,
                productosActivos != null ? productosActivos : 0L,
                totalUnidades != null ? totalUnidades : 0L,
                normalizar(valorCosto),
                normalizar(valorVenta),
                normalizar(valorVenta).subtract(normalizar(valorCosto))
        );
    }

    private static BigDecimal normalizar(BigDecimal valor) {
        return (valor != null ? valor : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }
}