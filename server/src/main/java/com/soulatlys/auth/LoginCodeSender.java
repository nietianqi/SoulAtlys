package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import java.net.URI;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

/** 发登录验证码和用户约好的提醒。填了 SMTP 账号（如 Gmail）就用 SMTP，否则用 Resend。 */
@Component
public class LoginCodeSender {
    private static final Logger log = LoggerFactory.getLogger(LoginCodeSender.class);
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private final AppProperties props;
    private final JsonMapper json;
    private final String key, from;
    /** 没填 SMTP 账号时为空 */
    private final JavaMailSender smtp;

    @Autowired
    public LoginCodeSender(AppProperties props, JsonMapper json,
            @Value("${RESEND_API_KEY:}") String key, @Value("${AUTH_EMAIL_FROM:}") String from,
            @Value("${SMTP_HOST:smtp.gmail.com}") String host, @Value("${SMTP_PORT:465}") int port,
            @Value("${SMTP_USERNAME:}") String user, @Value("${SMTP_PASSWORD:}") String password) {
        this(props, json, key, from.isBlank() && !user.isBlank() ? "SoulAtlys <"+user.strip()+">" : from,
            user.isBlank() || password.isBlank() ? null : smtp(host.strip(), port, user.strip(), password));
    }

    LoginCodeSender(AppProperties props, JsonMapper json, String key, String from, JavaMailSender smtp) {
        this.props=props;
        this.json=json;
        this.key=key;
        this.from=from;
        this.smtp=smtp;
    }

    static JavaMailSenderImpl smtp(String host, int port, String user, String password) {
        var sender=new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);
        sender.setUsername(user);
        // Google 显示应用专用密码时每四位加一个空格，照着复制也能用
        sender.setPassword(host.equals("smtp.gmail.com") ? password.replaceAll("\\s","") : password);
        sender.setDefaultEncoding(StandardCharsets.UTF_8.name());
        var p=sender.getJavaMailProperties();
        p.put("mail.smtp.auth","true");
        // 465 端口一开始就加密，其他端口（587）必须先升级为加密连接，不会明文发送密码
        p.put(port==465 ? "mail.smtp.ssl.enable" : "mail.smtp.starttls.enable","true");
        if(port!=465) p.put("mail.smtp.starttls.required","true");
        p.put("mail.smtp.ssl.checkserveridentity","true");
        p.put("mail.smtp.connectiontimeout","4000");
        p.put("mail.smtp.timeout","10000");
        p.put("mail.smtp.writetimeout","10000");
        return sender;
    }

    boolean configured() { return smtp!=null || !key.isBlank() && !from.isBlank(); }

    public void send(String email, String code, Lang lang) {
        if (props.exposeDevCode()) return;
        if (!configured()) throw unavailable();
        String subject = switch (lang) {
            case ZH_HANS -> "心屿 · 邮箱验证码";
            case EN -> "SoulAtlys verification code";
            case JA -> "SoulAtlys 認証コード";
            case KO -> "SoulAtlys 인증 코드";
        };
        String note = switch (lang) {
            case ZH_HANS -> "10 分钟内有效。请勿转发或告知他人。如非本人操作，请忽略此邮件。";
            case EN -> "Valid for 10 minutes. Never share this code. Ignore this email if you did not request it.";
            case JA -> "有効期限は10分間です。第三者に教えないでください。心当たりがなければ破棄してください。";
            case KO -> "10분간 유효합니다. 누구에게도 알려주지 마세요. 직접 요청하지 않았다면 무시하세요.";
        };
        String text = subject+"\n\n"+code+"\n\n"+note;
        deliver(email,subject,text);
    }

    /** 能不能真的寄出邮件。演示环境不寄 */
    public boolean ready() { return !props.exposeDevCode() && configured(); }

    /** 发一封纯文字邮件，发不出去时抛出异常。收件人只能是账号自己的邮箱 */
    public void deliver(String email, String subject, String text) {
        if (smtp!=null) sendBySmtp(email,subject,text);
        else sendByResend(email,subject,text);
    }

    private void sendBySmtp(String email, String subject, String text) {
        try {
            var message=smtp.createMimeMessage();
            var helper=new MimeMessageHelper(message,StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(email);
            helper.setSubject(subject);
            helper.setText(text);
            smtp.send(message);
        } catch (MailAuthenticationException ex) {
            log.warn("邮件没有发出：邮箱服务器不接受 SMTP_USERNAME 或 SMTP_PASSWORD。Gmail 要填应用专用密码，不是登录密码");
            throw unavailable();
        } catch (Exception ex) {
            // 异常内容可能带收件人地址，只记类型
            log.warn("邮件没有发出：{}", org.springframework.core.NestedExceptionUtils.getMostSpecificCause(ex).getClass().getSimpleName());
            throw unavailable();
        }
    }

    private void sendByResend(String email, String subject, String text) {
        try {
            var payload = Map.of("from", from, "to", java.util.List.of(email), "subject", subject, "text", text);
            var request = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(10)).header("Authorization","Bearer "+key)
                .header("Content-Type","application/json").header("User-Agent","SoulAtlys/1.0")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload))).build();
            var result=client.send(request,HttpResponse.BodyHandlers.ofString());
            var body=json.readTree(result.body());
            if(result.statusCode()/100!=2 || body.path("id").asString("").isBlank()) {
                // 只记状态和错误名（如 401 validation_error），说明文字里可能带邮箱地址
                log.warn("邮件没有发出：Resend 返回 {} {}", result.statusCode(), body.path("name").asString(""));
                throw unavailable();
            }
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (ApiException ex) {
            throw ex;
        } catch (Exception ex) {
            log.warn("邮件没有发出：连不上 Resend 或返回内容无法读取（{}）", ex.getClass().getSimpleName());
            throw unavailable();
        }
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"EMAIL_UNAVAILABLE","暂时无法发送验证码");
    }
}
