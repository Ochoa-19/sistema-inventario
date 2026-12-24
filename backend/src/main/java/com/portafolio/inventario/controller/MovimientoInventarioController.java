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
    public List<MovimientoInventarioResponse> listarTodos(
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return movimientoService.listarTodos(principal);
    }

    @GetMapping("/sucursal/{sucursalId}")
    public List<MovimientoInventarioResponse> listarPorSucursal(
            @PathVariable Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return movimientoService.listarPorSucursal(sucursalId, principal);
    }

    @GetMapping("/producto/{productoId}")
    public List<MovimientoInventarioResponse> listarPorProducto(
            @PathVariable Long productoId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return movimientoService.listarPorProducto(productoId, principal);
    }

    @PostMapping
    public ResponseEntity<MovimientoInventarioResponse> registrarMovimiento(
            @Valid @RequestBody MovimientoInventarioRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(movimientoService.registrarMovimiento(request, principal));
    }

    @PostMapping("/traspaso")
    public ResponseEntity<List<MovimientoInventarioResponse>> registrarTraspaso(
            @Valid @RequestBody TraspasoRequest request,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(movimientoService.registrarTraspaso(request, principal));
    }
}