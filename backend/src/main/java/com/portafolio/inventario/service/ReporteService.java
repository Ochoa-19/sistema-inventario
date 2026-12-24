package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.ResumenVentasResponse;
import com.portafolio.inventario.dto.StockBajoItemResponse;
import com.portafolio.inventario.dto.StockBajoReporteResponse;
import com.portafolio.inventario.dto.TopProductoResponse;
import com.portafolio.inventario.dto.ValorInventarioResponse;
import com.portafolio.inventario.dto.ValorInventarioSucursalResponse;
import com.portafolio.inventario.entity.EstadoVenta;
import com.portafolio.inventario.entity.InventarioSucursal;
import com.portafolio.inventario.entity.Sucursal;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.InventarioSucursalRepository;
import com.portafolio.inventario.repository.SucursalRepository;
import com.portafolio.inventario.repository.VentaRepository;
import com.portafolio.inventario.security.SucursalAccessValidator;
import com.portafolio.inventario.security.UsuarioPrincipal;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class ReporteService {

    private final VentaRepository ventaRepository;
    private final InventarioSucursalRepository inventarioRepository;
    private final SucursalRepository sucursalRepository;

    public ResumenVentasResponse obtenerResumenVentas(
            LocalDate desde,
            LocalDate hasta,
            Long sucursalId,
            UsuarioPrincipal principal
    ) {
        Long sucursalEfectiva = SucursalAccessValidator.resolverSucursalFiltro(principal, sucursalId);
        validarRangoFechas(desde, hasta);
        Sucursal sucursal = obtenerSucursalOpcional(sucursalEfectiva);

        LocalDateTime inicio = desde != null ? desde.atStartOfDay() : null;
        LocalDateTime fin = hasta != null ? hasta.plusDays(1).atStartOfDay() : null;

        VentaRepository.ResumenVentasProjection resumen = ventaRepository.obtenerResumenVentas(
                EstadoVenta.COMPLETADA, sucursalEfectiva, inicio, fin
        );

        long cantidad = resumen != null && resumen.getCantidadVentas() != null
                ? resumen.getCantidadVentas() : 0L;
        BigDecimal total = normalizar(resumen != null ? resumen.getTotalVendido() : null);
        BigDecimal ticketPromedio = cantidad > 0
                ? total.divide(BigDecimal.valueOf(cantidad), 2, RoundingMode.HALF_UP)
                : normalizar(BigDecimal.ZERO);

        long canceladas = ventaRepository.contarPorEstadoEnRango(
                EstadoVenta.CANCELADA, sucursalEfectiva, inicio, fin
        );

        return new ResumenVentasResponse(
                desde,
                hasta,
                sucursal != null ? sucursal.getId() : null,
                sucursal != null ? sucursal.getNombre() : null,
                cantidad,
                canceladas,
                total,
                ticketPromedio
        );
    }

    public List<TopProductoResponse> obtenerTopProductos(
            LocalDate desde,
            LocalDate hasta,
            Long sucursalId,
            int limite,
            UsuarioPrincipal principal
    ) {
        Long sucursalEfectiva = SucursalAccessValidator.resolverSucursalFiltro(principal, sucursalId);
        validarRangoFechas(desde, hasta);
        obtenerSucursalOpcional(sucursalEfectiva);

        if (limite < 1 || limite > 50) {
            throw new BusinessRuleException("El límite debe estar entre 1 y 50");
        }

        LocalDateTime inicio = desde != null ? desde.atStartOfDay() : null;
        LocalDateTime fin = hasta != null ? hasta.plusDays(1).atStartOfDay() : null;

        return ventaRepository.findTopProductos(
                EstadoVenta.COMPLETADA,
                sucursalEfectiva,
                inicio,
                fin,
                PageRequest.of(0, limite)
        );
    }

    public ValorInventarioResponse obtenerValorInventario(Long sucursalId, UsuarioPrincipal principal) {
        Long sucursalEfectiva = SucursalAccessValidator.resolverSucursalFiltro(principal, sucursalId);
        Sucursal sucursal = obtenerSucursalOpcional(sucursalEfectiva);

        List<ValorInventarioSucursalResponse> porSucursal =
                inventarioRepository.obtenerValorInventarioPorSucursal(sucursalEfectiva);

        long productosActivos = inventarioRepository.contarProductosDistintos(sucursalEfectiva);
        long totalUnidades = porSucursal.stream()
                .mapToLong(ValorInventarioSucursalResponse::totalUnidades)
                .sum();
        BigDecimal costoTotal = porSucursal.stream()
                .map(ValorInventarioSucursalResponse::valorCosto)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal ventaTotal = porSucursal.stream()
                .map(ValorInventarioSucursalResponse::valorVenta)
                .reduce(BigDecimal.ZERO, BigDecimal::add);

        costoTotal = normalizar(costoTotal);
        ventaTotal = normalizar(ventaTotal);
        BigDecimal gananciaTotal = ventaTotal.subtract(costoTotal);
        BigDecimal margenPorcentaje = ventaTotal.compareTo(BigDecimal.ZERO) > 0
                ? gananciaTotal.multiply(BigDecimal.valueOf(100))
                .divide(ventaTotal, 2, RoundingMode.HALF_UP)
                : normalizar(BigDecimal.ZERO);

        return new ValorInventarioResponse(
                sucursal != null ? sucursal.getId() : null,
                sucursal != null ? sucursal.getNombre() : null,
                productosActivos,
                totalUnidades,
                costoTotal,
                ventaTotal,
                gananciaTotal,
                margenPorcentaje,
                porSucursal
        );
    }

    public StockBajoReporteResponse obtenerReporteStockBajo(Long sucursalId, UsuarioPrincipal principal) {
        Long sucursalEfectiva = SucursalAccessValidator.resolverSucursalFiltro(principal, sucursalId);
        Sucursal sucursal = obtenerSucursalOpcional(sucursalEfectiva);

        List<InventarioSucursal> registros = sucursalEfectiva != null
                ? inventarioRepository.findStockBajoPorSucursalConRelaciones(sucursalEfectiva)
                : inventarioRepository.findStockBajoConRelaciones();

        List<StockBajoItemResponse> items = registros.stream()
                .map(this::toStockBajoItem)
                .toList();

        long agotados = items.stream()
                .filter(item -> item.stockActual() == 0)
                .count();
        long totalAlertas = items.size();

        return new StockBajoReporteResponse(
                sucursal != null ? sucursal.getId() : null,
                sucursal != null ? sucursal.getNombre() : null,
                totalAlertas,
                agotados,
                totalAlertas - agotados,
                items
        );
    }

    private StockBajoItemResponse toStockBajoItem(InventarioSucursal i) {
        int actual = i.getStockActual();
        int minimo = i.getProducto().getStockMinimo();
        return new StockBajoItemResponse(
                i.getSucursal().getId(),
                i.getSucursal().getNombre(),
                i.getProducto().getId(),
                i.getProducto().getSku(),
                i.getProducto().getNombre(),
                actual,
                minimo,
                Math.max(0, minimo - actual),
                actual == 0 ? "AGOTADO" : "BAJO"
        );
    }

    private void validarRangoFechas(LocalDate desde, LocalDate hasta) {
        if (desde != null && hasta != null && desde.isAfter(hasta)) {
            throw new BusinessRuleException("La fecha 'desde' no puede ser posterior a 'hasta'");
        }
    }

    private Sucursal obtenerSucursalOpcional(Long sucursalId) {
        if (sucursalId == null) {
            return null;
        }
        return sucursalRepository.findById(sucursalId)
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada con id: " + sucursalId));
    }

    private BigDecimal normalizar(BigDecimal valor) {
        return (valor != null ? valor : BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
    }
}