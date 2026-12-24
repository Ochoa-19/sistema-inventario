package com.portafolio.inventario.service;

import com.portafolio.inventario.dto.LoginRequest;
import com.portafolio.inventario.dto.LoginResponse;
import com.portafolio.inventario.entity.Usuario;
import com.portafolio.inventario.exception.InvalidCredentialsException;
import com.portafolio.inventario.repository.UsuarioRepository;
import com.portafolio.inventario.security.JwtService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        String email = request.email().trim().toLowerCase();

        Usuario usuario = usuarioRepository.findByEmailIgnoreCaseConSucursal(email)
                .orElseThrow(() -> new InvalidCredentialsException("Credenciales inválidas"));

        if (!passwordEncoder.matches(request.password(), usuario.getPasswordHash())) {
            throw new InvalidCredentialsException("Credenciales inválidas");
        }

        if (!Boolean.TRUE.equals(usuario.getActivo())) {
            throw new InvalidCredentialsException("La cuenta está desactivada");
        }

        String token = jwtService.generarToken(usuario);
        return new LoginResponse(
                token,
                "Bearer",
                jwtService.getExpirationMs(),
                usuario.getId(),
                usuario.getNombre(),
                usuario.getEmail(),
                usuario.getRol(),
                usuario.getSucursal() != null ? usuario.getSucursal().getId() : null,
                usuario.getSucursal() != null ? usuario.getSucursal().getNombre() : null
        );
    }
}