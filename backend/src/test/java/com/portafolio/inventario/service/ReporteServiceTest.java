package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.ResumenVentasResponse;
import com.portafolio.inventario.dto.StockBajoReporteResponse;
import com.portafolio.inventario.dto.ValorInventarioResponse;
import com.portafolio.inventario.dto.ValorInventarioSucursalResponse;
import com.portafolio.inventario.entity.EstadoVenta;
import com.portafolio.inventario.entity.InventarioSucursal;
import com.portafolio.inventario.entity.Producto;
import com.portafolio.inventario.entity.RolUsuario;
import com.portafolio.inventario.entity.Sucursal;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.repository.InventarioSucursalRepository;
import com.portafolio.inventario.repository.SucursalRepository;
import com.portafolio.inventario.repository.VentaRepository;
import com.portafolio.inventario.security.UsuarioPrincipal;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.mockito.Mockito.verifyNoInteractions;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class ReporteServiceTest {

    @Mock
    private VentaRepository ventaRepository;

    @Mock
    private InventarioSucursalRepository inventarioRepository;

    @Mock
    private SucursalRepository sucursalRepository;

    @InjectMocks
    private ReporteService reporteService;

    private final UsuarioPrincipal admin = new UsuarioPrincipal(1L, "admin@demo.com", RolUsuario.ADMIN, null);
    private final UsuarioPrincipal gerenteCentro = new UsuarioPrincipal(2L, "gerente.centro@demo.com", RolUsuario.GERENTE, 1L);

    @Test
    void obtenerResumenVentas_calculaTicketPromedioCorrectamente() {
        LocalDate desde = LocalDate.of(2026, 12, 1);
        LocalDate hasta = LocalDate.of(2026, 12, 31);
        Sucursal centro = crearSucursal(1L, "Sucursal Centro");

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(ventaRepository.obtenerResumenVentas(
                EstadoVenta.COMPLETADA, 1L, desde.atStartOfDay(), hasta.plusDays(1).atStartOfDay()
        )).thenReturn(resumenProjection(3L, new BigDecimal("100.00")));
        when(ventaRepository.contarPorEstadoEnRango(
                EstadoVenta.CANCELADA, 1L, desde.atStartOfDay(), hasta.plusDays(1).atStartOfDay()
        )).thenReturn(1L);

        ResumenVentasResponse res = reporteService.obtenerResumenVentas(desde, hasta, 1L, admin);

        assertEquals(3L, res.cantidadVentas());
        assertEquals(1L, res.ventasCanceladas());
        assertEquals(new BigDecimal("100.00"), res.totalVendido());
        assertEquals(new BigDecimal("33.33"), res.ticketPromedio());
        assertEquals("Sucursal Centro", res.sucursalNombre());
    }

    @Test
    void obtenerResumenVentas_sinVentas_ticketPromedioCero() {
        when(ventaRepository.obtenerResumenVentas(EstadoVenta.COMPLETADA, null, null, null))
                .thenReturn(resumenProjection(0L, null));
        when(ventaRepository.contarPorEstadoEnRango(EstadoVenta.CANCELADA, null, null, null))
                .thenReturn(0L);

        ResumenVentasResponse res = reporteService.obtenerResumenVentas(null, null, null, admin);

        assertEquals(0L, res.cantidadVentas());
        assertEquals(new BigDecimal("0.00"), res.totalVendido());
        assertEquals(new BigDecimal("0.00"), res.ticketPromedio());
    }

    @Test
    void obtenerResumenVentas_gerenteSinFiltro_forzaSuSucursal() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro");

        when(sucursalRepository.findById(1L)).thenReturn(Optional.of(centro));
        when(ventaRepository.obtenerResumenVentas(EstadoVenta.COMPLETADA, 1L, null, null))
                .thenReturn(resumenProjection(2L, new BigDecimal("500.00")));
        when(ventaRepository.contarPorEstadoEnRango(EstadoVenta.CANCELADA, 1L, null, null))
                .thenReturn(0L);

        ResumenVentasResponse res = reporteService.obtenerResumenVentas(null, null, null, gerenteCentro);

        assertEquals(1L, res.sucursalId());
        assertEquals(new BigDecimal("250.00"), res.ticketPromedio());
    }

    @Test
    void obtenerResumenVentas_gerenteOtraSucursal_lanzaAccessDenied() {
        assertThrows(AccessDeniedException.class,
                () -> reporteService.obtenerResumenVentas(null, null, 2L, gerenteCentro));

        verifyNoInteractions(ventaRepository, sucursalRepository);
    }

    @Test
    void obtenerResumenVentas_rangoFechasInvalido_lanzaBusinessRule() {
        LocalDate desde = LocalDate.of(2026, 12, 31);
        LocalDate hasta = LocalDate.of(2026, 12, 1);

        assertThrows(BusinessRuleException.class,
                () -> reporteService.obtenerResumenVentas(desde, hasta, null, admin));
    }

    @Test
    void obtenerTopProductos_limiteFueraDeRango_lanzaBusinessRule() {
        assertThrows(BusinessRuleException.class,
                () -> reporteService.obtenerTopProductos(null, null, null, 0, admin));
        assertThrows(BusinessRuleException.class,
                () -> reporteService.obtenerTopProductos(null, null, null, 51, admin));

        verifyNoInteractions(ventaRepository);
    }

    @Test
    void obtenerValorInventario_calculaTotalesYMargenPorcentaje() {
        ValorInventarioSucursalResponse centro = new ValorInventarioSucursalResponse(
                1L, "Sucursal Centro", 2L, 5L, new BigDecimal("100.00"), new BigDecimal("200.00")
        );
        ValorInventarioSucursalResponse norte = new ValorInventarioSucursalResponse(
                2L, "Sucursal Norte", 3L, 5L, new BigDecimal("300.00"), new BigDecimal("300.00")
        );

        when(inventarioRepository.obtenerValorInventarioPorSucursal(null))
                .thenReturn(List.of(centro, norte));
        when(inventarioRepository.contarProductosDistintos(null)).thenReturn(4L);

        ValorInventarioResponse res = reporteService.obtenerValorInventario(null, admin);

        assertEquals(4L, res.productosActivos());
        assertEquals(10L, res.totalUnidades());
        assertEquals(new BigDecimal("400.00"), res.valorCostoTotal());
        assertEquals(new BigDecimal("500.00"), res.valorVentaTotal());
        assertEquals(new BigDecimal("100.00"), res.gananciaProyectadaTotal());
        assertEquals(new BigDecimal("20.00"), res.margenProyectadoPorcentaje());
    }

    @Test
    void obtenerReporteStockBajo_clasificaAgotadosYEnRiesgo() {
        Sucursal centro = crearSucursal(1L, "Sucursal Centro");
        Producto monitor = crearProducto(1L, "MON-001", "Monitor 24", 3);
        Producto teclado = crearProducto(2L, "TEC-001", "Teclado RGB", 5);

        InventarioSucursal agotado = crearInventario(centro, monitor, 0);
        InventarioSucursal enRiesgo = crearInventario(centro, teclado, 5);

        when(inventarioRepository.findStockBajoConRelaciones()).thenReturn(List.of(agotado, enRiesgo));

        StockBajoReporteResponse res = reporteService.obtenerReporteStockBajo(null, admin);

        assertEquals(2L, res.totalAlertas());
        assertEquals(1L, res.totalAgotados());
        assertEquals(1L, res.totalEnRiesgo());
        assertEquals("AGOTADO", res.items().get(0).estadoStock());
        assertEquals(3, res.items().get(0).faltante());
        assertEquals("BAJO", res.items().get(1).estadoStock());
        assertEquals(0, res.items().get(1).faltante());
    }

    private Sucursal crearSucursal(Long id, String nombre) {
        Sucursal s = new Sucursal();
        s.setId(id);
        s.setNombre(nombre);
        return s;
    }

    private Producto crearProducto(Long id, String sku, String nombre, int stockMinimo) {
        Producto p = new Producto();
        p.setId(id);
        p.setSku(sku);
        p.setNombre(nombre);
        p.setStockMinimo(stockMinimo);
        return p;
    }

    private InventarioSucursal crearInventario(Sucursal sucursal, Producto producto, int stockActual) {
        InventarioSucursal i = new InventarioSucursal();
        i.setSucursal(sucursal);
        i.setProducto(producto);
        i.setStockActual(stockActual);
        return i;
    }

    private VentaRepository.ResumenVentasProjection resumenProjection(Long cantidad, BigDecimal total) {
        return new VentaRepository.ResumenVentasProjection() {
            @Override
            public Long getCantidadVentas() {
                return cantidad;
            }

            @Override
            public BigDecimal getTotalVendido() {
                return total;
            }
        };
    }
}