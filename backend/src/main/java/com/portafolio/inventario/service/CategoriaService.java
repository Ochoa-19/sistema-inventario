package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.CategoriaRequest;
import com.portafolio.inventario.dto.CategoriaResponse;
import com.portafolio.inventario.entity.Categoria;
import com.portafolio.inventario.exception.DuplicateResourceException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.CategoriaRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class CategoriaService {

    private final CategoriaRepository categoriaRepository;

    @Transactional(readOnly = true)
    public List<CategoriaResponse> listarTodas() {
        return categoriaRepository.findAll()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public CategoriaResponse obtenerPorId(Long id) {
        return toResponse(buscarCategoria(id));
    }

    @Transactional
    public CategoriaResponse crear(CategoriaRequest request) {
        String nombre = request.nombre().trim();
        if (categoriaRepository.existsByNombreIgnoreCase(nombre)) {
            throw new DuplicateResourceException("Ya existe una categoría con el nombre: " + nombre);
        }

        Categoria categoria = new Categoria();
        categoria.setNombre(nombre);
        categoria.setDescripcion(limpiarOpcional(request.descripcion()));
        categoria.setActivo(true);

        return toResponse(categoriaRepository.save(categoria));
    }

    @Transactional
    public CategoriaResponse actualizar(Long id, CategoriaRequest request) {
        Categoria categoria = buscarCategoria(id);
        String nombre = request.nombre().trim();

        if (categoriaRepository.existsByNombreIgnoreCaseAndIdNot(nombre, id)) {
            throw new DuplicateResourceException("Ya existe otra categoría con el nombre: " + nombre);
        }

        categoria.setNombre(nombre);
        categoria.setDescripcion(limpiarOpcional(request.descripcion()));
        return toResponse(categoriaRepository.save(categoria));
    }

    @Transactional
    public void desactivar(Long id) {
        Categoria categoria = buscarCategoria(id);
        categoria.setActivo(false);
        categoriaRepository.save(categoria);
    }

    @Transactional
    public CategoriaResponse reactivar(Long id) {
        Categoria categoria = buscarCategoria(id);
        categoria.setActivo(true);
        return toResponse(categoriaRepository.save(categoria));
    }

    private Categoria buscarCategoria(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada con id: " + id));
    }

    private String limpiarOpcional(String valor) {
        if (valor == null || valor.isBlank()) {
            return null;
        }
        return valor.trim();
    }

    private CategoriaResponse toResponse(Categoria c) {
        return new CategoriaResponse(c.getId(), c.getNombre(), c.getDescripcion(), c.getActivo());
    }
}