package com.soulatlys.dev;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.common.Times;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * 本地开发用的演示数据（app.demo-data=true 时启动写入，生产不开）：
 * 五位服务者及其工作台账号、未来 14 天的档期（每次启动补齐）、一个版主兼客服账号，以及几条社区帖子。
 * 人物和帖子都是虚构的。账号邮箱用 .test 域名，开发环境登录验证码直接显示在登录页。
 */
@Component
@ConditionalOnProperty(name = "app.demo-data", havingValue = "true")
public class DemoData {

    private static final Logger log = LoggerFactory.getLogger(DemoData.class);

    private final AppUserRepository users;
    private final ProviderService providers;
    private final JdbcClient db;
    private final Times times;
    private final TransactionTemplate tx;

    public DemoData(AppUserRepository users, ProviderService providers, JdbcClient db, Times times, TransactionTemplate tx) {
        this.users = users;
        this.providers = providers;
        this.db = db;
        this.times = times;
        this.tx = tx;
    }

    private record Demo(String email, NewProvider provider, List<Integer> hours) {}

    @EventListener(ApplicationReadyEvent.class)
    public void seed() {
        tx.executeWithoutResult(s -> {
            var staff = user("staff@soulatlys.test", "staff", "zh-Hans");
            staff.setRoles("MODERATOR,SUPPORT,EDITOR");
            var finance = user("finance@soulatlys.test", "finance", "zh-Hans");
            finance.setRoles("FINANCE");
            users.save(finance);
            users.save(staff);
            for (var d : demos()) seedProvider(d);
            seedCommunity();
            seedHoles();
        });
        log.info("演示数据已就绪：服务者账号 *@soulatlys.test，版主兼客服、内容编辑 staff@soulatlys.test");
    }

    private void seedProvider(Demo d) {
        var user = user(d.email(), d.provider().name(), d.provider().languages().getFirst());
        Long id = db.sql("select id from provider where user_id = :u").param("u", user.getId()).query(Long.class).optional().orElse(null);
        if (id == null) {
            var p = d.provider();
            id = providers.create(new NewProvider(user.getId(), p.kind(), p.name(), p.languages(), p.modes(), p.directions(), p.bio(),
                    p.limits(), p.qualification(), p.issuer(), p.verifiedOn(), p.expiresOn(), p.trainingOn(), p.supervisionDue(),
                    p.certifiedReply()));
        }
        // 每次启动补齐未来 14 天的档期（已有或重叠的会被跳过）
        List<LocalDateTime> starts = new ArrayList<>();
        var today = times.today();
        for (int day = 0; day < 14; day++) {
            for (int hour : d.hours()) {
                starts.add(LocalDateTime.of(today.plusDays(day), java.time.LocalTime.of(hour, 0))
                        .atZone(Times.TOKYO).withZoneSameInstant(ZoneOffset.UTC).toLocalDateTime());
            }
        }
        var now = times.nowUtc();
        providers.publish(id, starts.stream().filter(t -> t.isAfter(now) && t.isBefore(now.plusDays(14))).toList());
    }

    private AppUser user(String email, String name, String locale) {
        return users.findByEmail(email).orElseGet(() -> users.save(new AppUser(email, name.length() > 12 ? name.substring(0, 12) : name, locale, times.nowUtc())));
    }

