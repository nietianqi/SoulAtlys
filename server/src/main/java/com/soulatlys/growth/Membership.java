package com.soulatlys.growth;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.*;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.*;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

@RestController
@RequestMapping("/api/growth")
public class Membership {
    private final JdbcClient db;
    private final Times times;
    private final Gateway gateway;
    private final JsonMapper json;
    private final AppProperties app;
    private final TransactionTemplate tx;
    @Value("${STRIPE_SECRET_KEY:}") String key;
    @Value("${STRIPE_WEBHOOK_SECRET:}") String secret;
    @Value("${STRIPE_MONTHLY_PRICE:}") String price;
    @Value("${PUBLIC_WEB_ORIGIN:}") String origin;
    @Value("${OPENAI_API_KEY:}") String aiKey;

    public Membership(JdbcClient db,Times times,Gateway gateway,JsonMapper json,AppProperties app,TransactionTemplate tx) {
        this.db=db; this.times=times; this.gateway=gateway; this.json=json; this.app=app; this.tx=tx;
    }
    record Customer(String customerId,String subscriptionId,String state,boolean cancelEnd,String checkoutId){}
    record Access(LocalDateTime startsAt,LocalDateTime endsAt){}
    /** 从 Stripe 读到的最新状态。touch=false 表示没有订阅，不改动现有权益。 */
    private record Remote(String sub,String state,boolean cancel,String checkout,boolean touch,LocalDateTime start,LocalDateTime end){}
    public record Status(boolean enabled,boolean active,boolean manage,boolean cancelEnd,boolean pending,String until,boolean ai,int remaining){}
    public record Redirect(String url){}

    private boolean configured(){
        return !key.isBlank() && !secret.isBlank() && price.matches("price_[a-zA-Z0-9]+")
            && origin.matches("https://[a-zA-Z0-9.-]+(:[0-9]+)?");
    }
    void lock(long u) {
        if(db.sql("select id from app_user where id=:u and status='ACTIVE' for update").param("u",u).query(Long.class).optional().isEmpty())
            throw ApiException.unauthorized();
    }
    private Customer customer(long u) {
        return db.sql("select customer_id, subscription_id, state, cancel_end, checkout_id from growth_customer where user_id=:u")
            .param("u",u).query(Customer.class).optional().orElse(null);
    }
    Access access(long u) {
        if(app.stage()<4) return null;
        return db.sql("select starts_at,ends_at from spread_access where user_id=:u and starts_at<=:now and ends_at>:now")
            .param("u",u).param("now",times.nowUtc()).query(Access.class).optional().orElse(null);
    }
    int remaining(long u, Access a) {
        return Math.max(0,60-db.sql("select count(*) from reading_meter where user_id=:u and period_start=:s and (tokens is not null or created_at>:cut)")
            .param("u",u).param("s",a.startsAt()).param("cut",times.nowUtc().minusMinutes(3)).query(Integer.class).single());
    }
    @GetMapping
    public Status status(Viewer viewer) {
        long u=viewer.requireUser();
        var c=customer(u);
        var a=access(u);
        return new Status(configured() && !aiKey.isBlank() && app.stage()>=4,a!=null,c!=null && c.subscriptionId()!=null,
            c!=null && c.cancelEnd(),c!=null && c.checkoutId()!=null,a==null?null:Times.iso(a.endsAt()),
            !aiKey.isBlank(),a==null?0:remaining(u,a));
    }
    private JsonNode fetch(String path){return gateway.stripe(key,path,null,null);}
    private static LocalDateTime utc(long seconds){return LocalDateTime.ofEpochSecond(seconds,0,ZoneOffset.UTC);}

