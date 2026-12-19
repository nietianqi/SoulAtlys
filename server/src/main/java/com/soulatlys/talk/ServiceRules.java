package com.soulatlys.talk;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.ZoneOffset;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;

/**
 * 倾诉与咨询的试点规则（PRD F09–F11，“拟签”的数字都在这里）。全部是不依赖数据库的计算，方便逐条对照验收用例。
 * 规则修改要升级 {@link #TERMS}：订单保存下单时的条款版本，变更不追溯旧单。
 */
public final class ServiceRules {

    private ServiceRules() {}

    /** 下单时保存的退改条款版本 */
    public static final String TERMS = "pilot-2026-12";

    /** 试点统一价格与时长；比例为服务者分成（拟定），日元尾数向下取整，余款归平台 */
    public enum Kind {
        LISTENER(2000, 25, 70),
        COUNSELOR(5500, 50, 80);

        public final int price;
        public final int minutes;
        public final int providerPercent;

        Kind(int price, int minutes, int providerPercent) {
            this.price = price;
            this.minutes = minutes;
            this.providerPercent = providerPercent;
        }
    }

    public enum Mode { TEXT, VOICE, VIDEO }

    /** 与测评、社区共用的七个方向（BRD B13） */
    public static final List<String> DIRECTIONS = List.of("LOVE", "JAPAN_LIFE", "EMOTION", "FAMILY", "PEOPLE", "WORK", "SELF");

    public static final Duration LOCK = Duration.ofMinutes(10);
    public static final Duration BUFFER = Duration.ofMinutes(10);
    public static final Duration ENTER_BEFORE = Duration.ofMinutes(10);
    public static final Duration FULL_REFUND_BEFORE = Duration.ofHours(24);
    public static final Duration NO_SHOW_AFTER = Duration.ofMinutes(10);
    public static final Duration FIRST_REPLY = Duration.ofMinutes(2);
    public static final Duration REPLY_GAP = Duration.ofMinutes(5);
    public static final Duration PAYMENT_ESCALATE = Duration.ofMinutes(15);
    public static final Duration PRESENCE_TIMEOUT = Duration.ofSeconds(45);
    public static final int LATE_RESCHEDULES = 1;
    public static final int RESCHEDULE_DAYS = 7;
    public static final int MESSAGE_DAYS = 30;

    // ---------- 退改 ----------

    /** 退改窗口：以服务端收到申请的时刻计算，恰好提前 24 小时算 EARLY */
    public enum Window { EARLY, LATE, STARTED }

    public static Window window(LocalDateTime requestAt, LocalDateTime startsAt) {
        if (!requestAt.isBefore(startsAt)) return Window.STARTED;
        return Duration.between(requestAt, startsAt).compareTo(FULL_REFUND_BEFORE) >= 0 ? Window.EARLY : Window.LATE;
    }

    /**
     * 能否取消（取消即全额退款）。提前 24 小时以上可以；不足 24 小时只能改期一次，
     * 只有原服务者未来七天没有同语言可改的档期时才可选择全退；已开始不能取消。
     */
    public static boolean canCancel(Window window, boolean hasRescheduleSlot) {
        return window == Window.EARLY || (window == Window.LATE && !hasRescheduleSlot);
    }

    /** 能否改期。提前 24 小时以上不计次数；不足 24 小时可免费改期一次，之后转人工复核 */
    public static boolean canReschedule(Window window, int reschedulesUsed) {
        return window == Window.EARLY || (window == Window.LATE && reschedulesUsed < LATE_RESCHEDULES);
    }

    // ---------- 履约与退款 ----------

    /** 未履约部分的退款：实付 × 未完成分钟 ÷ 标准时长，日元向上取整，不超过实付 */
    public static int shortfallRefund(int paid, int effectiveMinutes, int standardMinutes) {
        int missing = Math.max(0, standardMinutes - Math.min(effectiveMinutes, standardMinutes));
        long refund = ((long) paid * missing + standardMinutes - 1) / standardMinutes;
        return (int) Math.min(paid, refund);
    }

    public record Split(int base, int provider, int platform) {}

    /** 结算：基数 = 实付 − 成功退款；服务者按比例向下取整，余款归平台 */
    public static Split split(Kind kind, int paid, int refunded) {
        int base = Math.max(0, paid - refunded);
        int provider = (int) ((long) base * kind.providerPercent / 100);
        return new Split(base, provider, base - provider);
    }

