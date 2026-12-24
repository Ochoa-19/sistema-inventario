package com.portafolio.inventario.controller;

import com.portafolio.inventario.dto.InventarioSucursalResponse;
import com.portafolio.inventario.service.InventarioSucursalService;
import lombok.RequiredArgsConstructor;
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
    public List<InventarioSucursalResponse> listarTodo() {
        return inventarioService.listarTodo();
    }

    @GetMapping("/sucursal/{sucursalId}")
    public List<InventarioSucursalResponse> listarPorSucursal(@PathVariable Long sucursalId) {
        return inventarioService.listarPorSucursal(sucursalId);
    }

    @GetMapping("/producto/{productoId}")
    public List<InventarioSucursalResponse> listarPorProducto(@PathVariable Long productoId) {
        return inventarioService.listarPorProducto(productoId);
    }

    @GetMapping("/stock-bajo")
    public List<InventarioSucursalResponse> listarStockBajo() {
        return inventarioService.listarStockBajo();
    }
}