    // 只读取 Stripe，不访问数据库，也不持有任何锁。
    private Remote remote(Customer c) {
        String sub=c.subscriptionId(), checkout=c.checkoutId();
        if(checkout!=null) {
            var session=fetch("checkout/sessions/"+checkout);
            if(!c.customerId().equals(session.path("customer").asString(""))) throw Gateway.unavailable();
            if("complete".equals(session.path("status").asString(""))) {
                sub=session.path("subscription").asString("");
                if(!sub.startsWith("sub_")) throw Gateway.unavailable();
                checkout=null;
            } else if("expired".equals(session.path("status").asString(""))) checkout=null;
        }
        if(sub==null) return new Remote(null,"none",false,checkout,false,null,null);
        var data=fetch("subscriptions/"+sub);
        if(!c.customerId().equals(data.path("customer").asString(""))) throw Gateway.unavailable();
        var items=data.path("items").path("data");
        var item=items.path(0);
        String state=data.path("status").asString("");
        boolean cancel=data.path("cancel_at_period_end").asBoolean(false);
        // 订阅处于 active 即保留权益。续费时新账单会先以草稿或待付状态出现，扣款失败后订阅才转为 past_due。
        boolean paid="active".equals(state) && items.size()==1 && price.equals(item.path("price").path("id").asString(""));
        LocalDateTime start=null,end=null;
        if(paid) {
            long s=item.path("current_period_start").asLong(0),e=item.path("current_period_end").asLong(0);
            if(s<=0 || e<=s) throw Gateway.unavailable();
            start=utc(s); end=utc(e);
        }
        if(Set.of("canceled","incomplete_expired").contains(state)) sub=null;
        return new Remote(sub,state,cancel,checkout,true,start,end);
    }

    // 短事务写入。读取 Stripe 期间本地记录若被其他请求改动，放弃本次结果，由调用方重新读取。
    private boolean apply(long u,Customer seen,Remote r) {
        return Boolean.TRUE.equals(tx.execute(status->{
            lock(u);
            if(!Objects.equals(customer(u),seen)) return false;
            if(r.touch()) {
                db.sql("delete from spread_access where user_id=:u").param("u",u).update();
                if(r.start()!=null) db.sql("insert into spread_access(user_id,starts_at,ends_at) values(:u,:s,:e)")
                    .param("u",u).param("s",r.start()).param("e",r.end()).update();
            }
            db.sql("update growth_customer set subscription_id=:s,state=:state,cancel_end=:cancel,checkout_id=:checkout where user_id=:u")
                .param("s",r.sub()).param("state",r.state()).param("cancel",r.cancel()).param("checkout",r.checkout()).param("u",u).update();
            return true;
        }));
    }

    // 事件只触发核对。每次读取 Stripe 最新状态，避免旧事件覆盖新周期。
    private void sync(long u) {
        for(int i=0;i<3;i++) {
            var c=customer(u);
            if(c==null || apply(u,c,remote(c))) return;
        }
        throw ApiException.conflict("GROWTH_BUSY","会员状态正在更新，请稍后再试");
    }

    /** 注销前结束尚未付款的结账页并同步状态。已经付款的结账会同步为订阅，由注销检查拦下。 */
    public void releaseCheckout(long u) {
        var c=customer(u);
        if(c==null || c.checkoutId()==null || !configured()) return;
        try {
            gateway.stripe(key,"checkout/sessions/"+c.checkoutId()+"/expire",Map.of(),"growth-expire-"+c.checkoutId());
        } catch(ApiException ignored) {
            // 已完成或已过期的结账页不能再结束，以下面同步到的状态为准。
        }
        sync(u);
    }