    private List<Demo> demos() {
        var today = times.today();
        LocalDate trained = today.minusMonths(5);
        LocalDate supervision = today.plusMonths(2);
        List<Integer> everyHour = List.of(9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22);
        return List.of(
                new Demo("ono@soulatlys.test", new NewProvider(null, Kind.LISTENER, "小野遥", List.of("zh-Hans", "ja"),
                        List.of(Mode.TEXT, Mode.VOICE), List.of("LOVE", "JAPAN_LIFE", "PEOPLE"),
                        Map.of("zh-Hans", "在东京生活了十年，做过留学生顾问。擅长陪你把乱成一团的事情慢慢说清楚：恋爱里的不安、刚来日本时的孤单、和同事相处的小别扭。我不会急着给建议，先听你说完。",
                                "ja", "東京で暮らして十年、留学生の相談員をしていました。恋愛の不安、来日したばかりの心細さ、職場での小さな行き違い。まとまらない気持ちを、急がずに一緒に言葉にしていきます。"),
                        Map.of("zh-Hans", "不提供诊断、用药或法律建议。有自伤风险时，会请你联系紧急求助资源。",
                                "ja", "診断、服薬、法律の助言はできません。自分を傷つけるおそれがあるときは、緊急の相談先におつなぎします。"),
                        null, null, null, null, trained, supervision, false), everyHour),
                new Demo("chen@soulatlys.test", new NewProvider(null, Kind.LISTENER, "陈曦", List.of("zh-Hans"),
                        List.of(Mode.TEXT), List.of("EMOTION", "FAMILY", "SELF"),
                        Map.of("zh-Hans", "文字倾听，适合不太想开口、想慢慢打字的人。常聊的话题有：和父母的距离、一个人在异国的情绪起伏、对自己不满意的时候。"),
                        Map.of("zh-Hans", "只做文字倾听。不提供诊断或治疗，需要专业帮助时会说明并给出咨询或就医入口。"),
                        null, null, null, null, trained, supervision, false), List.of(19, 20, 21, 22, 23)),
                new Demo("park@soulatlys.test", new NewProvider(null, Kind.LISTENER, "박민아", List.of("ko", "en"),
                        List.of(Mode.TEXT, Mode.VOICE), List.of("JAPAN_LIFE", "WORK", "PEOPLE"),
                        Map.of("ko", "일본에서 일한 지 7년째예요. 회사 생활, 비자와 이직 고민, 낯선 곳에서의 외로움을 편하게 이야기해 주세요. 판단하지 않고 끝까지 들을게요.",
                                "en", "I've worked in Japan for seven years. Talk to me about office life, visa or job-change worries, or feeling lonely in a new place. I'll listen without judging."),
                        Map.of("ko", "진단이나 치료는 하지 않아요. 위급한 상황에서는 긴급 연락처를 안내해 드려요.",
                                "en", "No diagnosis or treatment. In an emergency I'll point you to crisis resources."),
                        null, null, null, null, trained, supervision, false), List.of(10, 12, 14, 18, 20, 21)),
                new Demo("sato@soulatlys.test", new NewProvider(null, Kind.COUNSELOR, "佐藤美咲", List.of("ja", "en"),
                        List.of(Mode.VIDEO), List.of("LOVE", "FAMILY", "EMOTION"),
                        Map.of("ja", "大学病院の心理室を経て、現在は都内のカウンセリングルームに勤務しています。パートナーや家族との関係、気分の落ち込みが続くときの相談をお受けしています。",
                                "en", "After working in a university hospital, I now practice at a counseling room in Tokyo. I see clients about partner and family relationships and persistent low mood."),
                        Map.of("ja", "医療機関の受診が必要な場合はその旨をお伝えします。薬の処方や診断書の発行はできません。",
                                "en", "If you need medical care I will say so. I can't prescribe medication or issue medical certificates."),
                        "臨床心理士", "公益財団法人 日本臨床心理士資格認定協会", today.minusYears(6), today.plusYears(2), null, null, true),
                        List.of(10, 11, 13, 14, 16, 19, 20)),
                new Demo("lin@soulatlys.test", new NewProvider(null, Kind.COUNSELOR, "林静", List.of("zh-Hans", "ja"),
                        List.of(Mode.VIDEO), List.of("WORK", "SELF", "JAPAN_LIFE", "EMOTION"),
                        Map.of("zh-Hans", "在日本取得公認心理師资格，主要做在日华人的职场压力、适应和自我评价相关的咨询。可以用中文或日语进行。",
                                "ja", "公認心理師。在日の中国語話者を中心に、職場のストレス、異国での適応、自己評価についてのカウンセリングを行っています。"),
                        Map.of("zh-Hans", "不做诊断、不开药。需要医疗时会建议就医。", "ja", "診断や処方は行いません。医療が必要なときは受診をおすすめします。"),
                        "公認心理師", "文部科学省・厚生労働省（登録：一般財団法人 日本心理研修センター）", today.minusYears(3), null, null, null, true),
                        List.of(10, 13, 15, 19, 20, 21)));
    }

    // ---------- 社区演示帖子 ----------

    private record DemoPost(String author, String nickname, String avatar, String board, String kind, String want, String lang,
                            String title, String body, String tags, int hoursAgo) {}

