package com.soulatlys.divination;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.LotDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Recommendation;
import com.soulatlys.usage.DailyUsageService;
import java.time.LocalDate;
import org.springframework.stereotype.Service;

/**
 * 今日一签（PRD F04 第二批·抽签类）。每人每个东京日期一支，同一天重开、换设备登录都是原来那支，换语言只换译文。
 * 签文不分吉凶，不收费，不出售重抽。
 */
@Service
public class LotService {

    public record DailyLot(String date, LotDef lot, Recommendation recommendation) {}

    private final ContentService content;
    private final DailyUsageService usage;
    private final QuizService quizzes;
    private final Times times;

    public LotService(ContentService content, DailyUsageService usage, QuizService quizzes, Times times) {
        this.content = content;
        this.usage = usage;
        this.quizzes = quizzes;
        this.times = times;
    }

    public DailyLot draw(Viewer viewer, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        String number = usage.once(subject, DailyUsageService.DAILY_LOT, date, none -> String.valueOf(numberFor(subject, date)));
        return build(Integer.parseInt(number), date, lang);
    }

    public DailyLot today(Viewer viewer, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        var today = usage.get(subject, DailyUsageService.DAILY_LOT, date);
        if (today.used() == 0) {
            throw ApiException.notFound("NOT_DRAWN", "今天还没有抽签");
        }
        int number = today.detail() == null ? numberFor(subject, date) : Integer.parseInt(today.detail());
        return build(number, date, lang);
    }

    /** 签号由“人 + 东京日期”决定，从 1 到签的总数 */
    int numberFor(String subject, LocalDate date) {
        return Hashes.pick(subject + "|" + date + "|lot", content.lots(Lang.DEFAULT).size()) + 1;
    }

    /** 当天换过签文、签变少时，已抽的签号可能超出范围，绕回去取 */
    private LotDef lot(int number, Lang lang) {
        var lots = content.lots(lang);
        return lots.get((number - 1) % lots.size());
    }

    private DailyLot build(int number, LocalDate date, Lang lang) {
        return new DailyLot(date.toString(), lot(number, lang), quizzes.recommend(null, lang));
    }
}
