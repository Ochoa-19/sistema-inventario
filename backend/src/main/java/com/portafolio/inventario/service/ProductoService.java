package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.ProductoRequest;
import com.portafolio.inventario.dto.ProductoResponse;
import com.portafolio.inventario.entity.Categoria;
import com.portafolio.inventario.entity.Producto;
import com.portafolio.inventario.entity.Proveedor;
import com.portafolio.inventario.exception.DuplicateResourceException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.CategoriaRepository;
import com.portafolio.inventario.repository.ProductoRepository;
import com.portafolio.inventario.repository.ProveedorRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import com.portafolio.inventario.exception.BusinessRuleException;

import java.util.List;

@Service
@RequiredArgsConstructor
public class ProductoService {

    private final ProductoRepository productoRepository;
    private final CategoriaRepository categoriaRepository;
    private final ProveedorRepository proveedorRepository;

    @Transactional(readOnly = true)
    public List<ProductoResponse> listarTodos() {
        return productoRepository.findAllConRelaciones()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ProductoResponse obtenerPorId(Long id) {
        Producto producto = productoRepository.findByIdConRelaciones(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con id: " + id));
        return toResponse(producto);
    }

    @Transactional
    public ProductoResponse crear(ProductoRequest request) {
        String sku = request.sku().trim().toUpperCase();
        if (productoRepository.existsBySkuIgnoreCase(sku)) {
            throw new DuplicateResourceException("Ya existe un producto con el SKU: " + sku);
        }

        Categoria categoria = buscarCategoria(request.categoriaId());
        Proveedor proveedor = buscarProveedor(request.proveedorId());

        Producto producto = new Producto();
        producto.setSku(sku);
        producto.setNombre(request.nombre().trim());
        producto.setDescripcion(limpiarOpcional(request.descripcion()));
        producto.setCategoria(categoria);
        producto.setProveedor(proveedor);
        producto.setPrecioCompra(request.precioCompra());
        producto.setPrecioVenta(request.precioVenta());
        producto.setStockMinimo(request.stockMinimo() != null ? request.stockMinimo() : 5);
        producto.setActivo(true);

        return toResponse(productoRepository.save(producto));
    }

    @Transactional
    public ProductoResponse actualizar(Long id, ProductoRequest request) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con id: " + id));

        String sku = request.sku().trim().toUpperCase();
        if (productoRepository.existsBySkuIgnoreCaseAndIdNot(sku, id)) {
            throw new DuplicateResourceException("Ya existe otro producto con el SKU: " + sku);
        }

        producto.setSku(sku);
        producto.setNombre(request.nombre().trim());
        producto.setDescripcion(limpiarOpcional(request.descripcion()));
        producto.setCategoria(buscarCategoria(request.categoriaId()));
        producto.setProveedor(buscarProveedor(request.proveedorId()));
        producto.setPrecioCompra(request.precioCompra());
        producto.setPrecioVenta(request.precioVenta());
        if (request.stockMinimo() != null) {
            producto.setStockMinimo(request.stockMinimo());
        }

        return toResponse(productoRepository.save(producto));
    }

    @Transactional
    public void desactivar(Long id) {
        Producto producto = productoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con id: " + id));
        producto.setActivo(false);
        productoRepository.save(producto);
    }

    @Transactional
    public ProductoResponse reactivar(Long id) {
        Producto producto = productoRepository.findByIdConRelaciones(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con id: " + id));

        if (Boolean.FALSE.equals(producto.getCategoria().getActivo())) {
            throw new BusinessRuleException(
                    "No puedes reactivar el producto porque su categoría \""
                            + producto.getCategoria().getNombre() + "\" está inactiva"
            );
        }
        if (Boolean.FALSE.equals(producto.getProveedor().getActivo())) {
            throw new BusinessRuleException(
                    "No puedes reactivar el producto porque su proveedor \""
                            + producto.getProveedor().getNombre() + "\" está inactivo"
            );
        }

        producto.setActivo(true);
        return toResponse(productoRepository.save(producto));
    }

    private Categoria buscarCategoria(Long id) {
        return categoriaRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Categoría no encontrada con id: " + id));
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

    private ProductoResponse toResponse(Producto p) {
        return new ProductoResponse(
                p.getId(),
                p.getSku(),
                p.getNombre(),
                p.getDescripcion(),
                p.getCategoria().getId(),
                p.getCategoria().getNombre(),
                p.getProveedor().getId(),
                p.getProveedor().getNombre(),
                p.getPrecioCompra(),
                p.getPrecioVenta(),
                p.getStockMinimo(),
                p.getActivo(),
                p.getCreadoEn(),
                p.getActualizadoEn()
        );
    }
}