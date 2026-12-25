package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.ProveedorRequest;
import com.portafolio.inventario.dto.ProveedorResponse;
import com.portafolio.inventario.entity.Proveedor;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.ProveedorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProveedorService {

    private final ProveedorRepository proveedorRepository;

    @Transactional(readOnly = true)
    public List<ProveedorResponse> listarTodos() {
        return proveedorRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProveedorResponse obtenerPorId(Long id) {
        return toResponse(buscarProveedor(id));
    }

    @Transactional
    public ProveedorResponse crear(ProveedorRequest request) {
        Proveedor proveedor = new Proveedor();
        aplicarDatos(proveedor, request);
        proveedor.setActivo(true);

        return toResponse(proveedorRepository.save(proveedor));
    }

    @Transactional
    public ProveedorResponse actualizar(Long id, ProveedorRequest request) {
        Proveedor proveedor = buscarProveedor(id);
        aplicarDatos(proveedor, request);

        return toResponse(proveedorRepository.save(proveedor));
    }

    @Transactional
    public void desactivar(Long id) {
        Proveedor proveedor = buscarProveedor(id);
        proveedor.setActivo(false);
        proveedorRepository.save(proveedor);
    }

    @Transactional
    public ProveedorResponse reactivar(Long id) {
        Proveedor proveedor = buscarProveedor(id);
        proveedor.setActivo(true);
        return toResponse(proveedorRepository.save(proveedor));
    }

    private void aplicarDatos(Proveedor proveedor, ProveedorRequest request) {
        proveedor.setNombre(request.nombre().trim());
        proveedor.setContacto(limpiarOpcional(request.contacto()));
        proveedor.setTelefono(limpiarOpcional(request.telefono()));
        proveedor.setEmail(limpiarOpcional(request.email()));
        proveedor.setDireccion(limpiarOpcional(request.direccion()));
    }

    private Proveedor buscarProveedor(Long id) {
        return proveedorRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Proveedor no encontrado con id: " + id));
    }

    private String limpiarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }

    private ProveedorResponse toResponse(Proveedor p) {
        return new ProveedorResponse(
                p.getId(),
                p.getNombre(),
                p.getContacto(),
                p.getTelefono(),
                p.getEmail(),
                p.getDireccion(),
                p.getActivo(),
                p.getCreadoEn()
        );
    }
}