    private void seedCommunity() {
        long count = db.sql("select count(*) from post").query(Long.class).single();
        if (count > 0) return;
        var posts = List.of(
                new DemoPost("sora@soulatlys.test", "海边的猫", "wave", "LOVE", "HELP", "LISTEN", "zh-Hans",
                        "异地恋第二年，越来越不知道该说什么",
                        "他在大阪，我在东京。以前每天视频，现在一周一两次，聊着聊着就冷场。不是不喜欢了，就是觉得两个人的生活越来越没有交集。想听听大家是怎么熬过这个阶段的。",
                        "ATTACHMENT,PARTNERSHIP", 3),
                new DemoPost("haru@soulatlys.test", "はるのそら", "flower", "JAPAN_LIFE", "SHARE", null, "ja",
                        "区役所の手続き、こうしたら少し楽になった",
                        "転入届、マイナンバー、国保。最初は何を持っていけばいいか分からず二回も出直しました。前日に区のサイトで持ち物を書き出して、朝一番に行くと待ち時間がずっと短かったです。",
                        "HABITS,LIFE_CHANGE", 20),
                new DemoPost("min@soulatlys.test", "minseo", "leaf", "JAPAN_LIFE", "HELP", "SIMILAR", "ko",
                        "일본 회사 회식, 다들 어떻게 거절하세요?",
                        "술을 잘 못 마셔서 회식이 부담돼요. 매번 빠지면 눈치가 보이고, 가면 다음 날까지 힘들어요. 비슷한 경험 있으신 분 이야기 듣고 싶어요.",
                        "HABITS", 30),
                new DemoPost("alex@soulatlys.test", "quiet_tram", "cloud", "LOVE", "HELP", "ADVICE", "en",
                        "How do you bring up contact frequency without sounding needy?",
                        "My partner is happy texting once a day; I'd like a bit more. Every time I try to say it, it comes out as a complaint. Any phrasing that worked for you?",
                        "ATTACHMENT", 50),
                new DemoPost("sora@soulatlys.test", "海边的猫", "wave", "JAPAN_LIFE", "SHARE", null, "zh-Hans",
                        "一个人过年的第三年，给自己做了一桌菜",
                        "第一年哭了，第二年假装不在意，今年认真做了饺子和红烧肉，跟家里视频了一个小时。原来一个人也可以有仪式感。",
                        "LIFE_CHANGE", 70));
        var now = times.nowUtc();
        java.util.Map<String, Long> ids = new java.util.HashMap<>();
        for (var p : posts) {
            var u = user(p.author(), p.nickname(), p.lang());
            if (db.sql("select count(*) from community_profile where user_id = :u").param("u", u.getId()).query(Long.class).single() == 0) {
                db.sql("insert into community_profile (user_id, nickname, avatar, notify_replies, created_at) values (:u, :n, :a, true, :t)")
                        .param("u", u.getId()).param("n", p.nickname()).param("a", p.avatar()).param("t", now).update();
            }
            var at = now.minusHours(p.hoursAgo());
            var key = new org.springframework.jdbc.support.GeneratedKeyHolder();
            db.sql("""
                            insert into post (author_id, request_id, board, kind, want, lang, title, body, tags, status, version, published_at, created_at, updated_at)
                            values (:u, :r, :b, :k, :w, :l, :ti, :bo, :tg, 'PUBLISHED', 1, :t, :t, :t)""")
                    .param("u", u.getId()).param("r", "demo-" + p.hoursAgo()).param("b", p.board()).param("k", p.kind()).param("w", p.want())
                    .param("l", p.lang()).param("ti", p.title()).param("bo", p.body()).param("tg", p.tags()).param("t", at).update(key, "id");
            ids.put(p.title(), key.getKey().longValue());
        }
        // 认证咨询师对英文求助帖的回应，以及一条普通用户回复
        var sato = user("sato@soulatlys.test", "佐藤美咲", "ja");
        db.sql("insert into community_profile (user_id, nickname, avatar, notify_replies, created_at) values (:u, 'misaki_sato', 'mountain', true, :t)")
                .param("u", sato.getId()).param("t", now).update();
        long satoProvider = db.sql("select id from provider where user_id = :u").param("u", sato.getId()).query(Long.class).single();
        long en = ids.get("How do you bring up contact frequency without sounding needy?");
        db.sql("""
                        insert into post_comment (post_id, author_id, body, role, provider_id, status, created_at)
                        values (:p, :u, :b, 'COUNSELOR', :pid, 'VISIBLE', :t)""")
                .param("p", en).param("u", sato.getId()).param("pid", satoProvider).param("t", now.minusHours(40))
                .param("b", "It can help to talk about a specific moment instead of the overall frequency, for example: \"When I hear from you at lunch, I feel close to you all day.\" A request tied to a feeling is easier to hear than a rule.")
                .update();
        var haru = user("haru@soulatlys.test", "はるのそら", "ja");
        long ko = ids.get("일본 회사 회식, 다들 어떻게 거절하세요?");
        db.sql("insert into post_comment (post_id, author_id, body, role, status, created_at) values (:p, :u, :b, 'USER', 'VISIBLE', :t)")
                .param("p", ko).param("u", haru.getId()).param("t", now.minusHours(25))
                .param("b", "最初の一杯だけ付き合って、あとはウーロン茶にしています。「明日早いので」と先に言っておくと楽でした。")
                .update();
    }

