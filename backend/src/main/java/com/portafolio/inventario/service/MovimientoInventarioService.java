package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.MovimientoInventarioRequest;
import com.portafolio.inventario.dto.MovimientoInventarioResponse;
import com.portafolio.inventario.dto.TraspasoRequest;
import com.portafolio.inventario.entity.*;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.*;
import com.portafolio.inventario.security.SucursalAccessValidator;
import com.portafolio.inventario.security.UsuarioPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class MovimientoInventarioService {

    private final MovimientoInventarioRepository movimientoRepository;
    private final InventarioSucursalRepository inventarioRepository;
    private final SucursalRepository sucursalRepository;
    private final ProductoRepository productoRepository;
    private final UsuarioRepository usuarioRepository;

    @Transactional(readOnly = true)
    public List<MovimientoInventarioResponse> listarTodos(UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        List<MovimientoInventario> movimientos = sucursalPermitida != null
                ? movimientoRepository.findBySucursalIdConRelaciones(sucursalPermitida)
                : movimientoRepository.findAllConRelaciones();

        return movimientos.stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MovimientoInventarioResponse> listarPorSucursal(Long sucursalId, UsuarioPrincipal principal) {
        SucursalAccessValidator.validarAcceso(principal, sucursalId);
        if (!sucursalRepository.existsById(sucursalId)) {
            throw new ResourceNotFoundException("Sucursal no encontrada con id: " + sucursalId);
        }
        return movimientoRepository.findBySucursalIdConRelaciones(sucursalId)
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<MovimientoInventarioResponse> listarPorProducto(Long productoId, UsuarioPrincipal principal) {
        Long sucursalPermitida = SucursalAccessValidator.resolverSucursalFiltro(principal, null);
        if (!productoRepository.existsById(productoId)) {
            throw new ResourceNotFoundException("Producto no encontrado con id: " + productoId);
        }
        return movimientoRepository.findByProductoIdConRelaciones(productoId)
                .stream()
                .filter(m -> sucursalPermitida == null || sucursalPermitida.equals(m.getSucursal().getId()))
                .map(this::toResponse)
                .toList();
    }

    @Transactional
    public MovimientoInventarioResponse registrarMovimiento(
            MovimientoInventarioRequest request,
            UsuarioPrincipal principal
    ) {
        SucursalAccessValidator.validarAcceso(principal, request.sucursalId());

        if (request.tipo() == TipoMovimiento.SALIDA_VENTA
                || request.tipo() == TipoMovimiento.TRASPASO_ENTRADA
                || request.tipo() == TipoMovimiento.TRASPASO_SALIDA) {
            throw new BusinessRuleException(
                    "El tipo " + request.tipo() + " no se registra aquí. Usa /api/movimientos/traspaso para traspasos o /api/ventas para ventas."
            );
        }

        Sucursal sucursal = buscarSucursalActiva(request.sucursalId());
        Producto producto = buscarProductoActivo(request.productoId());
        Usuario usuario = buscarUsuarioActivo(principal.id());

        InventarioSucursal inventario = obtenerOCrearInventario(sucursal, producto);
        int stockAnterior = inventario.getStockActual();
        int stockNuevo = switch (request.tipo()) {
            case ENTRADA, AJUSTE_ENTRADA -> stockAnterior + request.cantidad();
            case AJUSTE_SALIDA -> stockAnterior - request.cantidad();
            default -> throw new BusinessRuleException("Tipo de movimiento no permitido: " + request.tipo());
        };

        if (stockNuevo < 0) {
            throw new BusinessRuleException(
                    "Stock insuficiente en " + sucursal.getNombre()
                            + ". Disponible: " + stockAnterior
                            + ", solicitado: " + request.cantidad()
            );
        }

        inventario.setStockActual(stockNuevo);
        inventarioRepository.save(inventario);

        MovimientoInventario movimiento = crearRegistro(
                sucursal,
                producto,
                usuario,
                request.tipo(),
                request.cantidad(),
                stockAnterior,
                stockNuevo,
                request.motivo().trim()
        );
        return toResponse(movimientoRepository.save(movimiento));
    }

    @Transactional
    public List<MovimientoInventarioResponse> registrarTraspaso(
            TraspasoRequest request,
            UsuarioPrincipal principal
    ) {
        SucursalAccessValidator.validarAcceso(principal, request.sucursalOrigenId());

        if (request.sucursalOrigenId().equals(request.sucursalDestinoId())) {
            throw new BusinessRuleException("La sucursal de origen y destino deben ser distintas");
        }

        Sucursal origen = buscarSucursalActiva(request.sucursalOrigenId());
        Sucursal destino = buscarSucursalActiva(request.sucursalDestinoId());
        Producto producto = buscarProductoActivo(request.productoId());
        Usuario usuario = buscarUsuarioActivo(principal.id());

        // Bloqueo ordenado por id de sucursal para evitar interbloqueos en traspasos simultáneos
        InventarioSucursal invOrigen;
        InventarioSucursal invDestino;
        if (origen.getId() < destino.getId()) {
            invOrigen = obtenerOCrearInventario(origen, producto);
            invDestino = obtenerOCrearInventario(destino, producto);
        } else {
            invDestino = obtenerOCrearInventario(destino, producto);
            invOrigen = obtenerOCrearInventario(origen, producto);
        }

        int stockOrigenAnterior = invOrigen.getStockActual();
        if (stockOrigenAnterior < request.cantidad()) {
            throw new BusinessRuleException(
                    "Stock insuficiente en " + origen.getNombre()
                            + ". Disponible: " + stockOrigenAnterior
                            + ", solicitado: " + request.cantidad()
            );
        }

        int stockOrigenNuevo = stockOrigenAnterior - request.cantidad();
        int stockDestinoAnterior = invDestino.getStockActual();
        int stockDestinoNuevo = stockDestinoAnterior + request.cantidad();

        invOrigen.setStockActual(stockOrigenNuevo);
        invDestino.setStockActual(stockDestinoNuevo);
        inventarioRepository.save(invOrigen);
        inventarioRepository.save(invDestino);

        String motivoBase = request.motivo().trim();
        MovimientoInventario salida = movimientoRepository.save(crearRegistro(
                origen,
                producto,
                usuario,
                TipoMovimiento.TRASPASO_SALIDA,
                request.cantidad(),
                stockOrigenAnterior,
                stockOrigenNuevo,
                truncarMotivo("Traspaso hacia " + destino.getNombre() + ": " + motivoBase)
        ));

        MovimientoInventario entrada = movimientoRepository.save(crearRegistro(
                destino,
                producto,
                usuario,
                TipoMovimiento.TRASPASO_ENTRADA,
                request.cantidad(),
                stockDestinoAnterior,
                stockDestinoNuevo,
                truncarMotivo("Traspaso desde " + origen.getNombre() + ": " + motivoBase)
        ));

        return List.of(toResponse(salida), toResponse(entrada));
    }

    private InventarioSucursal obtenerOCrearInventario(Sucursal sucursal, Producto producto) {
        return inventarioRepository.findBySucursalIdAndProductoIdForUpdate(sucursal.getId(), producto.getId())
                .orElseGet(() -> {
                    InventarioSucursal nuevo = new InventarioSucursal();
                    nuevo.setSucursal(sucursal);
                    nuevo.setProducto(producto);
                    nuevo.setStockActual(0);
                    return inventarioRepository.save(nuevo);
                });
    }

    private MovimientoInventario crearRegistro(
            Sucursal sucursal,
            Producto producto,
            Usuario usuario,
            TipoMovimiento tipo,
            int cantidad,
            int stockAnterior,
            int stockNuevo,
            String motivo
    ) {
        MovimientoInventario m = new MovimientoInventario();
        m.setSucursal(sucursal);
        m.setProducto(producto);
        m.setUsuario(usuario);
        m.setTipo(tipo);
        m.setCantidad(cantidad);
        m.setStockAnterior(stockAnterior);
        m.setStockNuevo(stockNuevo);
        m.setMotivo(motivo);
        return m;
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

    private MovimientoInventarioResponse toResponse(MovimientoInventario m) {
        return new MovimientoInventarioResponse(
                m.getId(),
                m.getSucursal().getId(),
                m.getSucursal().getNombre(),
                m.getProducto().getId(),
                m.getProducto().getSku(),
                m.getProducto().getNombre(),
                m.getUsuario().getId(),
                m.getUsuario().getNombre(),
                m.getTipo(),
                m.getCantidad(),
                m.getStockAnterior(),
                m.getStockNuevo(),
                m.getMotivo(),
                m.getCreadoEn()
        );
    }
}