package com.portafolio.inventario.config;

import com.portafolio.inventario.repository.UsuarioRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.context.annotation.Profile;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;

@Slf4j
@Component
@Profile("dev")
@RequiredArgsConstructor
public class DemoPasswordInitializer implements CommandLineRunner {

    private final UsuarioRepository usuarioRepository;
    private final PasswordEncoder passwordEncoder;

    @Override
    @Transactional
    public void run(String... args) {
        Map<String, String> passwordsDemo = Map.of(
                "admin@demo.com", "Admin123!",
                "gerente.centro@demo.com", "Gerente123!",
                "vendedor.centro@demo.com", "Vendedor123!"
        );

        passwordsDemo.forEach((email, rawPassword) ->
                usuarioRepository.findByEmailIgnoreCaseConSucursal(email).ifPresent(usuario -> {
                    String actual = usuario.getPasswordHash();
                    if (actual == null || !actual.startsWith("$2")) {
                        usuario.setPasswordHash(passwordEncoder.encode(rawPassword));
                        usuarioRepository.save(usuario);
                        log.info("Hash BCrypt generado para usuario demo: {}", email);
                    }
                })
        );
    }
}