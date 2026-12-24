package com.portafolio.inventario.controller;

import com.portafolio.inventario.dto.MovimientoInventarioRequest;
import com.portafolio.inventario.dto.MovimientoInventarioResponse;
import com.portafolio.inventario.dto.TraspasoRequest;
import com.portafolio.inventario.security.UsuarioPrincipal;
import com.portafolio.inventario.service.MovimientoInventarioService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@RequestMapping("/api/movimientos")
@RequiredArgsConstructor
public class MovimientoInventarioController {

    private final MovimientoInventarioService movimientoService;

    @GetMapping
    public List<MovimientoInventarioResponse> listarTodos() {
        return movimientoService.listarTodos();
    }

    @GetMapping("/sucursal/{sucursalId}")
    public List<MovimientoInventarioResponse> listarPorSucursal(@PathVariable Long sucursalId) {
        return movimientoService.listarPorSucursal(sucursalId);
    }

    @GetMapping("/producto/{productoId}")
    public List<MovimientoInventarioResponse> listarPorProducto(@PathVariable Long productoId) {
        return movimientoService.listarPorProducto(productoId);
    }

    @PostMapping
    public ResponseEntity<MovimientoInventarioResponse> registrarMovimiento(
            @Valid @RequestBody MovimientoInventarioRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(movimientoService.registrarMovimiento(request, principal.id()));
    }

    @PostMapping("/traspaso")
    public ResponseEntity<List<MovimientoInventarioResponse>> registrarTraspaso(
            @Valid @RequestBody TraspasoRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(movimientoService.registrarTraspaso(request, principal.id()));
    }
}