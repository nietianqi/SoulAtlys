package com.soulatlys.auth;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.soulatlys.auth.IdentityProvider.Name;
import com.soulatlys.auth.IdentityProvider.Profile;
import com.soulatlys.common.*;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import java.security.*;
import java.security.interfaces.RSAPublicKey;
import java.nio.charset.StandardCharsets;
import java.time.*;
import java.util.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import tools.jackson.databind.json.JsonMapper;

@SpringBootTest
class SocialLoginTest {
    @Autowired SocialAccounts accounts;
    @Autowired AuthService auth;
    private final Times times=new Times(Clock.fixed(Instant.parse("2026-12-20T00:00:00Z"),ZoneOffset.UTC));
    private final JsonMapper json=JsonMapper.builder().build();
    private final AppProperties config=new AppProperties(false,true,30,4,false,false);
    private final Base64.Encoder enc=Base64.getUrlEncoder().withoutPadding();

    private IdentityProvider provider() {
        return new IdentityProvider(json,times,"https://app.example.test","google-id","secret","apple-id","secret");
    }

    @Test void emailFailureIsNotReportedAsSent() {
        var sender=new LoginCodeSender(config,json,"","",null);
        assertThatThrownBy(()->sender.send("test@example.test","123456",Lang.EN))
            .isInstanceOf(ApiException.class).hasMessageContaining("验证码");
    }

    @Test void signedTokensRequireCorrectProviderAudienceNonceAndTime() throws Exception {
        var gen=KeyPairGenerator.getInstance("RSA");
        gen.initialize(2048);
        var pair=gen.generateKeyPair();
        var pub=(RSAPublicKey)pair.getPublic();
        var keys=json.valueToTree(Map.of("keys",List.of(Map.of("kid","sample","kty","RSA","use","sig","alg","RS256",
            "n",enc.encodeToString(pub.getModulus().toByteArray()),"e",enc.encodeToString(pub.getPublicExponent().toByteArray())))));
        var p=provider();
        long now=times.nowUtc().toEpochSecond(ZoneOffset.UTC);
        for(Name name:Name.values()){
            var values=new HashMap<String,Object>();
            values.put("iss",name==Name.apple?"https://appleid.apple.com":"https://accounts.google.com");
            values.put("sub","account-id");
            values.put("nonce","random");
            values.put("email","user@example.test");
            values.put("email_verified",name==Name.apple?"true":true);
            values.put("iat",now);
            for(int scenario=0;scenario<3;scenario++){
                values.put("exp",scenario==1?now-1:now+300);
                values.put("aud",scenario==2?"another-service":name+"-id");
                String data=enc.encodeToString(json.writeValueAsBytes(Map.of("kid","sample","alg","RS256")))+"."
                    +enc.encodeToString(json.writeValueAsBytes(values));
                Signature sign=Signature.getInstance("SHA256withRSA");
                sign.initSign(pair.getPrivate());
                sign.update(data.getBytes(StandardCharsets.US_ASCII));
                String jwt=data+"."+enc.encodeToString(sign.sign());
                if(scenario==0){
                    assertThat(p.verify(name,jwt,"random",keys).email()).isEqualTo("user@example.test");
                    assertThatThrownBy(()->p.verify(name,jwt,"other",keys)).isInstanceOf(ApiException.class);
                    assertThatThrownBy(()->p.verify(name,jwt+"x","random",keys)).isInstanceOf(ApiException.class);
                } else assertThatThrownBy(()->p.verify(name,jwt,"random",keys)).isInstanceOf(ApiException.class);
            }
        }
    }

    @Test void sameEmailRequiresASeparateCodeAndSubjectSurvivesAddressChange(){
        String email=UUID.randomUUID()+"@example.test";
        var google=new Profile(Name.google,UUID.randomUUID().toString(),email);
        var apple=new Profile(Name.apple,UUID.randomUUID().toString(),email);
        var first=accounts.login(google,"ja",null).orElseThrow();
        assertThat(first.created()).isTrue();
        assertThat(first.offerPassword()).isFalse();
        assertThat(accounts.login(google,"ja",null).orElseThrow().created()).isFalse();
        assertThat(accounts.login(apple,"en",null)).isEmpty();
        String code=auth.start(email);
        assertThatThrownBy(()->accounts.confirm(apple,"bad",null)).isInstanceOf(ApiException.class);
        assertThat(accounts.login(apple,"en",null)).isEmpty();
        assertThat(accounts.confirm(apple,code,null).user().id()).isEqualTo(first.user().id());
        assertThat(accounts.login(new Profile(Name.apple,apple.subject(),""),"ko",null).orElseThrow().user().id())
            .isEqualTo(first.user().id());
        assertThatThrownBy(()->auth.verify(email,code,true,"ja",null)).isInstanceOf(ApiException.class);
        assertThatThrownBy(()->accounts.login(new Profile(Name.google,"unknown",""),"en",null)).isInstanceOf(ApiException.class);
    }

    @Test void bothCallbacksRequireSameBrowserAndAreSingleUse(){
        var idp=spy(provider());
        var sender=new LoginCodeSender(config,json,"test","demo@example.test",null);
        var social=new SocialController(config,idp,accounts,sender,times);
        var browser=new Viewer(null,"browser-test-01");
        for(Name name:Name.values()){
            var profile=new Profile(name,UUID.randomUUID().toString(),UUID.randomUUID()+"@example.test");
            doReturn(profile).when(idp).exchange(eq(name),eq("code"),anyString(),anyString());
            assertThatThrownBy(()->social.start(name,Lang.EN,browser,new SocialController.Start(false,"ko"))).isInstanceOf(ApiException.class);
            var flow=social.start(name,Lang.EN,browser,new SocialController.Start(true,"ko"));
            assertThat(flow.url()).contains("nonce=",name==Name.apple?"response_mode=form_post":"code_challenge_method=S256");
            assertThat(social.callback(name,flow.state(),"code").getHeaders().getLocation().toString()).endsWith("/en/login?social=finish");
            assertThat(social.callback(name,flow.state(),"code").getHeaders().getLocation().toString()).endsWith("failed");
            var finish=new SocialController.Finish(flow.state(),flow.proof(),null);
            assertThatThrownBy(()->social.finish(new Viewer(null,"other-device"),finish)).isInstanceOf(ApiException.class);
            assertThatThrownBy(()->social.finish(browser,new SocialController.Finish(flow.state(),"wrong",null))).isInstanceOf(ApiException.class);
            var user=social.finish(browser,finish).session().user();
            assertThat(user.email()).isEqualTo(profile.email());
            // 页面是英文，常用语言是韩文：账号里存常用语言
            assertThat(user.locale()).isEqualTo("ko");
            assertThatThrownBy(()->social.finish(browser,finish)).isInstanceOf(ApiException.class);
        }
    }
}
