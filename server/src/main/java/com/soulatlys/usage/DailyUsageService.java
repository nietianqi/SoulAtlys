package com.soulatlys.usage;

import com.soulatlys.common.ApiException;
import java.time.LocalDate;
import java.util.function.UnaryOperator;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class DailyUsageService {

    public static final String DAILY_TAROT = "DAILY_TAROT";
    public static final String ANSWER_BOOK = "ANSWER_BOOK";
    public static final String DAILY_LENORMAND = "DAILY_LENORMAND";
    public static final String DAILY_LOT = "DAILY_LOT";

    /** 当天的使用情况 */
    public record Usage(int used, String detail) {
        public static final Usage NONE = new Usage(0, null);
    }

    private final DailyUsageRepository repo;

    public DailyUsageService(DailyUsageRepository repo) {
        this.repo = repo;
    }

    @Transactional(readOnly = true)
    public Usage get(String subject, String kind, LocalDate date) {
        return repo.findBySubjectKeyAndKindAndTokyoDate(subject, kind, date)
                .map(u -> new Usage(u.getUsed(), u.getDetail()))
                .orElse(Usage.NONE);
    }

    /**
     * 用掉一次，并由 next 根据之前的 detail 算出新的 detail。已到上限时抛出 409 DAILY_LIMIT。
     */
    @Transactional
    public Usage consume(String subject, String kind, LocalDate date, int limit, UnaryOperator<String> next) {
        DailyUsage usage = lockOrCreate(subject, kind, date);
        if (usage.getUsed() >= limit) {
            throw ApiException.conflict("DAILY_LIMIT", "今天的次数已经用完，东京时间 0 点后可以再来");
        }
        usage.record(next.apply(usage.getDetail()));
        return new Usage(usage.getUsed(), usage.getDetail());
    }

    /** 当天只记一次：第一次调用时保存 detail，之后原样返回（每日一牌同一天是同一张）。 */
    @Transactional
    public String once(String subject, String kind, LocalDate date, UnaryOperator<String> first) {
        DailyUsage usage = lockOrCreate(subject, kind, date);
        if (usage.getUsed() == 0 || usage.getDetail() == null) usage.record(first.apply(null));
        return usage.getDetail();
    }

    /**
     * 游客登录后，把这台设备当天的记录并入账号：账号当天还没有的项目整条移过去，已有的保留账号的。
     * 这样登录前后牌面不变，答案之书的次数也不会因为登录而重置。
     */
    @Transactional
    public void mergeGuest(String guestSubject, String userSubject, LocalDate date) {
        for (DailyUsage guest : repo.findBySubjectKeyAndTokyoDate(guestSubject, date)) {
            if (repo.findBySubjectKeyAndKindAndTokyoDate(userSubject, guest.getKind(), date).isEmpty()) {
                guest.moveTo(userSubject);
            }
        }
    }

    private DailyUsage lockOrCreate(String subject, String kind, LocalDate date) {
        return repo.findForUpdateBySubjectKeyAndKindAndTokyoDate(subject, kind, date).orElseGet(() -> {
            repo.createIfAbsent(subject, kind, date);
            return repo.findForUpdateBySubjectKeyAndKindAndTokyoDate(subject, kind, date).orElseThrow();
        });
    }
}