    // ---------- 有效时长 ----------

    /** 时间区间 [from, to)，用秒数表示 */
    public record Span(long from, long to) {
        public Span {
            if (to < from) to = from;
        }

        static Span of(LocalDateTime from, LocalDateTime to) {
            return new Span(sec(from), sec(to));
        }

        long length() {
            return to - from;
        }
    }

    public enum Party { USER, PROVIDER }

    public record Message(Party sender, LocalDateTime at) {}

    static long sec(LocalDateTime t) {
        return t.toEpochSecond(ZoneOffset.UTC);
    }

    /**
     * 有效分钟：双方共同在线的时间，限制在预约时段内，扣除文字倾诉里的等待时间，累计秒数后向下取整，上限为标准时长。
     *
     * @param waits 不计入的等待区间，见 {@link #textWaits}
     */
    public static int effectiveMinutes(List<Span> user, List<Span> provider, List<Span> waits,
                                       LocalDateTime start, LocalDateTime end, int standardMinutes) {
        List<Span> both = intersect(union(user), union(provider));
        List<Span> inSlot = intersect(both, List.of(Span.of(start, end)));
        long seconds = total(subtract(inSlot, union(waits)));
        return (int) Math.min(standardMinutes, seconds / 60);
    }

    /**
     * 文字倾诉的等待区间（拟定）：首次回复超过 2 分钟时，从开始到首次回复不计；
     * 用户消息超过 5 分钟没有回复时，从这条消息到下一次回复不计。一直没有回复时，整段不计。
     */
    public static List<Span> textWaits(List<Message> messages, LocalDateTime start, LocalDateTime end) {
        List<Message> sorted = messages.stream()
                .filter(m -> !m.at().isBefore(start) && m.at().isBefore(end))
                .sorted(Comparator.comparing(Message::at))
                .toList();
        List<Span> waits = new ArrayList<>();
        LocalDateTime firstReply = sorted.stream().filter(m -> m.sender() == Party.PROVIDER).map(Message::at).findFirst().orElse(null);
        if (firstReply == null) return List.of(Span.of(start, end));
        if (Duration.between(start, firstReply).compareTo(FIRST_REPLY) > 0) waits.add(Span.of(start, firstReply));

        LocalDateTime waitingSince = null;
        for (Message m : sorted) {
            if (m.at().isBefore(firstReply)) continue;
            if (m.sender() == Party.USER) {
                if (waitingSince == null) waitingSince = m.at();
            } else {
                if (waitingSince != null && Duration.between(waitingSince, m.at()).compareTo(REPLY_GAP) > 0) {
                    waits.add(Span.of(waitingSince, m.at()));
                }
                waitingSince = null;
            }
        }
        if (waitingSince != null && Duration.between(waitingSince, end).compareTo(REPLY_GAP) > 0) {
            waits.add(Span.of(waitingSince, end));
        }
        return waits;
    }

    static List<Span> union(List<Span> spans) {
        List<Span> sorted = spans.stream().filter(s -> s.length() > 0).sorted(Comparator.comparingLong(Span::from)).toList();
        List<Span> out = new ArrayList<>();
        for (Span s : sorted) {
            if (!out.isEmpty() && out.getLast().to() >= s.from()) {
                Span last = out.removeLast();
                out.add(new Span(last.from(), Math.max(last.to(), s.to())));
            } else {
                out.add(s);
            }
        }
        return out;
    }

    static List<Span> intersect(List<Span> a, List<Span> b) {
        List<Span> out = new ArrayList<>();
        for (Span x : union(a)) {
            for (Span y : union(b)) {
                long from = Math.max(x.from(), y.from());
                long to = Math.min(x.to(), y.to());
                if (to > from) out.add(new Span(from, to));
            }
        }
        return union(out);
    }

    static List<Span> subtract(List<Span> a, List<Span> cut) {
        List<Span> out = new ArrayList<>(union(a));
        for (Span c : cut) {
            List<Span> next = new ArrayList<>();
            for (Span s : out) {
                if (c.to() <= s.from() || c.from() >= s.to()) {
                    next.add(s);
                    continue;
                }
                if (c.from() > s.from()) next.add(new Span(s.from(), c.from()));
                if (c.to() < s.to()) next.add(new Span(c.to(), s.to()));
            }
            out = next;
        }
        return out;
    }

    static long total(List<Span> spans) {
        return union(spans).stream().mapToLong(Span::length).sum();
    }
}
