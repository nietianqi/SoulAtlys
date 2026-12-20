package com.soulatlys.growth;

import com.soulatlys.common.ApiException;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
public class Gateway {
    // 首次调用外部服务时才创建。未配置支付与模型时，HttpClient 创建失败不应阻止整个应用启动。
    private volatile HttpClient http;
    private final JsonMapper mapper;
    public Gateway(JsonMapper mapper) {this.mapper=mapper;}

    private HttpClient client() {
        var c=http;
        if(c==null) synchronized(this) {
            if(http==null) http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();
            c=http;
        }
        return c;
    }

    static ApiException unavailable() {
        return new ApiException(HttpStatus.BAD_GATEWAY,"GATEWAY_ERROR","外部服务暂不可用");
    }

    private JsonNode send(HttpRequest.Builder request) {
        try {
            var res=client().send(request.timeout(Duration.ofSeconds(35)).build(),HttpResponse.BodyHandlers.ofString());
            if(res.statusCode()/100!=2) throw unavailable();
            return mapper.readTree(res.body());
        } catch(InterruptedException e) {
            Thread.currentThread().interrupt();
            throw unavailable();
        } catch(Exception e) {throw unavailable();}
    }

    private static String encode(String s){return URLEncoder.encode(s, StandardCharsets.UTF_8);}

    public JsonNode stripe(String key,String path,Map<String,String> fields,String idempotency) {
        var req=HttpRequest.newBuilder(URI.create("https://api.stripe.com/v1/"+path))
            .header("Authorization","Bearer "+key).header("Stripe-Version","2025-03-31.basil");
        if(fields!=null) {
            String form=fields.entrySet().stream().map(e->encode(e.getKey())+"="+encode(e.getValue())).collect(Collectors.joining("&"));
            req.header("Content-Type","application/x-www-form-urlencoded").POST(HttpRequest.BodyPublishers.ofString(form));
            if(idempotency!=null) req.header("Idempotency-Key",idempotency);
        }
        return send(req);
    }

    public JsonNode respond(String key,Map<String,Object> body) {
        return send(HttpRequest.newBuilder(URI.create("https://api.openai.com/v1/responses"))
            .header("Authorization","Bearer "+key).header("Content-Type","application/json")
            .POST(HttpRequest.BodyPublishers.ofString(mapper.writeValueAsString(body))));
    }
}
