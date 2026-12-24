package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.CancelarVentaRequest;
import com.portafolio.inventario.dto.DetalleVentaRequest;
import com.portafolio.inventario.dto.VentaRequest;
import com.portafolio.inventario.dto.VentaResponse;
import com.portafolio.inventario.entity.*;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.repository.*;
import com.portafolio.inventario.security.UsuarioPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class VentaServiceTest {

    @Mock
    private VentaRepository ventaRepository;

    @Mock
    private InventarioSucursalRepository inventarioRepository;

    @Mock
    private MovimientoInventarioRepository movimientoRepository;

    @Mock
    private SucursalRepository sucursalRepository;

    @Mock
    private ProductoRepository productoRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @InjectMocks
    private VentaService ventaService;

    private final UsuarioPrincipal gerenteCentro = new UsuarioPrincipal(2L, "gerente.centro@demo.com", RolUsuario.GERENTE, 1L);
    private final UsuarioPrincipal vendedorCentro = new UsuarioPrincipal(3L, "vendedor.centro@demo.com", RolUsuario.VENDEDOR, 1L);

    @Test
    void registrarVenta_exitosa_descuentaStockYCalculaTotal() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Usuario vendedor = crearUsuario(3L, "Vendedor Centro", true);
        Producto p1 = crearProducto(10L, "MON-001", "Monitor 24", new BigDecimal("100.00"), true);
        Producto p2 = crearProducto(20L, "TEC-001", "Teclado", new BigDecimal("50.00"), true);
        InventarioSucursal inv1 = crearInventario(centro, p1, 10);
        InventarioSucursal inv2 = crearInventario(centro, p2, 5);

        VentaRequest request = new VentaRequest(
                1L,
                MetodoPago.values()[0],
                List.of(new DetalleVentaRequest(20L, 3), new DetalleVentaRequest(10L, 2))
        );

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(vendedor));
        when(ventaRepository.existsByFolio(anyString())).thenReturn(false);
        when(productoRepository.findById(10L)).thenReturn(Optional.of(p1));
        when(productoRepository.findById(20L)).thenReturn(Optional.of(p2));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(inv1));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 20L)).thenReturn(Optional.of(inv2));
        when(ventaRepository.save(any(Venta.class))).thenAnswer(inv -> {
            Venta v = inv.getArgument(0);
            v.setId(99L);
            return v;
        });

        VentaResponse res = ventaService.registrarVenta(request, vendedorCentro);

        assertEquals(99L, res.id());
        assertEquals(EstadoVenta.COMPLETADA, res.estado());
        assertEquals(new BigDecimal("350.00"), res.total());
        assertEquals(2, res.detalles().size());
        assertEquals(8, inv1.getStockActual());
        assertEquals(2, inv2.getStockActual());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<MovimientoInventario>> captor = ArgumentCaptor.forClass(List.class);
        verify(movimientoRepository).saveAll(captor.capture());
        assertEquals(2, captor.getValue().size());
        assertEquals(TipoMovimiento.SALIDA_VENTA, captor.getValue().get(0).getTipo());
        assertEquals(10, captor.getValue().get(0).getStockAnterior());
        assertEquals(8, captor.getValue().get(0).getStockNuevo());
    }

    @Test
    void registrarVenta_productoRepetido_lanzaBusinessRule() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Usuario vendedor = crearUsuario(3L, "Vendedor Centro", true);

        VentaRequest request = new VentaRequest(
                1L,
                MetodoPago.values()[0],
                List.of(new DetalleVentaRequest(10L, 1), new DetalleVentaRequest(10L, 2))
        );

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(vendedor));

        assertThrows(BusinessRuleException.class,
                () -> ventaService.registrarVenta(request, vendedorCentro));

        verifyNoInteractions(inventarioRepository, ventaRepository, movimientoRepository);
    }

    @Test
    void registrarVenta_stockInsuficiente_lanzaBusinessRule() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Usuario vendedor = crearUsuario(3L, "Vendedor Centro", true);
        Producto p1 = crearProducto(10L, "MON-001", "Monitor 24", new BigDecimal("100.00"), true);
        InventarioSucursal inv1 = crearInventario(centro, p1, 1);

        VentaRequest request = new VentaRequest(
                1L,
                MetodoPago.values()[0],
                List.of(new DetalleVentaRequest(10L, 5))
        );

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(usuarioRepository.findById(3L)).thenReturn(Optional.of(vendedor));
        when(ventaRepository.existsByFolio(anyString())).thenReturn(false);
        when(productoRepository.findById(10L)).thenReturn(Optional.of(p1));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(inv1));

        assertThrows(BusinessRuleException.class,
                () -> ventaService.registrarVenta(request, vendedorCentro));

        verify(ventaRepository, never()).save(any());
        verify(movimientoRepository, never()).saveAll(any());
    }

    @Test
    void registrarVenta_otraSucursal_lanzaAccessDenied() {
        VentaRequest request = new VentaRequest(
                2L,
                MetodoPago.values()[0],
                List.of(new DetalleVentaRequest(10L, 1))
        );

        assertThrows(AccessDeniedException.class,
                () -> ventaService.registrarVenta(request, vendedorCentro));

        verifyNoInteractions(sucursalRepository, usuarioRepository, productoRepository,
                inventarioRepository, ventaRepository, movimientoRepository);
    }

    @Test
    void cancelarVenta_exitosa_reponeStockYRegistraAjusteEntrada() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Usuario vendedor = crearUsuario(3L, "Vendedor Centro", true);
        Usuario gerente = crearUsuario(2L, "Gerente Centro", true);
        Producto p1 = crearProducto(10L, "MON-001", "Monitor 24", new BigDecimal("100.00"), true);
        InventarioSucursal inv1 = crearInventario(centro, p1, 8);

        Venta venta = crearVenta(50L, "V-20261224-ABCD1234", centro, vendedor, EstadoVenta.COMPLETADA);
        DetalleVenta detalle = new DetalleVenta();
        detalle.setProducto(p1);
        detalle.setCantidad(2);
        detalle.setPrecioUnitario(new BigDecimal("100.00"));
        detalle.setSubtotal(new BigDecimal("200.00"));
        venta.agregarDetalle(detalle);

        when(ventaRepository.findByIdConRelaciones(50L)).thenReturn(Optional.of(venta));
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(gerente));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(inv1));
        when(ventaRepository.save(venta)).thenReturn(venta);

        VentaResponse res = ventaService.cancelarVenta(50L, new CancelarVentaRequest("  Error de cobro  "), gerenteCentro);

        assertEquals(EstadoVenta.CANCELADA, res.estado());
        assertEquals(10, inv1.getStockActual());

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<MovimientoInventario>> captor = ArgumentCaptor.forClass(List.class);
        verify(movimientoRepository).saveAll(captor.capture());
        MovimientoInventario mov = captor.getValue().get(0);
        assertEquals(TipoMovimiento.AJUSTE_ENTRADA, mov.getTipo());
        assertEquals(8, mov.getStockAnterior());
        assertEquals(10, mov.getStockNuevo());
        assertTrue(mov.getMotivo().contains("Error de cobro"));
    }

    @Test
    void cancelarVenta_yaCancelada_lanzaBusinessRule() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Usuario vendedor = crearUsuario(3L, "Vendedor Centro", true);
        Venta venta = crearVenta(50L, "V-20261224-YA", centro, vendedor, EstadoVenta.CANCELADA);

        when(ventaRepository.findByIdConRelaciones(50L)).thenReturn(Optional.of(venta));

        assertThrows(BusinessRuleException.class,
                () -> ventaService.cancelarVenta(50L, new CancelarVentaRequest("Duplicada"), gerenteCentro));

        verifyNoInteractions(usuarioRepository, inventarioRepository, movimientoRepository);
    }

    @Test
    void cancelarVenta_otraSucursal_lanzaAccessDenied() {
        Sucursal norte = crearSucursal(2L, "Sucursal Norte", true);
        Usuario vendedor = crearUsuario(4L, "Vendedor Norte", true);
        Venta venta = crearVenta(50L, "V-20261224-NORTE", norte, vendedor, EstadoVenta.COMPLETADA);

        when(ventaRepository.findByIdConRelaciones(50L)).thenReturn(Optional.of(venta));

        assertThrows(AccessDeniedException.class,
                () -> ventaService.cancelarVenta(50L, new CancelarVentaRequest("Motivo"), gerenteCentro));

        verifyNoInteractions(usuarioRepository, inventarioRepository, movimientoRepository);
    }

    @Test
    void obtenerPorId_otraSucursal_lanzaAccessDenied() {
        Sucursal norte = crearSucursal(2L, "Sucursal Norte", true);
        Usuario vendedor = crearUsuario(4L, "Vendedor Norte", true);
        Venta venta = crearVenta(50L, "V-20261224-NORTE", norte, vendedor, EstadoVenta.COMPLETADA);

        when(ventaRepository.findByIdConRelaciones(50L)).thenReturn(Optional.of(venta));

        assertThrows(AccessDeniedException.class,
                () -> ventaService.obtenerPorId(50L, gerenteCentro));
    }

    @Test
    void listarTodas_gerente_filtraPorSuSucursal() {
        when(ventaRepository.findBySucursalIdConRelaciones(1L)).thenReturn(List.of());

        ventaService.listarTodas(gerenteCentro);

        verify(ventaRepository).findBySucursalIdConRelaciones(1L);
        verify(ventaRepository, never()).findAllConRelaciones();
    }

    @Test
    void listarPorSucursal_otraSucursal_lanzaAccessDenied() {
        assertThrows(AccessDeniedException.class,
                () -> ventaService.listarPorSucursal(2L, vendedorCentro));

        verifyNoInteractions(sucursalRepository, ventaRepository);
    }

    private Sucursal crearSucursal(Long id, String nombre, boolean activo) {
        Sucursal s = new Sucursal();
        s.setId(id);
        s.setNombre(nombre);
        s.setActivo(activo);
        return s;
    }

    private Usuario crearUsuario(Long id, String nombre, boolean activo) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setNombre(nombre);
        u.setActivo(activo);
        return u;
    }

    private Producto crearProducto(Long id, String sku, String nombre, BigDecimal precioVenta, boolean activo) {
        Producto p = new Producto();
        p.setId(id);
        p.setSku(sku);
        p.setNombre(nombre);
        p.setPrecioVenta(precioVenta);
        p.setActivo(activo);
        return p;
    }

    private InventarioSucursal crearInventario(Sucursal sucursal, Producto producto, int stockActual) {
        InventarioSucursal i = new InventarioSucursal();
        i.setSucursal(sucursal);
        i.setProducto(producto);
        i.setStockActual(stockActual);
        return i;
    }

    private Venta crearVenta(Long id, String folio, Sucursal sucursal, Usuario usuario, EstadoVenta estado) {
        Venta v = new Venta();
        v.setId(id);
        v.setFolio(folio);
        v.setSucursal(sucursal);
        v.setUsuario(usuario);
        v.setMetodoPago(MetodoPago.values()[0]);
        v.setEstado(estado);
        v.setTotal(new BigDecimal("200.00"));
        return v;
    }
}