    @PostMapping("/{action:checkout|portal|refresh}")
    public Redirect action(Viewer viewer, Lang lang,@PathVariable String action) {
        long u=viewer.requireUser();
        if(!configured()) throw ApiException.notFound("CLOSED","尚未配置支付");
        tx.executeWithoutResult(status->lock(u));
        sync(u);
        var c=customer(u);
        String home=origin+"/"+lang.tag()+"/growth";
        if(action.equals("refresh")) return new Redirect(home);
        if(action.equals("portal") && c!=null)
            return new Redirect(gateway.stripe(key,"billing_portal/sessions",Map.of("customer",c.customerId(),"return_url",home),null).path("url").asString(""));
        if(!action.equals("checkout") || app.stage()<4 || aiKey.isBlank()) throw ApiException.notFound("CLOSED","订阅未开放");
        if(c!=null && c.subscriptionId()!=null || access(u)!=null) return new Redirect(home);
        if(c!=null && c.checkoutId()!=null) return new Redirect(fetch("checkout/sessions/"+c.checkoutId()).path("url").asString(""));
        var plan=fetch("prices/"+price);
        if(!"jpy".equals(plan.path("currency").asString("")) || plan.path("unit_amount").asInt()!=980
            || !"month".equals(plan.path("recurring").path("interval").asString(""))
            || plan.path("recurring").path("interval_count").asInt()!=1) throw Gateway.unavailable();
        if(c==null) {
            // 幂等键保证并发请求拿到同一个 Stripe 客户；本地只写入一次。
            var id=gateway.stripe(key,"customers",Map.of("metadata[account]",Long.toString(u)),"growth-customer-"+u).path("id").asString("");
            if(!id.startsWith("cus_")) throw Gateway.unavailable();
            tx.executeWithoutResult(status->{
                lock(u);
                if(customer(u)==null)
                    db.sql("insert into growth_customer(user_id,customer_id,state) values(:u,:c,'none')").param("u",u).param("c",id).update();
            });
            c=customer(u);
        }
        var result=gateway.stripe(key,"checkout/sessions",Map.of("mode","subscription","customer",c.customerId(),
            "line_items[0][price]",price,"line_items[0][quantity]","1","success_url",home,"cancel_url",home),
            "growth-"+u+"-"+lang.tag()+"-"+times.nowUtc().toEpochSecond(ZoneOffset.UTC)/1800);
        String id=result.path("id").asString("");
        if(!id.startsWith("cs_")) throw Gateway.unavailable();
        int saved=Objects.requireNonNull(tx.execute(status->{
            lock(u);
            return db.sql("update growth_customer set checkout_id=:id where user_id=:u and subscription_id is null and (checkout_id is null or checkout_id=:id)")
                .param("id",id).param("u",u).update();
        }));
        if(saved==1) return new Redirect(result.path("url").asString(""));
        // 另一请求已登记了别的结账页或订阅：只跳转到被记录的那一个，避免付款后无法核对。
        var current=customer(u);
        if(current!=null && current.subscriptionId()==null && current.checkoutId()!=null)
            return new Redirect(fetch("checkout/sessions/"+current.checkoutId()).path("url").asString(""));
        return new Redirect(home);
    }

    private boolean verified(String signature,String body) {
        try {
            var parts=Arrays.asList(signature.split(","));
            String ts=parts.stream().filter(x->x.startsWith("t=")).findFirst().orElseThrow().substring(2);
            if(Math.abs((double)times.nowUtc().toEpochSecond(ZoneOffset.UTC)-Long.parseLong(ts))>300) return false;
            var mac=Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8),"HmacSHA256"));
            byte[] expected=mac.doFinal((ts+"."+body).getBytes(StandardCharsets.UTF_8));
            return parts.stream().filter(x->x.startsWith("v1=")).anyMatch(x->MessageDigest.isEqual(expected,HexFormat.of().parseHex(x.substring(3))));
        } catch(Exception e){return false;}
    }
    @PostMapping("/stripe/event")
    public void event(@RequestHeader("Stripe-Signature") String signature,@RequestBody String body) {
        if(!configured() || !verified(signature,body)) throw ApiException.badRequest("SIGNATURE","签名无效");
        String id=json.readTree(body).path("data").path("object").path("customer").asString("");
        db.sql("select user_id from growth_customer where customer_id=:c").param("c",id).query(Long.class).optional().ifPresent(this::sync);
    }
}