    // ---------- 社区演示树洞（V4.6） ----------

    private record DemoHole(String author, String nickname, String avatar, String board, String mood, String lang, String body,
                            String replyMode, String anonName, boolean lateNight, int hoursAgo, List<String> reactions) {}

    /** 树洞和共鸣在已有演示帖子之后另补，只在还没有树洞时放入 */
    private void seedHoles() {
        if (db.sql("select count(*) from post where kind = 'HOLE'").query(Long.class).single() > 0) return;
        var holes = List.of(
                new DemoHole("sora@soulatlys.test", "海边的猫", "wave", "JAPAN_LIFE", "SAD", "zh-Hans",
                        "今天在电车上突然很想哭，忍到下车才哭出来。也说不清是为什么，就是觉得这一周太长了。",
                        "REACTIONS", "moon-37", true, 2, List.of("HUG", "HUG", "UNDERSTAND", "COMPANY")),
                new DemoHole("haru@soulatlys.test", "はるのそら", "flower", "JAPAN_LIFE", "TIRED", "ja",
                        "会議で一言も話せなかった。帰りの電車でずっと考えてる。明日はもう少しだけ話せたらいいな。",
                        "REPLIES", null, false, 6, List.of("UNDERSTAND", "COMPANY", "BLESS")),
                new DemoHole("min@soulatlys.test", "minseo", "leaf", "LOVE", "LONELY", "ko",
                        "헤어진 지 한 달. 괜찮은 줄 알았는데 같이 가던 카페 앞을 지나니까 그냥 멈춰 서게 됐어요.",
                        "REACTIONS", "star-12", false, 12, List.of("HUG", "COMPANY")),
                new DemoHole("alex@soulatlys.test", "quiet_tram", "cloud", "JAPAN_LIFE", "CALM", "en",
                        "Bought myself a small cake for my birthday and ate it by the river. Honestly, it was a good day.",
                        "REPLIES", null, false, 26, List.of("BLESS", "BLESS", "HUG")));
        var now = times.nowUtc();
        var readers = List.of(user("sora@soulatlys.test", "海边的猫", "zh-Hans"), user("haru@soulatlys.test", "はるのそら", "ja"),
                user("min@soulatlys.test", "minseo", "ko"), user("alex@soulatlys.test", "quiet_tram", "en"),
                user("staff@soulatlys.test", "staff", "zh-Hans"));
        int n = 0;
        for (var h : holes) {
            var u = user(h.author(), h.nickname(), h.lang());
            if (db.sql("select count(*) from community_profile where user_id = :u").param("u", u.getId()).query(Long.class).single() == 0) {
                db.sql("insert into community_profile (user_id, nickname, avatar, notify_replies, created_at) values (:u, :n, :a, true, :t)")
                        .param("u", u.getId()).param("n", h.nickname()).param("a", h.avatar()).param("t", now).update();
            }
            var at = now.minusHours(h.hoursAgo());
            var key = new org.springframework.jdbc.support.GeneratedKeyHolder();
            db.sql("""
                            insert into post (author_id, request_id, board, kind, lang, title, body, tags, status, version, published_at, created_at, updated_at,
                            mood, reply_mode, anon_name, visibility, late_night, hide_counts)
                            values (:u, :r, :b, 'HOLE', :l, '', :bo, '', 'PUBLISHED', 1, :t, :t, :t, :m, :rm, :an, 'PUBLIC', :night, false)""")
                    .param("u", u.getId()).param("r", "demo-hole-" + (++n)).param("b", h.board()).param("l", h.lang()).param("bo", h.body())
                    .param("t", at).param("m", h.mood()).param("rm", h.replyMode()).param("an", h.anonName()).param("night", h.lateNight())
                    .update(key, "id");
            long postId = key.getKey().longValue();
            // 共鸣来自作者以外的演示账号，每人一种
            int i = 0;
            for (var reader : readers) {
                if (reader.getId().equals(u.getId()) || i >= h.reactions().size()) continue;
                db.sql("insert into post_reaction (post_id, user_id, kind, created_at) values (:p, :u, :k, :t)")
                        .param("p", postId).param("u", reader.getId()).param("k", h.reactions().get(i++)).param("t", at.plusMinutes(30)).update();
            }
        }
    }
}
