package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import java.net.URI;
import java.net.http.*;
import java.time.Duration;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.json.JsonMapper;

@Component
public class LoginCodeSender {
    private final HttpClient client = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private final AppProperties props;
    private final JsonMapper json;
    private final String key, from;

    public LoginCodeSender(AppProperties props, JsonMapper json,
            @Value("${RESEND_API_KEY:}") String key, @Value("${AUTH_EMAIL_FROM:}") String from) {
        this.props=props;
        this.json=json;
        this.key=key;
        this.from=from;
    }

    boolean configured() { return !key.isBlank() && !from.isBlank(); }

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
        try {
            var payload = Map.of("from", from, "to", java.util.List.of(email), "subject", subject,
                    "text", subject+"\n\n"+code+"\n\n"+note);
            var request = HttpRequest.newBuilder(URI.create("https://api.resend.com/emails"))
                .timeout(Duration.ofSeconds(10)).header("Authorization","Bearer "+key)
                .header("Content-Type","application/json").header("User-Agent","SoulAtlys/1.0")
                .POST(HttpRequest.BodyPublishers.ofString(json.writeValueAsString(payload))).build();
            var result=client.send(request,HttpResponse.BodyHandlers.ofString());
            if(result.statusCode()/100!=2 || json.readTree(result.body()).path("id").asString("").isBlank()) throw unavailable();
        } catch (InterruptedException ex) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch (Exception ex) { throw unavailable(); }
    }

    private ApiException unavailable() {
        return new ApiException(HttpStatus.SERVICE_UNAVAILABLE,"EMAIL_UNAVAILABLE","暂时无法发送验证码");
    }
}
