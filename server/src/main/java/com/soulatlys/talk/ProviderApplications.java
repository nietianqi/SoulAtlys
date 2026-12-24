package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.*;
import com.soulatlys.content.Lang;
import com.soulatlys.notify.NotificationService;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.transaction.annotation.Transactional;

@RestController
@RequestMapping("/api")
public class ProviderApplications {
    record Application(long id, long userId, String kind, String name, String languages, String modes,
                       String directions, String introLang, String intro, String limits, String qualification,
                       String issuer, String status, String reason, int revision, LocalDateTime submittedAt) {}
    record Form(String kind, String name, List<String> languages, List<String> modes, List<String> directions,
                String introLang, String intro, String limits, String qualification, String issuer, int revision) {}
    /** certifiedReply：通过咨询师时，要不要同时开放社区答疑。答疑和接预约是两回事，之后可以单独改 */
    record Review(int revision, boolean approve, String reason, LocalDate verifiedOn, LocalDate expiresOn,
                  LocalDate trainingOn, LocalDate supervisionDue, boolean certifiedReply) {}
    /** due：倾听师是下次督导期限，咨询师是资质到期日 */
    record Term(long id, String kind, String name, LocalDate due) {}
    record Renewal(LocalDate previous, LocalDate due) {}
    /** 三件事分开看：qualified 资质有效，community 可以在社区用认证身份答疑，bookable 现在能接预约 */
    record Certified(long id, String name, boolean qualified, boolean community, boolean bookable) {}
    record Switch(boolean on) {}

    private final TalkStore store;
    private final ProviderService providers;
    private final Features features;
    private final Times times;
    private final NotificationService notifications;

    ProviderApplications(TalkStore store, ProviderService providers, Features features, Times times, NotificationService notifications) {
        this.notifications = notifications;
        this.store = store;
        this.providers = providers;
        this.features = features;
        this.times = times;
    }

    long staff(Viewer viewer, String role) {
        features.requireServices();
        long id = viewer.requireUser();
        var roles = store.db.sql("select roles from app_user where id=:id and status='ACTIVE'")
                .param("id", id).query(String.class).optional().orElse("");
        if (!TalkStore.split(roles).contains(role)) throw new ApiException(HttpStatus.FORBIDDEN, "FORBIDDEN", "没有权限");
        return id;
    }

    static void require(boolean ok) {
        if (!ok) throw ApiException.badRequest("APPLICATION_INVALID", "请核对申请内容、日期和资质");
    }

    static String text(String value, int max) {
        require(value != null && !value.isBlank() && value.length() <= max);
        return value.strip();
    }

    private static String options(List<String> list, List<String> valid) {
        require(list != null && !list.isEmpty() && list.size() <= valid.size()
                && list.stream().allMatch(x -> x != null && valid.contains(x))
                && new HashSet<>(list).size() == list.size());
        return String.join(",", list);
    }

    @GetMapping("/work/application")
    public Optional<Application> mine(Viewer viewer) {
        features.requireServices();
        return store.db.sql("select * from provider_application where user_id=:u")
                .param("u", viewer.requireUser()).query(Application.class).optional();
    }

