package com.portafolio.inventario.security;

import com.portafolio.inventario.entity.RolUsuario;
import com.portafolio.inventario.entity.Usuario;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.util.Date;

@Service
public class JwtService {

    private final SecretKey secretKey;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms:86400000}") long expirationMs
    ) {
        byte[] keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("app.jwt.secret debe tener al menos 32 bytes");
        }
        this.secretKey = Keys.hmacShaKeyFor(keyBytes);
        this.expirationMs = expirationMs;
    }

    public String generarToken(Usuario usuario) {
        Date ahora = new Date();
        Date expiracion = new Date(ahora.getTime() + expirationMs);

        var builder = Jwts.builder()
                .subject(usuario.getEmail())
                .claim("uid", usuario.getId())
                .claim("rol", usuario.getRol().name())
                .issuedAt(ahora)
                .expiration(expiracion);

        if (usuario.getSucursal() != null) {
            builder.claim("sucursalId", usuario.getSucursal().getId());
        }

        return builder.signWith(secretKey).compact();
    }

    public long getExpirationMs() {
        return expirationMs;
    }

    public UsuarioPrincipal extraerPrincipal(String token) {
        Claims claims = Jwts.parser()
                .verifyWith(secretKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();

        String email = claims.getSubject();
        Number uidRaw = claims.get("uid", Number.class);
        String rolTexto = claims.get("rol", String.class);
        Number sucursalRaw = claims.get("sucursalId", Number.class);

        if (email == null || uidRaw == null || rolTexto == null) {
            throw new JwtException("Token JWT incompleto");
        }

        Long sucursalId = sucursalRaw != null ? sucursalRaw.longValue() : null;
        return new UsuarioPrincipal(uidRaw.longValue(), email, RolUsuario.valueOf(rolTexto), sucursalId);
    }
}