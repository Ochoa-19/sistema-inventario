package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.InventarioSucursalResponse;
import com.portafolio.inventario.entity.InventarioSucursal;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.InventarioSucursalRepository;
import com.portafolio.inventario.repository.ProductoRepository;
import com.portafolio.inventario.repository.SucursalRepository;
import com.portafolio.inventario.security.SucursalAccessValidator;
import com.portafolio.inventario.security.UsuarioPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class InventarioSucursalService {

    private final InventarioSucursalRepository inventarioRepository;
    private final SucursalRepository sucursalRepository;
    private final ProductoRepository productoRepository;

    @Transactional(readOnly = true)
    public List<InventarioSucursalResponse> listarTodo(UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        List<InventarioSucursal> registros = sucursalPermitida != null
                ? inventarioRepository.findBySucursalIdConRelaciones(sucursalPermitida)
                : inventarioRepository.findAllConRelaciones();

        return registros.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventarioSucursalResponse> listarPorSucursal(Long sucursalId, UsuarioPrincipal principal) {
        SucursalAccessValidator.validarAcceso(principal, sucursalId);
        if (!sucursalRepository.existsById(sucursalId)) {
            throw new ResourceNotFoundException("Sucursal no encontrada con id: " + sucursalId);
        }
        return inventarioRepository.findBySucursalIdConRelaciones(sucursalId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventarioSucursalResponse> listarPorProducto(Long productoId, UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        if (!productoRepository.existsById(productoId)) {
            throw new ResourceNotFoundException("Producto no encontrado con id: " + productoId);
        }
        return inventarioRepository.findByProductoIdConRelaciones(productoId)
                .stream()
                .filter(i -> sucursalPermitida == null || sucursalPermitida.equals(i.getSucursal().getId()))
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<InventarioSucursalResponse> listarStockBajo(UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        List<InventarioSucursal> registros = sucursalPermitida != null
                ? inventarioRepository.findStockBajoPorSucursalConRelaciones(sucursalPermitida)
                : inventarioRepository.findStockBajoConRelaciones();

        return registros.stream()
                .map(this::toResponse)
                .toList();
    }

    private InventarioSucursalResponse toResponse(InventarioSucursal i) {
        int stockMinimo = i.getProducto().getStockMinimo();
        return new InventarioSucursalResponse(
                i.getId(),
                i.getSucursal().getId(),
                i.getSucursal().getNombre(),
                i.getProducto().getId(),
                i.getProducto().getSku(),
                i.getProducto().getNombre(),
                i.getStockActual(),
                stockMinimo,
                i.getStockActual() <= stockMinimo,
                i.getActualizadoEn()
        );
    }
}