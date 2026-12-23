package com.soulatlys.portrait;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.growth.Membership;
import com.soulatlys.quiz.QuizService;
import com.soulatlys.quiz.QuizService.Evidence;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * 「我的画像」里的特点：每条都来自本人最近一次作答，带着依据；不是性格结论，也不和别人比。
 * 本人可以换成自己的说法，或者不放在画像里。重做测评后，不再出现的特点会自己消失。
 */
@Service
public class TraitService {

    static final String GOAL = "GOAL";
    static final int MAX_WORDS = 30;
    static final int MAX_GOAL = 100;

    /** text 是显示的说法，original 是原来的说法（本人没改过时为 null） */
    public record Trait(String id, String text, String original, Evidence evidence) {}

    public record Group(String group, List<Trait> traits) {}

    public record Traits(List<Group> groups, List<Trait> hidden, String goal) {}

    private record Note(String tag, boolean hidden, String words) {}

    private final JdbcClient db;
    private final Times times;
    private final ContentService content;
    private final QuizService quizzes;
    private final Membership membership;

    public TraitService(JdbcClient db, Times times, ContentService content, QuizService quizzes, Membership membership) {
        this.db = db;
        this.times = times;
        this.content = content;
        this.quizzes = quizzes;
        this.membership = membership;
    }

    @Transactional(readOnly = true)
    public Traits get(Viewer viewer, Lang lang) {
        long u = viewer.requireUser();
        Map<String, Note> notes = db.sql("select tag, hidden, words from portrait_note where user_id = :u").param("u", u).query(Note.class).list()
                .stream().collect(Collectors.toMap(Note::tag, Function.identity()));
        var tags = content.traits(lang);
        var hidden = new ArrayList<Trait>();
        var shown = new java.util.LinkedHashMap<String, List<Trait>>();
        ContentService.TRAIT_GROUPS.forEach(g -> shown.put(g, new ArrayList<>()));
        for (var e : quizzes.evidence(u, lang)) {
            var tag = tags.get(e.id());
            var note = notes.get(e.id());
            String own = note == null ? null : note.words();
            var trait = new Trait(e.id(), own == null ? tag.text() : own, own == null ? null : tag.text(), e);
            if (note != null && note.hidden()) hidden.add(trait);
            else shown.get(tag.group()).add(trait);
        }
        var goal = notes.get(GOAL);
        return new Traits(shown.entrySet().stream().filter(x -> !x.getValue().isEmpty()).map(x -> new Group(x.getKey(), List.copyOf(x.getValue()))).toList(),
                List.copyOf(hidden), goal == null ? null : goal.words());
    }

    /** 换说法或收起来。words 留空就回到原来的说法 */
    @Transactional
    public Traits change(Viewer viewer, String id, boolean hidden, String words, Lang lang) {
        long u = viewer.requireUser();
        if (id == null || !content.traits(Lang.DEFAULT).containsKey(id)) throw ApiException.badRequest("TRAIT_INVALID", "没有这一条");
        save(u, id, hidden, words, MAX_WORDS);
        return get(viewer, lang);
    }

    /** 近期想改善的一件事，留空就是不写了 */
    @Transactional
    public Traits goal(Viewer viewer, String text, Lang lang) {
        save(viewer.requireUser(), GOAL, false, text, MAX_GOAL);
        return get(viewer, lang);
    }

    private void save(long u, String tag, boolean hidden, String raw, int max) {
        String words = raw == null || raw.isBlank() ? null : raw.strip();
        if (words != null && words.length() > max) throw ApiException.badRequest("NOTE_TOO_LONG", "最多写 " + max + " 字");
        membership.lock(u);
        db.sql("delete from portrait_note where user_id = :u and tag = :t").param("u", u).param("t", tag).update();
        if (!hidden && words == null) return;
        db.sql("insert into portrait_note (user_id, tag, hidden, words, updated_at) values (:u, :t, :h, :w, :now)")
                .param("u", u).param("t", tag).param("h", hidden).param("w", words).param("now", times.nowUtc()).update();
    }
}
