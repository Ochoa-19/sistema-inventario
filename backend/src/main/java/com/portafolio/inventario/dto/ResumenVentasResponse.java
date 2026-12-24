package com.portafolio.inventario.dto;

import java.math.BigDecimal;
import java.time.LocalDate;

public record ResumenVentasResponse(
        LocalDate desde,
        LocalDate hasta,
        Long sucursalId,
        String sucursalNombre,
        Long cantidadVentas,
        Long ventasCanceladas,
        BigDecimal totalVendido,
        BigDecimal ticketPromedio
) {
}