package com.soulatlys.auth;

import com.soulatlys.auth.IdentityProvider.Name;
import com.soulatlys.auth.IdentityProvider.Profile;
import com.soulatlys.common.*;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import java.net.URI;
import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import org.springframework.http.*;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth/social")
public class SocialController {
    private final AppProperties config;
    private final IdentityProvider providers;
    private final SocialAccounts accounts;
    private final LoginCodeSender sender;
    private final Times times;
    private final SecureRandom random=new SecureRandom();
    private final Map<String,Flow> flows=new ConcurrentHashMap<>();

    public SocialController(AppProperties config,IdentityProvider providers,SocialAccounts accounts,
            LoginCodeSender sender,Times times) {
        this.config=config; this.providers=providers; this.accounts=accounts; this.sender=sender; this.times=times;
    }

    public record Options(boolean google,boolean apple,boolean demo,boolean mail,String origin){}
    /** locale 是用户的常用语言，注册时存进账号；登录后回到哪种语言的页面看 Accept-Language */
    public record Start(boolean acceptTerms,String locale){}
    public record Challenge(String url,String state,String proof){}
    public record Finish(String state,String proof,String code){}
    public record Result(AuthService.Session session,String linkEmail){}
    private record Flow(Name name,Lang lang,String locale,String client,String proof,String nonce,String verifier,
                        LocalDateTime expires,String code,Profile pending){}

    private String token() {
        byte[] bytes=new byte[32];
        random.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    private boolean enabled(Name provider) {
        return !config.exposeDevCode() && sender.configured() && providers.enabled(provider);
    }

    @org.springframework.scheduling.annotation.Scheduled(fixedDelay=60000)
    public void purgeExpired(){
        var now=times.nowUtc();
        flows.entrySet().removeIf(entry->!now.isBefore(entry.getValue().expires()));
    }

    @GetMapping
    public Options options() {
        return new Options(enabled(Name.google),enabled(Name.apple),config.exposeDevCode(),sender.configured(),providers.origin);
    }

    @PostMapping("/{name}/start")
    public Challenge start(@PathVariable Name name,Lang lang,Viewer viewer,@RequestBody Start input) {
        if(!enabled(name) || viewer.clientId()==null) throw IdentityProvider.failed();
        if(!input.acceptTerms()) throw ApiException.badRequest("TERMS_REQUIRED","请先同意条款");
        var now=times.nowUtc();
        if(flows.size()>=4096) throw new ApiException(HttpStatus.TOO_MANY_REQUESTS,"BUSY","请稍后重试");
        String state=token(),proof=token(),nonce=token(),verifier=token();
        flows.put(state,new Flow(name,lang,input.locale(),viewer.clientId(),Hashes.sha256Hex(proof),nonce,verifier,
            now.plusMinutes(5),null,null));
        return new Challenge(providers.url(name,state,nonce,verifier),state,proof);
    }

    @RequestMapping(value="/{name}/callback",method={RequestMethod.GET,RequestMethod.POST})
    public ResponseEntity<Void> callback(@PathVariable Name name,@RequestParam(defaultValue="") String state,
            @RequestParam(defaultValue="") String code) {
        if(!enabled(name)) throw IdentityProvider.failed();
        Flow f=flows.get(state);
        boolean ok=f!=null && f.name()==name && f.code()==null && f.pending()==null &&
            times.nowUtc().isBefore(f.expires()) && !code.isBlank() && code.length()<4096 &&
            flows.replace(state,f,new Flow(name,f.lang(),f.locale(),f.client(),f.proof(),f.nonce(),f.verifier(),f.expires(),code,null));
        String locale=f==null?"zh-Hans":f.lang().tag();
        return ResponseEntity.status(HttpStatus.SEE_OTHER).cacheControl(CacheControl.noStore())
            .header("Referrer-Policy","no-referrer")
            .location(URI.create(providers.origin+"/"+locale+"/login?social="+(ok?"finish":"failed"))).build();
    }

    @PostMapping("/finish")
    public Result finish(Viewer viewer,@RequestBody Finish input) {
        if(input.state()==null || input.proof()==null) throw IdentityProvider.failed();
        Flow f=flows.get(input.state());
        if(f==null || !times.nowUtc().isBefore(f.expires()) || !f.client().equals(viewer.clientId()) ||
           !Hashes.sameHex(f.proof(),Hashes.sha256Hex(input.proof()))) throw IdentityProvider.failed();
        if(f.pending()!=null) {
            if(input.code()==null || !input.code().matches("[0-9]{6}")) throw IdentityProvider.failed();
            var session=accounts.confirm(f.pending(),input.code(),f.client());
            flows.remove(input.state(),f);
            return new Result(session,null);
        }
        if(f.code()==null || !flows.remove(input.state(),f)) throw IdentityProvider.failed();
        var profile=providers.exchange(f.name(),f.code(),f.nonce(),f.verifier());
        var session=accounts.login(profile,f.locale(),f.client());
        if(session.isPresent()) return new Result(session.get(),null);
        flows.put(input.state(),new Flow(f.name(),f.lang(),f.locale(),f.client(),f.proof(),"","",times.nowUtc().plusMinutes(10),null,profile));
        return new Result(null,AuthService.normalize(profile.email()));
    }
}
