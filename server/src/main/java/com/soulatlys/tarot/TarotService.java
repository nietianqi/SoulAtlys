package com.soulatlys.tarot;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.content.Content.TarotCardDef;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Recommendation;
import com.soulatlys.usage.DailyUsageService;
import java.time.LocalDate;
import org.springframework.stereotype.Service;

/**
 * 每日一牌（PRD T04）。牌由“人 + 东京日期”决定：同一天无论重开几次、换不换主题，都是同一张正位牌。
 * 主题只改变提问和推荐的测评（T04-6）。换语言只换译文，牌不变。
 */
@Service
public class TarotService {

    public enum Theme { LOVE, PEOPLE, WORK, SELF }

    public record Card(String code, int number, String roman, String name, String nameEn, String keyword, String meaning) {
        static Card of(TarotCardDef d) {
            return new Card(d.code(), d.number(), d.roman(), d.name(), d.nameEn(), d.keyword(), d.meaning());
        }
    }

    public record DailyCard(String date, Theme theme, Card card, String question, Recommendation recommendation) {}

    private final ContentService content;
    private final DailyUsageService usage;
    private final QuizService quizzes;
    private final Times times;

    public TarotService(ContentService content, DailyUsageService usage, QuizService quizzes, Times times) {
        this.content = content;
        this.usage = usage;
        this.quizzes = quizzes;
        this.times = times;
    }

    /** 图鉴只读取文案，不调用每日用量或创建抽取记录。 */
    public java.util.List<SharedCard> guide(Lang lang) {
        return content.deck(lang).stream().map(c -> new SharedCard(Card.of(c), c.question())).toList();
    }

    public DailyCard draw(Viewer viewer, Theme theme, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        String code = usage.once(subject, DailyUsageService.DAILY_TAROT, date, none -> cardFor(subject, date).code());
        return build(byCode(code, lang), date, theme, lang);
    }

    public DailyCard today(Viewer viewer, Theme theme, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        var today = usage.get(subject, DailyUsageService.DAILY_TAROT, date);
        if (today.used() == 0) {
            throw ApiException.notFound("NOT_DRAWN", "今天还没有抽牌");
        }
        String code = today.detail() == null ? cardFor(subject, date).code() : today.detail();
        return build(byCode(code, lang), date, theme, lang);
    }

    /** 分享到社区的每日一牌：只有牌面和提问（按读者的语言） */
    public record SharedCard(Card card, String question) {}

    public java.util.Optional<SharedCard> sharedCard(String code, Theme theme, Lang lang) {
        return content.tarot(lang).stream().filter(c -> c.code().equals(code)).findFirst().map(c -> new SharedCard(Card.of(c),
                theme == null ? c.question() : content.phrases(lang).tarotThemes().get(theme.name()).replace("{kw}", c.keyword())));
    }

    TarotCardDef cardFor(String subject, LocalDate date) {
        var cards = content.tarot(Lang.DEFAULT);
        return cards.get(Hashes.pick(subject + "|" + date + "|tarot", cards.size()));
    }

    private TarotCardDef byCode(String code, Lang lang) {
        return content.tarot(lang).stream().filter(c -> c.code().equals(code)).findFirst().orElseThrow();
    }

    private DailyCard build(TarotCardDef card, LocalDate date, Theme theme, Lang lang) {
        String question = theme == null
                ? card.question()
                : content.phrases(lang).tarotThemes().get(theme.name()).replace("{kw}", card.keyword());
        var recommendation = quizzes.recommend(theme == null ? null : theme.name(), lang);
        return new DailyCard(date.toString(), theme, Card.of(card), question, recommendation);
    }
}
