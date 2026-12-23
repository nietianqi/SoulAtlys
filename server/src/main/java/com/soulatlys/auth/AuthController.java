package com.soulatlys.auth;

import com.soulatlys.auth.AuthService.Session;
import com.soulatlys.auth.AuthService.UserDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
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

    public record PasswordLogin(@NotBlank String email, @NotBlank String password) {
        /** 不让密码跟着请求内容进日志 */
        @Override
        public String toString() {
            return "PasswordLogin";
        }
    }

    public record NewPassword(@NotBlank String password, String reauth) {
        @Override
        public String toString() {
            return "NewPassword";
        }
    }

    private final AuthService auth;
    private final PasswordService passwords;

    public AuthController(AuthService auth, PasswordService passwords) {
        this.auth = auth;
        this.passwords = passwords;
    }

    @PostMapping("/email/start")
    public StartResponse start(@Valid @RequestBody StartRequest req, com.soulatlys.content.Lang lang) {
        return new StartResponse(true, auth.start(req.email(), lang));
    }

    @PostMapping("/email/verify")
    public Session verify(Viewer viewer, @Valid @RequestBody VerifyRequest req) {
        return auth.verify(req.email(), req.code(), req.acceptTerms(), req.locale(), viewer.clientId());
    }

    @PostMapping("/password/login")
    public Session passwordLogin(Viewer viewer, @Valid @RequestBody PasswordLogin req) {
        return passwords.login(req.email(), req.password(), viewer.clientId());
    }

    @GetMapping("/password")
    public PasswordService.Status passwordStatus(Viewer viewer, @RequestHeader(value = "Authorization", required = false) String authorization) {
        return passwords.status(viewer.requireUser(), ViewerArgumentResolver.bearer(authorization));
    }

    @PutMapping("/password")
    public ResponseEntity<Void> setPassword(Viewer viewer, @Valid @RequestBody NewPassword req,
            @RequestHeader(value = "Authorization", required = false) String authorization) {
        passwords.set(viewer.requireUser(), ViewerArgumentResolver.bearer(authorization), req.password(), req.reauth());
        return ResponseEntity.noContent().build();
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
