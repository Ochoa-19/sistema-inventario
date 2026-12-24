package com.portafolio.inventario.dto;

import com.portafolio.inventario.entity.EstadoVenta;
import com.portafolio.inventario.entity.MetodoPago;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record VentaResponse(
        Long id,
        String folio,
        Long sucursalId,
        String sucursalNombre,
        Long usuarioId,
        String usuarioNombre,
        BigDecimal total,
        MetodoPago metodoPago,
        EstadoVenta estado,
        LocalDateTime creadoEn,
        List<DetalleVentaResponse> detalles
) {
}