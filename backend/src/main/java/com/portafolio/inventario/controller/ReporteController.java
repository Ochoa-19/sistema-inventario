package com.portafolio.inventario.controller;

import com.portafolio.inventario.dto.ResumenVentasResponse;
import com.portafolio.inventario.dto.StockBajoReporteResponse;
import com.portafolio.inventario.dto.TopProductoResponse;
import com.portafolio.inventario.dto.ValorInventarioResponse;
import com.portafolio.inventario.security.UsuarioPrincipal;
import com.portafolio.inventario.service.ReporteService;
import lombok.RequiredArgsConstructor;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;
import java.util.List;

@RestController
@RequestMapping("/api/reportes")
@RequiredArgsConstructor
public class ReporteController {

    private final ReporteService reporteService;

    @GetMapping("/resumen-ventas")
    public ResumenVentasResponse obtenerResumenVentas(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return reporteService.obtenerResumenVentas(desde, hasta, sucursalId, principal);
    }

    @GetMapping("/top-productos")
    public List<TopProductoResponse> obtenerTopProductos(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta,
            @RequestParam(required = false) Long sucursalId,
            @RequestParam(defaultValue = "10") int limite,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return reporteService.obtenerTopProductos(desde, hasta, sucursalId, limite, principal);
    }

    @GetMapping("/valor-inventario")
    public ValorInventarioResponse obtenerValorInventario(
            @RequestParam(required = false) Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return reporteService.obtenerValorInventario(sucursalId, principal);
    }

    @GetMapping("/stock-bajo")
    public StockBajoReporteResponse obtenerReporteStockBajo(
            @RequestParam(required = false) Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return reporteService.obtenerReporteStockBajo(sucursalId, principal);
    }
}