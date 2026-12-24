package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.*;
import com.portafolio.inventario.entity.*;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.*;
import com.portafolio.inventario.security.SucursalAccessValidator;
import com.portafolio.inventario.security.UsuarioPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@Service
@RequiredArgsConstructor
public class VentaService {

    private static final DateTimeFormatter FOLIO_FORMATTER = DateTimeFormatter.ofPattern("yyyyMMddHHmmss");

    private final VentaRepository ventaRepository;
    private final InventarioSucursalRepository inventarioRepository;
    private final MovimientoInventarioRepository movimientoRepository;
    private final SucursalRepository sucursalRepository;
    private final ProductoRepository productoRepository;
    private final UsuarioRepository usuarioRepository;

    @Transactional(readOnly = true)
    public List<VentaResponse> listarTodas(UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        List<Venta> ventas = sucursalPermitida != null
                ? ventaRepository.findBySucursalIdConRelaciones(sucursalPermitida)
                : ventaRepository.findAllConRelaciones();

        return ventas.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<VentaResponse> listarPorSucursal(Long sucursalId, UsuarioPrincipal principal) {
        SucursalAccessValidator.validarAcceso(principal, sucursalId);
        if (!sucursalRepository.existsById(sucursalId)) {
            throw new ResourceNotFoundException("Sucursal no encontrada con id: " + sucursalId);
        }
        return ventaRepository.findBySucursalIdConRelaciones(sucursalId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public VentaResponse obtenerPorId(Long id, UsuarioPrincipal principal) {
        Venta venta = ventaRepository.findByIdConRelaciones(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta no encontrada con id: " + id));
        SucursalAccessValidator.validarAcceso(principal, venta.getSucursal().getId());
        return toResponse(venta);
    }

    @Transactional
    public VentaResponse registrarVenta(VentaRequest request, UsuarioPrincipal principal) {
        SucursalAccessValidator.validarAcceso(principal, request.sucursalId());
        Sucursal sucursal = buscarSucursalActiva(request.sucursalId());
        Usuario usuario = buscarUsuarioActivo(principal.id());

        Set<Long> productosUnicos = new HashSet<>();
        for (DetalleVentaRequest item : request.items()) {
            if (!productosUnicos.add(item.productoId())) {
                throw new BusinessRuleException(
                        "El producto con id " + item.productoId()
                                + " está repetido en la venta. Envíalo en una sola línea con la cantidad total."
                );
            }
        }

        // Ordenar por productoId para evitar interbloqueos en ventas concurrentes
        List<DetalleVentaRequest> itemsOrdenados = request.items().stream()
                .sorted(Comparator.comparing(DetalleVentaRequest::productoId))
                .toList();

        String folio = generarFolio();
        Venta venta = new Venta();
        venta.setFolio(folio);
        venta.setSucursal(sucursal);
        venta.setUsuario(usuario);
        venta.setMetodoPago(request.metodoPago());
        venta.setEstado(EstadoVenta.COMPLETADA);

        BigDecimal total = BigDecimal.ZERO;
        List<MovimientoInventario> movimientos = new ArrayList<>();

        for (DetalleVentaRequest item : itemsOrdenados) {
            Producto producto = buscarProductoActivo(item.productoId());
            InventarioSucursal inventario = inventarioRepository
                    .findBySucursalIdAndProductoIdForUpdate(sucursal.getId(), producto.getId())
                    .orElseThrow(() -> new BusinessRuleException(
                            "El producto " + producto.getNombre() + " no tiene inventario registrado en " + sucursal.getNombre()
                    ));

            int stockAnterior = inventario.getStockActual();
            if (stockAnterior < item.cantidad()) {
                throw new BusinessRuleException(
                        "Stock insuficiente de " + producto.getNombre()
                                + " en " + sucursal.getNombre()
                                + ". Disponible: " + stockAnterior
                                + ", solicitado: " + item.cantidad()
                );
            }

            int stockNuevo = stockAnterior - item.cantidad();
            inventario.setStockActual(stockNuevo);
            inventarioRepository.save(inventario);

            BigDecimal precioUnitario = producto.getPrecioVenta();
            BigDecimal subtotal = precioUnitario.multiply(BigDecimal.valueOf(item.cantidad()));
            total = total.add(subtotal);

            DetalleVenta detalle = new DetalleVenta();
            detalle.setProducto(producto);
            detalle.setCantidad(item.cantidad());
            detalle.setPrecioUnitario(precioUnitario);
            detalle.setSubtotal(subtotal);
            venta.agregarDetalle(detalle);

            MovimientoInventario mov = new MovimientoInventario();
            mov.setSucursal(sucursal);
            mov.setProducto(producto);
            mov.setUsuario(usuario);
            mov.setTipo(TipoMovimiento.SALIDA_VENTA);
            mov.setCantidad(item.cantidad());
            mov.setStockAnterior(stockAnterior);
            mov.setStockNuevo(stockNuevo);
            mov.setMotivo("Venta " + folio);
            movimientos.add(mov);
        }

        venta.setTotal(total);
        Venta guardada = ventaRepository.save(venta);
        movimientoRepository.saveAll(movimientos);

        return toResponse(guardada);
    }

    @Transactional
    public VentaResponse cancelarVenta(Long id, CancelarVentaRequest request, UsuarioPrincipal principal) {
        Venta venta = ventaRepository.findByIdConRelaciones(id)
                .orElseThrow(() -> new ResourceNotFoundException("Venta no encontrada con id: " + id));
        SucursalAccessValidator.validarAcceso(principal, venta.getSucursal().getId());

        if (venta.getEstado() == EstadoVenta.CANCELADA) {
            throw new BusinessRuleException("La venta con folio " + venta.getFolio() + " ya fue cancelada");
        }

        Usuario usuario = buscarUsuarioActivo(principal.id());
        String motivoBase = request.motivo().trim();

        List<DetalleVenta> detallesOrdenados = venta.getDetalles().stream()
                .sorted(Comparator.comparing(d -> d.getProducto().getId()))
                .toList();

        List<MovimientoInventario> movimientos = new ArrayList<>();
        for (DetalleVenta detalle : detallesOrdenados) {
            InventarioSucursal inventario = inventarioRepository
                    .findBySucursalIdAndProductoIdForUpdate(venta.getSucursal().getId(), detalle.getProducto().getId())
                    .orElseGet(() -> {
                        InventarioSucursal nuevo = new InventarioSucursal();
                        nuevo.setSucursal(venta.getSucursal());
                        nuevo.setProducto(detalle.getProducto());
                        nuevo.setStockActual(0);
                        return inventarioRepository.save(nuevo);
                    });

            int stockAnterior = inventario.getStockActual();
            int stockNuevo = stockAnterior + detalle.getCantidad();
            inventario.setStockActual(stockNuevo);
            inventarioRepository.save(inventario);

            MovimientoInventario mov = new MovimientoInventario();
            mov.setSucursal(venta.getSucursal());
            mov.setProducto(detalle.getProducto());
            mov.setUsuario(usuario);
            mov.setTipo(TipoMovimiento.AJUSTE_ENTRADA);
            mov.setCantidad(detalle.getCantidad());
            mov.setStockAnterior(stockAnterior);
            mov.setStockNuevo(stockNuevo);
            mov.setMotivo(truncarMotivo("Cancelación venta " + venta.getFolio() + ": " + motivoBase));
            movimientos.add(mov);
        }

        venta.setEstado(EstadoVenta.CANCELADA);
        Venta actualizada = ventaRepository.save(venta);
        movimientoRepository.saveAll(movimientos);

        return toResponse(actualizada);
    }

    private String generarFolio() {
        String fecha = LocalDateTime.now().format(FOLIO_FORMATTER);
        String folio;
        do {
            String sufijo = UUID.randomUUID().toString().replace("-", "").substring(0, 8).toUpperCase();
            folio = "V-" + fecha + "-" + sufijo;
        } while (ventaRepository.existsByFolio(folio));
        return folio;
    }

    private Sucursal buscarSucursalActiva(Long id) {
        Sucursal s = sucursalRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada con id: " + id));
        if (!Boolean.TRUE.equals(s.getActivo())) {
            throw new BusinessRuleException("La sucursal con id " + id + " está inactiva");
        }
        return s;
    }

    private Producto buscarProductoActivo(Long id) {
        Producto p = productoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Producto no encontrado con id: " + id));
        if (!Boolean.TRUE.equals(p.getActivo())) {
            throw new BusinessRuleException("El producto con id " + id + " está inactivo");
        }
        return p;
    }

    private Usuario buscarUsuarioActivo(Long id) {
        Usuario u = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con id: " + id));
        if (!Boolean.TRUE.equals(u.getActivo())) {
            throw new BusinessRuleException("El usuario con id " + id + " está inactivo");
        }
        return u;
    }

    private String truncarMotivo(String texto) {
        return texto.length() <= 255 ? texto : texto.substring(0, 255);
    }

    private VentaResponse toResponse(Venta v) {
        List<DetalleVentaResponse> detalles = v.getDetalles().stream()
                .map(d -> new DetalleVentaResponse(
                        d.getId(),
                        d.getProducto().getId(),
                        d.getProducto().getSku(),
                        d.getProducto().getNombre(),
                        d.getCantidad(),
                        d.getPrecioUnitario(),
                        d.getSubtotal()
                ))
                .toList();

        return new VentaResponse(
                v.getId(),
                v.getFolio(),
                v.getSucursal().getId(),
                v.getSucursal().getNombre(),
                v.getUsuario().getId(),
                v.getUsuario().getNombre(),
                v.getTotal(),
                v.getMetodoPago(),
                v.getEstado(),
                v.getCreadoEn(),
                detalles
        );
    }
}