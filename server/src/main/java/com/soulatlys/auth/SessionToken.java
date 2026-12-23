package com.soulatlys.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/** 登录状态。前端保存原始 token，服务端只存它的 SHA-256。 */
@Entity
@Table(name = "session_token")
public class SessionToken {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "token_hash", nullable = false, unique = true)
    private String tokenHash;

    @Column(name = "expires_at", nullable = false)
    private LocalDateTime expiresAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** 这次登录用的是邮箱验证码 */
    @Column(name = "by_code", nullable = false)
    private boolean byCode;

    protected SessionToken() {}

    public SessionToken(Long userId, String tokenHash, LocalDateTime now, int days, boolean byCode) {
        this.userId = userId;
        this.byCode = byCode;
        this.tokenHash = tokenHash;
        this.createdAt = now;
        this.expiresAt = now.plusDays(days);
    }

    public Long getUserId() {
        return userId;
    }

    /** 在这个时间之后用邮箱验证码登录的 */
    public boolean verifiedAfter(LocalDateTime since) {
        return byCode && createdAt.isAfter(since);
    }

    public boolean valid(LocalDateTime now) {
        return now.isBefore(expiresAt);
    }
}
