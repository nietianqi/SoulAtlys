package com.soulatlys.auth;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "app_user")
public class AppUser {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String email;

    @Column(name = "display_name", nullable = false)
    private String displayName;

    @Column(nullable = false)
    private String locale;

    @Column(name = "terms_accepted_at", nullable = false)
    private LocalDateTime termsAcceptedAt;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    /** 只有用户勾选“记住生日”时才保存，可随时删除（PRD F13） */
    @Column(name = "birth_date")
    private LocalDate birthDate;

    /** 后台角色，逗号分隔：MODERATOR 版主、SUPPORT 客服。个人页不能切换为这些身份（PRD 页面清单） */
    @Column(nullable = false)
    private String roles = "";

    /** ACTIVE 正常、CLOSED 已注销（PRD F13） */
    @Column(nullable = false)
    private String status = ACTIVE;

    @Column(name = "closed_at")
    private LocalDateTime closedAt;

    public static final String ACTIVE = "ACTIVE";
    public static final String CLOSED = "CLOSED";

    protected AppUser() {}

    public AppUser(String email, String displayName, String locale, LocalDateTime now) {
        this.email = email;
        this.displayName = displayName;
        this.locale = locale;
        this.termsAcceptedAt = now;
        this.createdAt = now;
    }

    public Long getId() {
        return id;
    }

    public String getEmail() {
        return email;
    }

    public String getDisplayName() {
        return displayName;
    }

    public String getLocale() {
        return locale;
    }

    public void setLocale(String locale) {
        this.locale = locale;
    }

    public boolean hasRole(String role) {
        return roles != null && java.util.Arrays.asList(roles.split(",")).contains(role);
    }

    public void setRoles(String roles) {
        this.roles = roles == null ? "" : roles;
    }

    public LocalDate getBirthDate() {
        return birthDate;
    }

    public void setBirthDate(LocalDate birthDate) {
        this.birthDate = birthDate;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getTermsAcceptedAt() {
        return termsAcceptedAt;
    }

    public String getStatus() {
        return status;
    }

    public boolean isActive() {
        return ACTIVE.equals(status);
    }

    /**
     * 注销：邮箱换成不可登录的占位值（原邮箱只在注销工单里留哈希，用于凭工单查询），
     * 清掉昵称、生日和后台角色。同一邮箱以后再登录会建一个新账号，不会恢复旧数据。
     */
    public void close(LocalDateTime now) {
        this.status = CLOSED;
        this.closedAt = now;
        this.email = "closed-" + id + "@closed.invalid";
        this.displayName = "-";
        this.birthDate = null;
        this.roles = "";
    }
}
