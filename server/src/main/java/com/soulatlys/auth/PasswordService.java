package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.privacy.PrivacyService;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 登录密码：自愿设置，随时可以改用验证码登录，所以没有另外的找回流程。
 * 设置和修改前必须用邮箱验证码确认过是本人。
 */
@Service
public class PasswordService {

    static final int MIN_LENGTH = 8;
    /** BCrypt 只认前 72 个字节，更长的会被悄悄截断，所以直接不接受 */
    static final int MAX_BYTES = 72;
    static final int MAX_FAILURES = 5;
    static final int LOCK_MINUTES = 15;
    static final int FRESH_MINUTES = 10;

    /** set：设置过密码；verified：刚用验证码登录，现在设置不用再验证 */
    public record Status(boolean set, boolean verified) {}

    private final JdbcClient db;
    private final AppUserRepository users;
    private final SessionTokenRepository sessions;
    private final AuthService auth;
    private final PrivacyService privacy;
    private final Times times;
    private final BCryptPasswordEncoder encoder = new BCryptPasswordEncoder();
    /** 邮箱没注册或没设密码时也照样算一遍，免得从快慢看出来 */
    private final String nobody = encoder.encode("nobody");

    public PasswordService(JdbcClient db, AppUserRepository users, SessionTokenRepository sessions, AuthService auth,
            PrivacyService privacy, Times times) {
        this.db = db;
        this.users = users;
        this.sessions = sessions;
        this.auth = auth;
        this.privacy = privacy;
        this.times = times;
    }

    private record Account(long id, String passwordHash) {}

    private record Attempts(int failures, LocalDateTime lastAt) {}

    /** 邮箱没注册、没设密码、密码不对，返回同一个错误 */
    @Transactional(noRollbackFor = ApiException.class)
    public AuthService.Session login(String rawEmail, String password, String clientId) {
        String email = AuthService.normalize(rawEmail);
        String key = attemptKey(email);
        countAttempt(key);
        var account = db.sql("select id, password_hash from app_user where email = :e and status = 'ACTIVE'")
                .param("e", email).query(Account.class).optional();
        String hash = account.map(Account::passwordHash).orElse(null);
        boolean fits = bytes(password) <= MAX_BYTES;
        boolean ok = encoder.matches(fits ? password : "", hash == null ? nobody : hash) && fits && hash != null;
        if (!ok) throw ApiException.badRequest("PASSWORD_WRONG", "邮箱或密码不对");
        clearAttempts(key);
        return auth.issue(users.findById(account.get().id()).orElseThrow(ApiException::unauthorized), clientId);
    }

    @Transactional(readOnly = true)
    public Status status(long userId, String token) {
        boolean set = db.sql("select count(*) from app_user where id = :u and password_hash is not null")
                .param("u", userId).query(Long.class).single() > 0;
        return new Status(set, fresh(userId, token));
    }

    /** 设置或修改。修改后其他设备退出登录，当前设备保持登录 */
    @Transactional
    public void set(long userId, String token, String password, String reauth) {
        if (password == null || password.length() < MIN_LENGTH) {
            throw ApiException.badRequest("PASSWORD_SHORT", "密码至少 " + MIN_LENGTH + " 位");
        }
        if (bytes(password) > MAX_BYTES) throw ApiException.badRequest("PASSWORD_LONG", "密码太长了");
        // 和注销用同一个行锁：账号注销后不能再写入密码
        var account = db.sql("select id, password_hash from app_user where id = :u and status = 'ACTIVE' for update")
                .param("u", userId).query(Account.class).optional().orElseThrow(ApiException::unauthorized);
        if (!fresh(userId, token)) privacy.consumeReauth(userId, reauth);
        db.sql("update app_user set password_hash = :h where id = :u")
                .param("h", encoder.encode(password)).param("u", userId).update();
        if (account.passwordHash() != null) sessions.deleteOthers(userId, Hashes.sha256Hex(token));
        clearAttempts(attemptKey(users.findById(userId).orElseThrow(ApiException::unauthorized).getEmail()));
    }

    /** 计数只管 15 分钟内的限制，过一天就没有用了 */
    @Scheduled(fixedDelay = 3_600_000, initialDelay = 60_000)
    @Transactional
    public void purgeAttempts() {
        db.sql("delete from password_attempt where last_at < :t").param("t", times.nowUtc().minusDays(1)).update();
    }

    /**
     * 先记一次再核对密码。这一行锁到事务结束，同一邮箱的请求逐个进行，同时发很多个也只能试 5 次。
     * 锁定期间的尝试不延长锁定时间，别人不能靠一直输错让本人永远用不了密码。
     */
    private void countAttempt(String key) {
        var now = times.nowUtc();
        db.sql("insert into password_attempt (email_hash, failures, last_at) values (:k, 0, :t) on duplicate key update failures = failures")
                .param("k", key).param("t", now).update();
        var before = db.sql("select failures, last_at from password_attempt where email_hash = :k for update")
                .param("k", key).query(Attempts.class).single();
        boolean expired = !before.lastAt().plusMinutes(LOCK_MINUTES).isAfter(now);
        if (!expired && before.failures() >= MAX_FAILURES) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "PASSWORD_LOCKED", "输错次数太多，请用验证码登录");
        }
        db.sql("update password_attempt set failures = :f, last_at = :t where email_hash = :k")
                .param("f", expired ? 1 : before.failures() + 1).param("t", now).param("k", key).update();
    }

    private void clearAttempts(String key) {
        db.sql("delete from password_attempt where email_hash = :k").param("k", key).update();
    }

    private boolean fresh(long userId, String token) {
        if (token == null) return false;
        return sessions.findByTokenHash(Hashes.sha256Hex(token))
                .filter(s -> s.getUserId() == userId && s.verifiedAfter(times.nowUtc().minusMinutes(FRESH_MINUTES)))
                .isPresent();
    }

    static String attemptKey(String email) {
        return Hashes.sha256Hex("password:" + email);
    }

    private static int bytes(String text) {
        return text.getBytes(StandardCharsets.UTF_8).length;
    }
}
