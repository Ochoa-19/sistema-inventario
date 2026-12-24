package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.MovimientoInventarioRequest;
import com.portafolio.inventario.dto.MovimientoInventarioResponse;
import com.portafolio.inventario.dto.TraspasoRequest;
import com.portafolio.inventario.entity.*;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.repository.*;
import com.portafolio.inventario.security.UsuarioPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InOrder;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MovimientoInventarioServiceTest {

    @Mock
    private MovimientoInventarioRepository movimientoRepository;

    @Mock
    private InventarioSucursalRepository inventarioRepository;

    @Mock
    private SucursalRepository sucursalRepository;

    @Mock
    private ProductoRepository productoRepository;

    @Mock
    private UsuarioRepository usuarioRepository;

    @InjectMocks
    private MovimientoInventarioService movimientoService;

    private final UsuarioPrincipal admin = new UsuarioPrincipal(1L, "admin@demo.com", RolUsuario.ADMIN, null);
    private final UsuarioPrincipal gerenteCentro = new UsuarioPrincipal(2L, "gerente.centro@demo.com", RolUsuario.GERENTE, 1L);

    @Test
    void registrarMovimiento_entrada_incrementaStock() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Producto producto = crearProducto(10L, "MON-001", "Monitor 24", true);
        Usuario gerente = crearUsuario(2L, "Gerente Centro", true);
        InventarioSucursal inv = crearInventario(centro, producto, 10);

        MovimientoInventarioRequest request = new MovimientoInventarioRequest(
                1L, 10L, TipoMovimiento.ENTRADA, 5, "  Compra a proveedor  "
        );

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(productoRepository.findById(10L)).thenReturn(Optional.of(producto));
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(gerente));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(inv));
        when(movimientoRepository.save(any(MovimientoInventario.class))).thenAnswer(i -> {
            MovimientoInventario m = i.getArgument(0);
            m.setId(100L);
            return m;
        });

        MovimientoInventarioResponse res = movimientoService.registrarMovimiento(request, gerenteCentro);

        assertEquals(100L, res.id());
        assertEquals(15, inv.getStockActual());
        assertEquals(10, res.stockAnterior());
        assertEquals(15, res.stockNuevo());
        assertEquals(TipoMovimiento.ENTRADA, res.tipo());
        assertEquals("Compra a proveedor", res.motivo());
    }

    @Test
    void registrarMovimiento_ajusteSalidaSinStock_lanzaBusinessRule() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Producto producto = crearProducto(10L, "MON-001", "Monitor 24", true);
        Usuario gerente = crearUsuario(2L, "Gerente Centro", true);
        InventarioSucursal inv = crearInventario(centro, producto, 4);

        MovimientoInventarioRequest request = new MovimientoInventarioRequest(
                1L, 10L, TipoMovimiento.AJUSTE_SALIDA, 10, "Merma"
        );

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(productoRepository.findById(10L)).thenReturn(Optional.of(producto));
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(gerente));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(inv));

        assertThrows(BusinessRuleException.class,
                () -> movimientoService.registrarMovimiento(request, gerenteCentro));

        verify(inventarioRepository, never()).save(any());
        verifyNoInteractions(movimientoRepository);
    }

    @Test
    void registrarMovimiento_tipoNoPermitido_lanzaBusinessRule() {
        MovimientoInventarioRequest request = new MovimientoInventarioRequest(
                1L, 10L, TipoMovimiento.SALIDA_VENTA, 2, "Venta manual"
        );

        assertThrows(BusinessRuleException.class,
                () -> movimientoService.registrarMovimiento(request, admin));

        verifyNoInteractions(sucursalRepository, productoRepository, usuarioRepository,
                inventarioRepository, movimientoRepository);
    }

    @Test
    void registrarMovimiento_otraSucursal_lanzaAccessDenied() {
        MovimientoInventarioRequest request = new MovimientoInventarioRequest(
                2L, 10L, TipoMovimiento.ENTRADA, 5, "Compra"
        );

        assertThrows(AccessDeniedException.class,
                () -> movimientoService.registrarMovimiento(request, gerenteCentro));

        verifyNoInteractions(sucursalRepository, productoRepository, usuarioRepository,
                inventarioRepository, movimientoRepository);
    }

    @Test
    void registrarTraspaso_exitoso_descuentaOrigenYSumaDestinoYOrdenaBloqueo() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Sucursal norte = crearSucursal(2L, "Sucursal Norte", true);
        Producto producto = crearProducto(10L, "MON-001", "Monitor 24", true);
        Usuario gerente = crearUsuario(2L, "Gerente Centro", true);
        InventarioSucursal invOrigen = crearInventario(centro, producto, 10);
        InventarioSucursal invDestino = crearInventario(norte, producto, 3);

        TraspasoRequest request = new TraspasoRequest(1L, 2L, 10L, 4, "  Reabasto semanal  ");

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(sucursalRepository.findById(2L)).thenReturn(Optional.of(norte));
        when(productoRepository.findById(10L)).thenReturn(Optional.of(producto));
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(gerente));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(invOrigen));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(2L, 10L)).thenReturn(Optional.of(invDestino));
        when(movimientoRepository.save(any(MovimientoInventario.class))).thenAnswer(i -> i.getArgument(0));

        List<MovimientoInventarioResponse> res = movimientoService.registrarTraspaso(request, gerenteCentro);

        assertEquals(2, res.size());
        assertEquals(6, invOrigen.getStockActual());
        assertEquals(7, invDestino.getStockActual());

        assertEquals(TipoMovimiento.TRASPASO_SALIDA, res.get(0).tipo());
        assertEquals(1L, res.get(0).sucursalId());
        assertEquals(10, res.get(0).stockAnterior());
        assertEquals(6, res.get(0).stockNuevo());
        assertTrue(res.get(0).motivo().contains("Sucursal Norte"));

        assertEquals(TipoMovimiento.TRASPASO_ENTRADA, res.get(1).tipo());
        assertEquals(2L, res.get(1).sucursalId());
        assertEquals(3, res.get(1).stockAnterior());
        assertEquals(7, res.get(1).stockNuevo());
        assertTrue(res.get(1).motivo().contains("Sucursal Centro"));

        InOrder orden = inOrder(inventarioRepository);
        orden.verify(inventarioRepository).findBySucursalIdAndProductoIdForUpdate(1L, 10L);
        orden.verify(inventarioRepository).findBySucursalIdAndProductoIdForUpdate(2L, 10L);
    }

    @Test
    void registrarTraspaso_origenMayorQueDestino_mantieneOrdenDeBloqueoPorId() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Sucursal norte = crearSucursal(2L, "Sucursal Norte", true);
        Producto producto = crearProducto(10L, "MON-001", "Monitor 24", true);
        Usuario adminUsuario = crearUsuario(1L, "Admin", true);
        InventarioSucursal invDestino = crearInventario(centro, producto, 2);
        InventarioSucursal invOrigen = crearInventario(norte, producto, 8);

        TraspasoRequest request = new TraspasoRequest(2L, 1L, 10L, 3, "Balanceo de stock");

        when(sucursalRepository.findById(2L)).thenReturn(Optional.of(norte));
        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(productoRepository.findById(10L)).thenReturn(Optional.of(producto));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(adminUsuario));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(invDestino));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(2L, 10L)).thenReturn(Optional.of(invOrigen));
        when(movimientoRepository.save(any(MovimientoInventario.class))).thenAnswer(i -> i.getArgument(0));

        movimientoService.registrarTraspaso(request, admin);

        assertEquals(5, invOrigen.getStockActual());
        assertEquals(5, invDestino.getStockActual());

        InOrder orden = inOrder(inventarioRepository);
        orden.verify(inventarioRepository).findBySucursalIdAndProductoIdForUpdate(1L, 10L);
        orden.verify(inventarioRepository).findBySucursalIdAndProductoIdForUpdate(2L, 10L);
    }

    @Test
    void registrarTraspaso_origenYDestinoIguales_lanzaBusinessRule() {
        TraspasoRequest request = new TraspasoRequest(1L, 1L, 10L, 2, "Misma sucursal");

        assertThrows(BusinessRuleException.class,
                () -> movimientoService.registrarTraspaso(request, gerenteCentro));

        verifyNoInteractions(sucursalRepository, productoRepository, usuarioRepository,
                inventarioRepository, movimientoRepository);
    }

    @Test
    void registrarTraspaso_stockInsuficienteEnOrigen_lanzaBusinessRule() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro", true);
        Sucursal norte = crearSucursal(2L, "Sucursal Norte", true);
        Producto producto = crearProducto(10L, "MON-001", "Monitor 24", true);
        Usuario gerente = crearUsuario(2L, "Gerente Centro", true);
        InventarioSucursal invOrigen = crearInventario(centro, producto, 2);
        InventarioSucursal invDestino = crearInventario(norte, producto, 5);

        TraspasoRequest request = new TraspasoRequest(1L, 2L, 10L, 5, "Excede stock");

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(sucursalRepository.findById(2L)).thenReturn(Optional.of(norte));
        when(productoRepository.findById(10L)).thenReturn(Optional.of(producto));
        when(usuarioRepository.findById(2L)).thenReturn(Optional.of(gerente));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(1L, 10L)).thenReturn(Optional.of(invOrigen));
        when(inventarioRepository.findBySucursalIdAndProductoIdForUpdate(2L, 10L)).thenReturn(Optional.of(invDestino));

        assertThrows(BusinessRuleException.class,
                () -> movimientoService.registrarTraspaso(request, gerenteCentro));

        verify(inventarioRepository, never()).save(any());
        verifyNoInteractions(movimientoRepository);
    }

    @Test
    void registrarTraspaso_gerenteDesdeOtraSucursal_lanzaAccessDenied() {
        TraspasoRequest request = new TraspasoRequest(2L, 1L, 10L, 2, "Sin permiso");

        assertThrows(AccessDeniedException.class,
                () -> movimientoService.registrarTraspaso(request, gerenteCentro));

        verifyNoInteractions(sucursalRepository, productoRepository, usuarioRepository,
                inventarioRepository, movimientoRepository);
    }

    @Test
    void listarPorSucursal_otraSucursal_lanzaAccessDenied() {
        assertThrows(AccessDeniedException.class,
                () -> movimientoService.listarPorSucursal(2L, gerenteCentro));

        verifyNoInteractions(sucursalRepository, movimientoRepository);
    }

    @Test
    void listarTodos_gerente_filtraPorSuSucursal() {
        when(movimientoRepository.findBySucursalIdConRelaciones(1L)).thenReturn(List.of());

        movimientoService.listarTodos(gerenteCentro);

        verify(movimientoRepository).findBySucursalIdConRelaciones(1L);
        verify(movimientoRepository, never()).findAllConRelaciones();
    }

    private Sucursal crearSucursal(Long id, String nombre, boolean activo) {
        Sucursal s = new Sucursal();
        s.setId(id);
        s.setNombre(nombre);
        s.setActivo(activo);
        return s;
    }

    private Producto crearProducto(Long id, String sku, String nombre, boolean activo) {
        Producto p = new Producto();
        p.setId(id);
        p.setSku(sku);
        p.setNombre(nombre);
        p.setActivo(activo);
        return p;
    }

    private Usuario crearUsuario(Long id, String nombre, boolean activo) {
        Usuario u = new Usuario();
        u.setId(id);
        u.setNombre(nombre);
        u.setActivo(activo);
        return u;
    }

    private InventarioSucursal crearInventario(Sucursal sucursal, Producto producto, int stockActual) {
        InventarioSucursal i = new InventarioSucursal();
        i.setSucursal(sucursal);
        i.setProducto(producto);
        i.setStockActual(stockActual);
        return i;
    }
}