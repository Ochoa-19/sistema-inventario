package com.portafolio.inventario.dto;

import com.portafolio.inventario.entity.MetodoPago;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;

public record VentaRequest(
        @NotNull(message = "La sucursal es obligatoria")
        Long sucursalId,

        @NotNull(message = "El método de pago es obligatorio")
        MetodoPago metodoPago,

        @NotEmpty(message = "La venta debe incluir al menos un producto")
        @Valid
        List<DetalleVentaRequest> items
) {
}