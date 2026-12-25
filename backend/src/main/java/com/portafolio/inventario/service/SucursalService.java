package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.SucursalRequest;
import com.portafolio.inventario.dto.SucursalResponse;
import com.portafolio.inventario.entity.Sucursal;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.SucursalRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class SucursalService {

    private final SucursalRepository sucursalRepository;

    @Transactional(readOnly = true)
    public List<SucursalResponse> listarTodas() {
        return sucursalRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SucursalResponse obtenerPorId(Long id) {
        return toResponse(buscarSucursal(id));
    }

    @Transactional
    public SucursalResponse crear(SucursalRequest request) {
        Sucursal sucursal = new Sucursal();
        sucursal.setNombre(request.nombre().trim());
        sucursal.setDireccion(request.direccion().trim());
        sucursal.setTelefono(limpiarOpcional(request.telefono()));
        sucursal.setActivo(true);

        Sucursal guardada = sucursalRepository.save(sucursal);
        return toResponse(guardada);
    }

    @Transactional
    public SucursalResponse actualizar(Long id, SucursalRequest request) {
        Sucursal sucursal = buscarSucursal(id);
        sucursal.setNombre(request.nombre().trim());
        sucursal.setDireccion(request.direccion().trim());
        sucursal.setTelefono(limpiarOpcional(request.telefono()));

        return toResponse(sucursalRepository.save(sucursal));
    }

    @Transactional
    public void desactivar(Long id) {
        Sucursal sucursal = buscarSucursal(id);
        sucursal.setActivo(false);
        sucursalRepository.save(sucursal);
    }

    @Transactional
    public SucursalResponse reactivar(Long id) {
        Sucursal sucursal = buscarSucursal(id);
        sucursal.setActivo(true);
        return toResponse(sucursalRepository.save(sucursal));
    }

    private Sucursal buscarSucursal(Long id) {
        return sucursalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada con id: " + id));
    }

    private String limpiarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }

    private SucursalResponse toResponse(Sucursal s) {
        return new SucursalResponse(
                s.getId(),
                s.getNombre(),
                s.getDireccion(),
                s.getTelefono(),
                s.getActivo(),
                s.getCreadoEn()
        );
    }
}