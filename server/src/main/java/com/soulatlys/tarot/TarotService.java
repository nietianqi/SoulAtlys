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
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;

/**
 * 每日一牌（PRD T04）。牌由“人 + 东京日期”决定：同一天无论重开几次、换不换主题，都是同一张正位牌。
 * 主题只改变提问和推荐的测评（T04-6）。换语言只换译文，牌不变。
 */
@Service
public class TarotService {

    public enum Theme { LOVE, PEOPLE, WORK, SELF }

    /** watch 只有 22 张大牌有，小牌为 null */
    public record Card(String code, int number, String roman, String name, String nameEn, String keyword, List<String> keywords,
                       String meaning, String scene, String watch, String act) {
        static Card of(TarotCardDef d) {
            return new Card(d.code(), d.number(), d.roman(), d.name(), d.nameEn(), d.keyword(), d.keywords(),
                    d.meaning(), d.scene(), d.watch(), d.act());
        }
    }

    /** reading 是这张牌放到所选主题里的解读；没选主题时为 null */
    public record DailyCard(String date, Theme theme, Card card, String reading, String question, Recommendation recommendation) {}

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

    /** 图鉴里的一张牌。themes 是四个主题各一句解读，只有 22 张大牌有，小牌为 null */
    public record GuideCard(Card card, String question, Map<String, String> themes) {}

    /** 图鉴只读取文案，不调用每日用量或创建抽取记录。 */
    public List<GuideCard> guide(Lang lang) {
        return content.deck(lang).stream().map(c -> new GuideCard(Card.of(c), c.question(), c.themes())).toList();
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
        return content.tarot(lang).stream().filter(c -> c.code().equals(code)).findFirst()
                .map(c -> new SharedCard(Card.of(c), question(c, theme, lang)));
    }

    /** 一张牌放到某个主题里的解读和提问，不记次数（问一件事用） */
    public record Reading(Card card, String reading, String question) {}

    public Reading reading(String code, Theme theme, Lang lang) {
        var card = byCode(code, lang);
        return new Reading(Card.of(card), card.themes().get(theme.name()), question(card, theme, lang));
    }

    public Card card(String code, Lang lang) {
        return Card.of(byCode(code, lang));
    }

    /** 由 seed 决定的一张大牌，跳过 seen 里的；22 张都出现过时从头开始 */
    public String pick(String seed, java.util.Set<String> seen) {
        var codes = content.tarot(Lang.DEFAULT).stream().map(TarotCardDef::code).toList();
        var left = codes.stream().filter(c -> !seen.contains(c)).toList();
        var pool = left.isEmpty() ? codes : left;
        return pool.get(Hashes.pick(seed, pool.size()));
    }

    TarotCardDef cardFor(String subject, LocalDate date) {
        var cards = content.tarot(Lang.DEFAULT);
        return cards.get(Hashes.pick(subject + "|" + date + "|tarot", cards.size()));
    }

    private TarotCardDef byCode(String code, Lang lang) {
        return content.tarot(lang).stream().filter(c -> c.code().equals(code)).findFirst().orElseThrow();
    }

    private DailyCard build(TarotCardDef card, LocalDate date, Theme theme, Lang lang) {
        var recommendation = quizzes.recommend(theme == null ? null : theme.name(), lang);
        String reading = theme == null ? null : card.themes().get(theme.name());
        return new DailyCard(date.toString(), theme, Card.of(card), reading, question(card, theme, lang), recommendation);
    }

    private String question(TarotCardDef card, Theme theme, Lang lang) {
        return theme == null ? card.question() : content.phrases(lang).tarotQuestion(theme.name(), card);
    }
}
