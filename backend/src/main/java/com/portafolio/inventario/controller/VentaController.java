package com.portafolio.inventario.controller;

import com.portafolio.inventario.dto.CancelarVentaRequest;
import com.portafolio.inventario.dto.VentaRequest;
import com.portafolio.inventario.dto.VentaResponse;
import com.portafolio.inventario.security.UsuarioPrincipal;
import com.portafolio.inventario.service.VentaService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/ventas")
@RequiredArgsConstructor
public class VentaController {

    private final VentaService ventaService;

    @GetMapping
    public List<VentaResponse> listarTodas(@AuthenticationPrincipal UsuarioPrincipal principal) {
        return ventaService.listarTodas(principal);
    }

    @GetMapping("/{id}")
    public VentaResponse obtenerPorId(
            @PathVariable Long id,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ventaService.obtenerPorId(id, principal);
    }

    @GetMapping("/sucursal/{sucursalId}")
    public List<VentaResponse> listarPorSucursal(
            @PathVariable Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ventaService.listarPorSucursal(sucursalId, principal);
    }

    @PostMapping
    public ResponseEntity<VentaResponse> registrarVenta(
            @Valid @RequestBody VentaRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ventaService.registrarVenta(request, principal));
    }

    @PostMapping("/{id}/cancelar")
    public VentaResponse cancelarVenta(
            @PathVariable Long id,
            @Valid @RequestBody CancelarVentaRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ventaService.cancelarVenta(id, request, principal);
    }
}