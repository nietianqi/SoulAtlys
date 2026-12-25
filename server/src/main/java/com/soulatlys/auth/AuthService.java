package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.usage.DailyUsageService;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Locale;
import java.util.Optional;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private static final Pattern EMAIL = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final int CODES_PER_HOUR = 5;

    public record UserDto(long id, String email, String displayName, String locale) {
        static UserDto of(AppUser u) {
            return new UserDto(u.getId(), u.getEmail(), u.getDisplayName(), u.getLocale());
        }
    }

    /** offerPassword：刚用验证码注册，页面上问一次要不要设置密码。created：账号是这次登录新建的 */
    public record Session(String token, UserDto user, boolean offerPassword, boolean created) {}

    private final AppUserRepository users;
    private final LoginCodeRepository codes;
    private final SessionTokenRepository sessions;
    private final LoginCodeSender sender;
    private final DailyUsageService usage;
    private final Times times;
    private final AppProperties props;
    private final SecureRandom random = new SecureRandom();

    public AuthService(
            AppUserRepository users,
            LoginCodeRepository codes,
            SessionTokenRepository sessions,
            LoginCodeSender sender,
            DailyUsageService usage,
            Times times,
            AppProperties props) {
        this.users = users;
        this.codes = codes;
        this.sessions = sessions;
        this.sender = sender;
        this.usage = usage;
        this.times = times;
        this.props = props;
    }

    /** 发送验证码。开发环境返回验证码本身，生产返回 null。 */
    @Transactional
    public String start(String rawEmail) {
        return start(rawEmail, Lang.DEFAULT);
    }

    @Transactional
    public String start(String rawEmail, Lang lang) {
        String email = normalize(rawEmail);
        var now = times.nowUtc();
        if (codes.countByEmailAndCreatedAtAfter(email, now.minusHours(1)) >= CODES_PER_HOUR) {
            throw new ApiException(HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_CODES", "发送太频繁，请一小时后再试");
        }
        String code = "%06d".formatted(random.nextInt(1_000_000));
        codes.save(new LoginCode(email, codeHash(email, code), now));
        sender.send(email, code, lang);
        return props.exposeDevCode() ? code : null;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public Session verify(String rawEmail, String code, boolean acceptTerms, String locale, String clientId) {
        String email = normalize(rawEmail);
        var now = times.nowUtc();
        var login = codes.findFirstByEmailOrderByCreatedAtDescIdDesc(email)
                .filter(c -> c.usable(now))
                .orElseThrow(AuthService::invalidCode);
        if (!Hashes.sameHex(login.getCodeHash(), codeHash(email, code))) {
            login.failedAttempt();
            throw invalidCode();
        }
        var existing = users.findByEmail(email);
        if (existing.isEmpty() && !acceptTerms) {
            // 验证码先不作废，用户勾选同意后可以直接再提交
            throw ApiException.badRequest("TERMS_REQUIRED", "首次登录需要同意服务条款和隐私说明");
        }
        login.consume();
        AppUser user = existing.orElseGet(() -> users.save(new AppUser(email, defaultName(email), safeLocale(locale), now)));

        return issue(user, clientId, true, existing.isEmpty());
    }

    Session issue(AppUser user, String clientId) {
        return issue(user, clientId, false, false);
    }

    /** created：账号是刚刚新建的 */
    Session issue(AppUser user, String clientId, boolean byCode, boolean created) {
        if (!user.isActive()) throw ApiException.unauthorized();
        var now = times.nowUtc();
        byte[] raw = new byte[32];
        random.nextBytes(raw);
        String token = Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        sessions.save(new SessionToken(user.getId(), Hashes.sha256Hex(token), now, props.tokenDays(), byCode));
        if (clientId != null) {
            // 登录前在这台设备上抽的牌、翻的答案并入账号，牌面和次数登录前后一致
            usage.mergeGuest(Viewer.guestKey(clientId), Viewer.userKey(user.getId()), times.today());
        }
        return new Session(token, UserDto.of(user), byCode && created, created);
    }

    /**
     * 只核对邮箱验证码，不建账号、不发登录凭证。用于导出和注销前的重新验证，以及凭工单号查询注销进度（PRD F13）。
     * 输错计次，用过即作废，规则与登录相同。
     */
    @Transactional(noRollbackFor = ApiException.class)
    public void checkCode(String rawEmail, String code) {
        String email = normalize(rawEmail);
        var login = codes.findFirstByEmailOrderByCreatedAtDescIdDesc(email)
                .filter(c -> c.usable(times.nowUtc()))
                .orElseThrow(AuthService::invalidCode);
        if (code == null || !Hashes.sameHex(login.getCodeHash(), codeHash(email, code))) {
            login.failedAttempt();
            throw invalidCode();
        }
        login.consume();
    }

    /** 注销后撤销这个账号的全部登录状态 */
    @Transactional
    public void revokeAll(long userId) {
        sessions.deleteByUserId(userId);
    }

    /** 登录后的每个请求都要走一次，只有一条查询，不另开事务，省下开始和提交的几次来回 */
    public Optional<Long> userIdForToken(String token) {
        if (token == null) return Optional.empty();
        var now = times.nowUtc();
        return sessions.findByTokenHash(Hashes.sha256Hex(token)).filter(s -> s.valid(now)).map(SessionToken::getUserId);
    }

    @Transactional(readOnly = true)
    public UserDto me(long userId) {
        return users.findById(userId).map(UserDto::of).orElseThrow(ApiException::unauthorized);
    }

    @Transactional
    public void logout(String token) {
        if (token != null) sessions.deleteByHash(Hashes.sha256Hex(token));
    }

    static String normalize(String email) {
        String e = email == null ? "" : email.trim().toLowerCase(Locale.ROOT);
        if (e.length() > 254 || e.endsWith("@closed.invalid") || e.matches(".*[,;<>].*") || !EMAIL.matcher(e).matches()) {
            throw ApiException.badRequest("EMAIL_INVALID", "请填写正确的邮箱");
        }
        return e;
    }

    private static String codeHash(String email, String code) {
        return Hashes.sha256Hex(email + ":" + code);
    }

    private static String defaultName(String email) {
        String local = email.substring(0, email.indexOf('@'));
        return local.length() > 12 ? local.substring(0, 12) : local;
    }

    /** 新账号的常用语言。网页会按“自己选的、浏览器语言、英文”算好再传来；没传或不认得时用英文 */
    static String safeLocale(String locale) {
        return Lang.fromTag(locale).orElse(Lang.EN).tag();
    }

    private static ApiException invalidCode() {
        return ApiException.badRequest("CODE_INVALID", "验证码不对或已过期");
    }
}
