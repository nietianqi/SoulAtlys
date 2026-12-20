package com.soulatlys.auth;

import com.soulatlys.auth.AuthService.Session;
import com.soulatlys.auth.AuthService.UserDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    public record StartRequest(@NotBlank String email) {}

    public record StartResponse(boolean sent, String devCode) {}

    public record VerifyRequest(
            @NotBlank String email,
            @NotBlank @Pattern(regexp = "\\d{6}") String code,
            boolean acceptTerms,
            String locale) {}

    public record MeResponse(UserDto user) {}

    private final AuthService auth;

    public AuthController(AuthService auth) {
        this.auth = auth;
    }

    @PostMapping("/email/start")
    public StartResponse start(@Valid @RequestBody StartRequest req, com.soulatlys.content.Lang lang) {
        return new StartResponse(true, auth.start(req.email(), lang));
    }

    @PostMapping("/email/verify")
    public Session verify(Viewer viewer, @Valid @RequestBody VerifyRequest req) {
        return auth.verify(req.email(), req.code(), req.acceptTerms(), req.locale(), viewer.clientId());
    }

    @GetMapping("/me")
    public MeResponse me(Viewer viewer) {
        return new MeResponse(auth.me(viewer.requireUser()));
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(@RequestHeader(value = "Authorization", required = false) String authorization) {
        auth.logout(ViewerArgumentResolver.bearer(authorization));
        return ResponseEntity.noContent().build();
    }
}
