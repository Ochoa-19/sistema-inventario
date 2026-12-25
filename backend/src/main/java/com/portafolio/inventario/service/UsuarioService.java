package com.portafolio.inventario.service;

import org.springframework.security.crypto.password.PasswordEncoder;
import com.portafolio.inventario.dto.UsuarioRequest;
import com.portafolio.inventario.dto.UsuarioResponse;
import com.portafolio.inventario.entity.RolUsuario;
import com.portafolio.inventario.entity.Sucursal;
import com.portafolio.inventario.entity.Usuario;
import com.portafolio.inventario.exception.BusinessRuleException;
import com.portafolio.inventario.exception.DuplicateResourceException;
import com.portafolio.inventario.exception.ResourceNotFoundException;
import com.portafolio.inventario.repository.SucursalRepository;
import com.portafolio.inventario.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Service
@RequiredArgsConstructor
public class UsuarioService {

    private final UsuarioRepository usuarioRepository;
    private final SucursalRepository sucursalRepository;
    private final PasswordEncoder passwordEncoder;

    @Transactional(readOnly = true)
    public List<UsuarioResponse> listarTodos() {
        return usuarioRepository.findAllConSucursal()
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public UsuarioResponse obtenerPorId(Long id) {
        Usuario usuario = usuarioRepository.findByIdConSucursal(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con id: " + id));
        return toResponse(usuario);
    }

    @Transactional
    public UsuarioResponse crear(UsuarioRequest request) {
        String email = request.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("Ya existe un usuario con el correo: " + email);
        }
        if (request.password() == null || request.password().isBlank()) {
            throw new BusinessRuleException("La contraseña es obligatoria al crear un usuario");
        }
        Sucursal sucursal = resolverSucursal(request.rol(), request.sucursalId());

        Usuario usuario = new Usuario();
        usuario.setNombre(request.nombre().trim());
        usuario.setEmail(email);
        usuario.setPasswordHash(passwordEncoder.encode(request.password()));
        usuario.setRol(request.rol());
        usuario.setSucursal(sucursal);
        usuario.setActivo(true);

        return toResponse(usuarioRepository.save(usuario));
    }

    @Transactional
    public UsuarioResponse actualizar(Long id, UsuarioRequest request) {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con id: " + id));

        String email = request.email().trim().toLowerCase();
        if (usuarioRepository.existsByEmailIgnoreCaseAndIdNot(email, id)) {
            throw new DuplicateResourceException("Ya existe otro usuario con el correo: " + email);
        }
        Sucursal sucursal = resolverSucursal(request.rol(), request.sucursalId());

        usuario.setNombre(request.nombre().trim());
        usuario.setEmail(email);
        if (request.password() != null && !request.password().isBlank()) {
            usuario.setPasswordHash(passwordEncoder.encode(request.password()));
        }
        usuario.setRol(request.rol());
        usuario.setSucursal(sucursal);

        return toResponse(usuarioRepository.save(usuario));
    }

    @Transactional
    public void desactivar(Long id) {
        Usuario usuario = usuarioRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con id: " + id));
        usuario.setActivo(false);
        usuarioRepository.save(usuario);
    }

    @Transactional
    public UsuarioResponse reactivar(Long id) {
        Usuario usuario = usuarioRepository.findByIdConSucursal(id)
                .orElseThrow(() -> new ResourceNotFoundException("Usuario no encontrado con id: " + id));
        usuario.setActivo(true);
        return toResponse(usuarioRepository.save(usuario));
    }

    private Sucursal resolverSucursal(RolUsuario rol, Long sucursalId) {
        if (rol != RolUsuario.ADMIN && sucursalId == null) {
            throw new BusinessRuleException("Un usuario con rol " + rol + " debe tener una sucursal asignada");
        }
        if (sucursalId == null) {
            return null;
        }
        return sucursalRepository.findById(sucursalId)
                .orElseThrow(() -> new ResourceNotFoundException("Sucursal no encontrada con id: " + sucursalId));
    }

    private UsuarioResponse toResponse(Usuario u) {
        return new UsuarioResponse(
                u.getId(),
                u.getNombre(),
                u.getEmail(),
                u.getRol(),
                u.getSucursal() != null ? u.getSucursal().getId() : null,
                u.getSucursal() != null ? u.getSucursal().getNombre() : null,
                u.getActivo(),
                u.getCreadoEn(),
                u.getActualizadoEn()
        );
    }
}