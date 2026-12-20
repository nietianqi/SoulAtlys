package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import java.math.BigInteger;
import java.net.URI;
import java.net.URLEncoder;
import java.net.http.*;
import java.nio.charset.StandardCharsets;
import java.security.KeyFactory;
import java.security.Signature;
import java.security.spec.RSAPublicKeySpec;
import java.time.Duration;
import java.time.ZoneOffset;
import java.util.*;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@Component
public class IdentityProvider {
    enum Name { google, apple }
    record Profile(Name provider, String subject, String email) {}
    record Client(String id, String secret, String issuer, String authorize, String token, String keys) {}
    private final HttpClient http=HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(4)).build();
    private final JsonMapper json;
    private final Times times;
    private final Map<Name,Client> clients;
    final String origin;

    public IdentityProvider(JsonMapper json, Times times, @Value("${AUTH_WEB_ORIGIN:}") String origin,
            @Value("${GOOGLE_CLIENT_ID:}") String google, @Value("${GOOGLE_CLIENT_SECRET:}") String googleSecret,
            @Value("${APPLE_SERVICE_ID:}") String apple, @Value("${APPLE_CLIENT_SECRET:}") String appleSecret) {
        this.json=json;
        this.times=times;
        this.origin=origin;
        clients=Map.of(
            Name.google,new Client(google,googleSecret,"https://accounts.google.com",
                "https://accounts.google.com/o/oauth2/v2/auth","https://oauth2.googleapis.com/token",
                "https://www.googleapis.com/oauth2/v3/certs"),
            Name.apple,new Client(apple,appleSecret,"https://appleid.apple.com",
                "https://appleid.apple.com/auth/authorize","https://appleid.apple.com/auth/token",
                "https://appleid.apple.com/auth/keys"));
    }

    boolean enabled(Name name) {
        var client=clients.get(name);
        return !client.id().isBlank() && !client.secret().isBlank()
            && origin.matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?");
    }

    private String callback(Name name){return origin+"/api/auth/social/"+name+"/callback";}

    private static String form(Map<String,String> fields) {
        return fields.entrySet().stream().map(e->e.getKey()+"="+URLEncoder.encode(e.getValue(),StandardCharsets.UTF_8))
            .collect(Collectors.joining("&"));
    }

    String url(Name name,String state,String nonce,String verifier) {
        var client=clients.get(name);
        var params=new HashMap<>(Map.of("client_id",client.id(),"redirect_uri",callback(name),
            "response_type","code","state",state,"nonce",nonce,"scope",name==Name.google?"openid email":"email"));
        if(name==Name.apple) params.put("response_mode","form_post");
        else {
            params.put("code_challenge_method","S256");
            params.put("code_challenge",Base64.getUrlEncoder().withoutPadding().encodeToString(Hashes.sha256(verifier)));
        }
        return client.authorize()+"?"+form(params);
    }

    private JsonNode request(HttpRequest.Builder builder) {
        try {
            var res=http.send(builder.timeout(Duration.ofSeconds(10)).build(),HttpResponse.BodyHandlers.ofString());
            if(res.statusCode()!=200) throw failed();
            return json.readTree(res.body());
        } catch(InterruptedException e) {
            Thread.currentThread().interrupt();
            throw failed();
        } catch(Exception e) { throw failed(); }
    }

    Profile exchange(Name name,String code,String nonce,String verifier) {
        var client=clients.get(name);
        var params=new HashMap<>(Map.of("client_id",client.id(),"client_secret",client.secret(),
            "redirect_uri",callback(name),"code",code,"grant_type","authorization_code"));
        if(name==Name.google) params.put("code_verifier",verifier);
        var tokens=request(HttpRequest.newBuilder(URI.create(client.token()))
            .header("Content-Type","application/x-www-form-urlencoded")
            .POST(HttpRequest.BodyPublishers.ofString(form(params))));
        var keys=request(HttpRequest.newBuilder(URI.create(client.keys())).GET());
        return verify(name,tokens.path("id_token").asString(""),nonce,keys);
    }

    Profile verify(Name name,String jwt,String nonce,JsonNode keys) {
        try {
            var client=clients.get(name);
            var parts=jwt.split("[.]",-1);
            if(parts.length!=3 || jwt.length()>16384) throw failed();
            var decoder=Base64.getUrlDecoder();
            var header=json.readTree(decoder.decode(parts[0]));
            String kid=header.path("kid").asString("");
            if(kid.isBlank() || !"RS256".equals(header.path("alg").asString(""))) throw failed();
            boolean valid=false;
            for(var key:keys.path("keys")) {
                if(!kid.equals(key.path("kid").asString("")) || !"RSA".equals(key.path("kty").asString(""))
                    || !"sig".equals(key.path("use").asString("sig")) || !"RS256".equals(key.path("alg").asString("RS256"))) continue;
                var spec=new RSAPublicKeySpec(new BigInteger(1,decoder.decode(key.path("n").asString())),
                    new BigInteger(1,decoder.decode(key.path("e").asString())));
                var sig=Signature.getInstance("SHA256withRSA");
                sig.initVerify(KeyFactory.getInstance("RSA").generatePublic(spec));
                sig.update((parts[0]+"."+parts[1]).getBytes(StandardCharsets.US_ASCII));
                valid=sig.verify(decoder.decode(parts[2]));
                break;
            }
            if(!valid) throw failed();
            var claims=json.readTree(decoder.decode(parts[1]));
            long now=times.nowUtc().toEpochSecond(ZoneOffset.UTC);
            String sub=claims.path("sub").asString("");
            if(!client.issuer().equals(claims.path("iss").asString("")) ||
               !client.id().equals(claims.path("aud").asString("")) ||
               !client.id().equals(claims.path("azp").asString(client.id())) ||
               !nonce.equals(claims.path("nonce").asString("")) ||
               claims.path("exp").asLong(0)<=now || claims.path("iat").asLong(0)<now-600 ||
               claims.path("iat").asLong(0)>now+60 || claims.path("nbf").asLong(0)>now+60 ||
               sub.isBlank() || sub.length()>255) throw failed();
            var flag=claims.path("email_verified");
            String email=flag.asBoolean(false) || "true".equals(flag.asString("")) ? claims.path("email").asString("") : "";
            return new Profile(name,sub,email);
        } catch(Exception e) { throw failed(); }
    }

    static ApiException failed() { return ApiException.badRequest("SOCIAL_FAILED","第三方登录失败，请重新开始"); }
}
