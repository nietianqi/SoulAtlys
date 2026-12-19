package com.soulatlys.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/** 邮箱验证码。只存哈希，10 分钟有效，最多试 5 次。 */
@Entity
@Table(name = "login_code")
public class LoginCode {

    public static final int MAX_ATTEMPTS = 5;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String email;

    @Column(name = "code_hash", nullable = false)
    private String codeHash;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(nullable = false)
    private int attempts;

    @Column(nullable = false)
    private boolean consumed;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected LoginCode() {}

    public LoginCode(String email, String codeHash, LocalDateTime now) {
        this.email = email;
        this.codeHash = codeHash;
        this.createdAt = now;
        this.expiresAt = now.plusMinutes(10);
    }

    public boolean usable(LocalDateTime now) {
        return !consumed && attempts < MAX_ATTEMPTS && now.isBefore(expiresAt);
    }

    public String getCodeHash() {
        return codeHash;
    }

    public void failedAttempt() {
        attempts++;
    }

    public void consume() {
        consumed = true;
    }
}