    @PostMapping("/work/application")
    @Transactional
    public Application submit(Viewer viewer, @RequestBody Form form) {
        features.requireServices();
        long user = viewer.requireUser();
        lockUser(user);
        var old = mine(viewer);
        if (store.providerOfUser(user).isPresent() || old.map(a -> !"RETURNED".equals(a.status())).orElse(false)
                || form.revision() != old.map(Application::revision).orElse(0)) throw stale();
        var kind = ProviderService.kind(form.kind());
        var langs = options(form.languages(), Arrays.stream(Lang.values()).map(Lang::tag).toList());
        require(form.languages().contains(form.introLang()));
        var modes = options(form.modes(), kind == ServiceRules.Kind.LISTENER ? List.of("TEXT", "VOICE") : List.of("VIDEO"));
        var dirs = options(form.directions(), ServiceRules.DIRECTIONS);
        boolean counselor = kind == ServiceRules.Kind.COUNSELOR;
        String intro = text(form.intro(), 2000), limits = text(form.limits(), 1000);
        require(Json.write(Map.of(form.introLang(), intro)).length() <= 4000);
        var sql = old.isEmpty() ? """
                insert into provider_application(user_id,kind,name,languages,modes,directions,intro_lang,intro,limits,qualification,
                issuer,status,revision,submitted_at) values(:u,:k,:n,:l,:m,:d,:lang,:i,:lim,:q,:iss,'PENDING',:rev,:t)
                """ : """
                update provider_application set kind=:k,name=:n,languages=:l,modes=:m,directions=:d,intro_lang=:lang,
                intro=:i,limits=:lim,qualification=:q,issuer=:iss,status='PENDING',reason=null,reviewed_by=null,
                reviewed_at=null,revision=:rev,submitted_at=:t where user_id=:u and status='RETURNED'
                """;
        if (store.db.sql(sql).param("u", user).param("k", kind.name()).param("n", text(form.name(), 60))
                .param("l", langs).param("m", modes).param("d", dirs).param("lang", form.introLang())
                .param("i", intro).param("lim", limits).param("q", counselor ? text(form.qualification(), 100) : null)
                .param("iss", counselor ? text(form.issuer(), 120) : null).param("rev", form.revision()+1)
                .param("t", times.nowUtc()).update() != 1) throw stale();
        return mine(viewer).orElseThrow();
    }

    /** 审核前或被退回后都可以撤回，资料随之删除 */
    @DeleteMapping("/work/application")
    @Transactional
    public void withdraw(Viewer viewer) {
        features.requireServices();
        long user = viewer.requireUser();
        lockUser(user);
        if (store.db.sql("delete from provider_application where user_id=:u and status in ('PENDING','RETURNED')")
                .param("u", user).update() != 1) throw stale();
    }

    private void lockUser(long id) {
        store.db.sql("select id from app_user where id=:id and status='ACTIVE' for update")
                .param("id",id).query(Long.class).optional().orElseThrow(ProviderApplications::stale);
    }

    static ApiException stale() {
        return ApiException.conflict("STATE_CHANGED", "状态已变化，请刷新核对");
    }

    @GetMapping("/ops/applications")
    public List<Application> queue(Viewer viewer) {
        staff(viewer, "SUPPORT");
        return store.db.sql("""
                select a.* from provider_application a join app_user u on u.id=a.user_id
                where a.status='PENDING' and u.status='ACTIVE' order by a.id
                """).query(Application.class).list();
    }

    @PostMapping("/ops/applications/{id}")
    @Transactional
    public void review(Viewer viewer, @PathVariable long id, @RequestBody Review r) {
        long actor = staff(viewer, "SUPPORT");
        long user = store.db.sql("select user_id from provider_application where id=:id").param("id",id)
                .query(Long.class).optional().orElseThrow(ProviderApplications::stale);
        require(actor != user);
        lockUser(user);
        var a = store.db.sql("select * from provider_application where id=:id for update").param("id",id)
                .query(Application.class).optional().orElseThrow(ProviderApplications::stale);
        if (!"PENDING".equals(a.status()) || a.revision()!=r.revision()) throw stale();
        if (r.approve()) {
            var kind = ProviderService.kind(a.kind());
            boolean listener = kind == ServiceRules.Kind.LISTENER;
            var today = times.today();
            if (listener) require(r.trainingOn()!=null && !r.trainingOn().isAfter(today) && r.supervisionDue()!=null
                    && !r.supervisionDue().isBefore(today) && !r.supervisionDue().isAfter(today.plusMonths(1)));
            else require(r.verifiedOn()!=null && !r.verifiedOn().isAfter(today)
                    && (r.expiresOn()==null || !r.expiresOn().isBefore(today)));
            providers.create(new ProviderService.NewProvider(user,kind,a.name(),TalkStore.split(a.languages()),
                    TalkStore.split(a.modes()).stream().map(ServiceRules.Mode::valueOf).toList(),TalkStore.split(a.directions()),
                    Map.of(a.introLang(),a.intro()),Map.of(a.introLang(),a.limits()),a.qualification(),a.issuer(),
                    listener?null:r.verifiedOn(),listener?null:r.expiresOn(),listener?r.trainingOn():null,
                    listener?r.supervisionDue():null,!listener && r.certifiedReply()));
        } else require(r.reason()!=null && List.of("PROFILE","CREDENTIALS","TRAINING").contains(r.reason()));
        store.db.sql("""
                update provider_application set status=:s,reason=:r,reviewed_by=:u,reviewed_at=:t where id=:id
                """).param("s",r.approve()?"APPROVED":"RETURNED").param("r",r.approve()?null:r.reason())
                .param("u",actor).param("t",times.nowUtc()).param("id",id).update();
        notifications.send(user, r.approve() ? "PROVIDER_APPROVED" : "PROVIDER_RETURNED", Map.of(), "/work", true);
    }

