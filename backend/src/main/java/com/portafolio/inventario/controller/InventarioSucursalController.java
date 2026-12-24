package com.portafolio.inventario.controller;

import com.portafolio.inventario.dto.InventarioSucursalResponse;
import com.portafolio.inventario.security.UsuarioPrincipal;
import com.portafolio.inventario.service.InventarioSucursalService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

@RestController
@RequestMapping("/api/inventario")
@RequiredArgsConstructor
public class InventarioSucursalController {

    private final InventarioSucursalService inventarioService;

    @GetMapping
    public List<InventarioSucursalResponse> listarTodo(
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return inventarioService.listarTodo(principal);
    }

    @GetMapping("/sucursal/{sucursalId}")
    public List<InventarioSucursalResponse> listarPorSucursal(
            @PathVariable Long sucursalId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return inventarioService.listarPorSucursal(sucursalId, principal);
    }

    @GetMapping("/producto/{productoId}")
    public List<InventarioSucursalResponse> listarPorProducto(
            @PathVariable Long productoId,
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return inventarioService.listarPorProducto(productoId, principal);
    }

    @GetMapping("/stock-bajo")
    public List<InventarioSucursalResponse> listarStockBajo(
            @AuthenticationPrincipal UsuarioPrincipal principal
    ) {
        return inventarioService.listarStockBajo(principal);
    }
}