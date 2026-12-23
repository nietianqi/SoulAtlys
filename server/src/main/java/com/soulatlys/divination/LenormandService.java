package com.soulatlys.divination;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.LenormandCardDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Recommendation;
import com.soulatlys.usage.DailyUsageService;
import java.time.LocalDate;
import java.util.Arrays;
import java.util.List;
import org.springframework.stereotype.Service;

/**
 * 雷诺曼（PRD F04）。每人每个东京日期抽一组两张：主题牌和提示牌，两张不重复。
 * 同一天重开、换设备登录都是原来那组，换语言只换译文。牌义按各语言的固定句式连接，不逐对编写组合文案。
 */
@Service
public class LenormandService {

    public record Card(int number, String name, String nameEn, String topic, List<String> keywords, String symbol, String love, String work) {
        static Card of(LenormandCardDef d) {
            return new Card(d.number(), d.name(), d.nameEn(), d.topic(), d.keywords(), d.symbol(), d.love(), d.work());
        }
    }

    public record DailyPair(String date, Card topicCard, Card hintCard, String reading, String question, Recommendation recommendation) {}

    private final ContentService content;
    private final DailyUsageService usage;
    private final QuizService quizzes;
    private final Times times;

    public LenormandService(ContentService content, DailyUsageService usage, QuizService quizzes, Times times) {
        this.content = content;
        this.usage = usage;
        this.quizzes = quizzes;
        this.times = times;
    }

    public DailyPair draw(Viewer viewer, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        String pair = usage.once(subject, DailyUsageService.DAILY_LENORMAND, date, none -> pairFor(subject, date));
        return build(pair, date, lang);
    }

    public DailyPair today(Viewer viewer, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        var today = usage.get(subject, DailyUsageService.DAILY_LENORMAND, date);
        if (today.used() == 0) {
            throw ApiException.notFound("NOT_DRAWN", "今天还没有抽雷诺曼");
        }
        return build(today.detail() == null ? pairFor(subject, date) : today.detail(), date, lang);
    }

    /** 两张牌由“人 + 东京日期”决定，第二张从剩下的 35 张里选，保证不重复。返回“主题牌编号,提示牌编号” */
    String pairFor(String subject, LocalDate date) {
        int size = content.lenormand(Lang.DEFAULT).size();
        int first = Hashes.pick(subject + "|" + date + "|lenormand|1", size);
        int second = Hashes.pick(subject + "|" + date + "|lenormand|2", size - 1);
        if (second >= first) second++;
        return (first + 1) + "," + (second + 1);
    }

    private DailyPair build(String pair, LocalDate date, Lang lang) {
        int[] numbers = Arrays.stream(pair.split(",")).mapToInt(Integer::parseInt).toArray();
        var cards = content.lenormand(lang);
        LenormandCardDef topic = cards.get(numbers[0] - 1);
        LenormandCardDef hint = cards.get(numbers[1] - 1);
        String reading = content.phrases(lang).lenormandReading()
                .replace("{topicName}", topic.name())
                .replace("{topic}", topic.topic())
                .replace("{hintName}", hint.name())
                .replace("{hint}", hint.hint());
        return new DailyPair(date.toString(), Card.of(topic), Card.of(hint), reading, topic.question(), quizzes.recommend(null, lang));
    }
}