    @GetMapping("/ops/certified")
    public List<Certified> certified(Viewer viewer) {
        staff(viewer,"SUPPORT");
        var today = times.today();
        return store.providers().stream().filter(p -> p.kindEnum()==ServiceRules.Kind.COUNSELOR)
                .map(p -> new Certified(p.id(),p.name(),p.qualified(today),p.certifiedReply(),p.sellable(today))).toList();
    }

    /** 单独开关社区答疑，不影响资质，也不影响接预约 */
    @PostMapping("/ops/certified/{id}")
    @Transactional
    public void certify(Viewer viewer, @PathVariable long id, @RequestBody Switch s) {
        long actor = staff(viewer,"SUPPORT");
        if (store.db.sql("""
                update provider set certified_reply=:on where id=:id and kind='COUNSELOR' and certified_reply<>:on
                and (user_id is null or user_id<>:u)
                """).param("on",s.on()).param("id",id).param("u",actor).update()!=1) throw stale();
        store.db.sql("""
                insert into moderation_log(actor_id,target_type,target_id,action,created_at) values(:u,'PROVIDER',:id,:a,:t)
                """).param("u",actor).param("id",id).param("a",s.on()?"CERTIFY_ON":"CERTIFY_OFF").param("t",times.nowUtc()).update();
    }

    /** 倾听师的督导期限和咨询师的资质到期日。过期后不能再接单，所以快到期的排在前面 */
    @GetMapping("/ops/supervision")
    public List<Term> supervision(Viewer viewer) {
        staff(viewer,"SUPPORT");
        return store.db.sql("""
                select id,kind,name,case when kind='LISTENER' then supervision_due else expires_on end as due from provider
                where status='ACTIVE' and (kind='LISTENER' or expires_on is not null) order by due,id
                """).query(Term.class).list();
    }

    @PostMapping("/ops/supervision/{id}")
    @Transactional
    public void renew(Viewer viewer, @PathVariable long id, @RequestBody Renewal renewal) {
        long actor = staff(viewer,"SUPPORT");
        var due = renewal.due();
        var today = times.today();
        boolean listener = "LISTENER".equals(store.requireProvider(id).kind());
        // 督导每月一次；证书的有效期以年计，上限只用来挡住填错的年份
        require(due!=null && !due.isBefore(today) && !due.isAfter(listener ? today.plusMonths(1) : today.plusYears(10))
                && (renewal.previous()==null || due.isAfter(renewal.previous())));
        var update = listener ? store.db.sql("""
                update provider set supervision_due=:due where id=:id and kind='LISTENER' and status='ACTIVE'
                and (user_id is null or user_id<>:u) and (supervision_due=:old or (supervision_due is null and :old is null))
                """) : store.db.sql("""
                update provider set expires_on=:due,verified_on=:today where id=:id and kind='COUNSELOR' and status='ACTIVE'
                and (user_id is null or user_id<>:u) and expires_on=:old
                """).param("today",today);
        if (update.param("due",due).param("old",renewal.previous()).param("id",id).param("u",actor).update()!=1) throw stale();
        store.db.sql("insert into supervision_log(provider_id,previous_due,new_due,actor_id,created_at) values(:p,:old,:d,:u,:t)")
                .param("p",id).param("old",renewal.previous()).param("d",due).param("u",actor).param("t",times.nowUtc()).update();
    }
}
