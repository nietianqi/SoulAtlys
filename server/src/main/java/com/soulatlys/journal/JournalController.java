package com.soulatlys.journal;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.safety.SafetyService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.ChronoUnit;
import java.util.Comparator;
import java.util.List;
import org.springframework.data.domain.Limit;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/**
 * 心事记录与回顾（PRD F03）。只有登录用户能写，只有本人能看到。
 * 事实、感受、下一步至少写一项；写了下一步才进入待回顾，提醒默认关闭。
 */
@RestController
@RequestMapping("/api")
public class JournalController {

    private static final String SOURCES = "TAROT|ANSWER_BOOK|QUIZ|LENORMAND|ZODIAC|NUMEROLOGY|WHEEL|MATCH|LOT|ASTRO_DICE|SPREAD|LOVE_PROMPT|OUTLOOK|REFLECTION|TALK";
    private static final String TOPIC = "LOVE|JAPAN_LIFE|EMOTION|FAMILY|PEOPLE|WORK|SELF";

    public record CreateRequest(
            @Size(max = 40) String clientKey,
            @Size(max = 60) String title,
            @Pattern(regexp = TOPIC) String topic,
            @Size(max = 2000) String fact,
            @Size(max = 2000) String feeling,
            @Size(max = 500) String nextStep,
            @Pattern(regexp = SOURCES) String sourceKind,
            @Size(max = 200) String sourceLabel,
            String remindAt,
            Boolean remindMail) {}

    public record UpdateRequest(
            @NotNull Integer rev,
            @Size(max = 60) String title,
            @Pattern(regexp = TOPIC) String topic,
            @Size(max = 2000) String fact,
            @Size(max = 2000) String feeling,
            @Size(max = 500) String nextStep) {}

    public record ReviewRequest(
            @NotNull Integer rev,
            @NotBlank @Pattern(regexp = "TRIED|NOT_YET|CHANGED") String outcome,
            @Size(max = 500) String note,
            @Size(max = 500) String nextStep,
            String remindAt,
            Boolean remindMail) {}

    public record ReminderRequest(String remindAt, Boolean remindMail) {}

    public record EntryDto(
            long id, String title, String topic, String fact, String feeling, String nextStep,
            boolean pending, boolean stepTried, String status, int rev,
            String sourceKind, String sourceLabel, String remindAt, boolean remindMail,
            int reviews, int tried, String stepAt, String createdAt, String updatedAt) {

        static EntryDto of(JournalEntry e, JournalService.Counts c) {
            return new EntryDto(e.getId(), e.getTitle(), e.getTopic(), e.getFact(), e.getFeeling(), e.getNextStep(),
                    e.pending(), e.isStepTried(), e.getStatus(), e.getRev(),
                    e.getSourceKind(), e.getSourceLabel(), Times.iso(e.getRemindAt()), e.isRemindMail(),
                    c == null ? 0 : c.reviews(), c == null ? 0 : c.tried(),
                    Times.iso(e.getStepAt()), Times.iso(e.getCreatedAt()), Times.iso(e.getUpdatedAt()));
        }
    }

    public record Detail(EntryDto entry, List<JournalService.EventDto> events) {}

    /** crisis 只用于这次显示求助资源，不写入数据库 */
    public record Saved(EntryDto entry, boolean crisis) {}

    private final JournalEntryRepository entries;
    private final JournalService journal;
    private final SafetyService safety;

    public JournalController(JournalEntryRepository entries, JournalService journal, SafetyService safety) {
        this.entries = entries;
        this.journal = journal;
        this.safety = safety;
    }

    @GetMapping("/entries")
    @Transactional(readOnly = true)
    public List<EntryDto> list(Viewer viewer) {
        long userId = viewer.requireUser();
        var counts = journal.counts(userId);
        return entries.findByUserIdOrderByCreatedAtDescIdDesc(userId, Limit.of(200)).stream()
                .map(e -> EntryDto.of(e, counts.get(e.getId())))
                .toList();
    }

    /** 首页的待回顾：最早写下的下一步排在前面 */
    @GetMapping("/entries/pending")
    @Transactional(readOnly = true)
    public List<EntryDto> pending(Viewer viewer) {
        long userId = viewer.requireUser();
        var counts = journal.counts(userId);
        return entries.findByUserIdOrderByCreatedAtDescIdDesc(userId, Limit.of(200)).stream()
                .filter(JournalEntry::pending)
                .sorted(Comparator.comparing(JournalEntry::getStepAt))
                .limit(20)
                .map(e -> EntryDto.of(e, counts.get(e.getId())))
                .toList();
    }

    @GetMapping("/entries/{id}")
    @Transactional(readOnly = true)
    public Detail detail(Viewer viewer, @PathVariable long id) {
        long userId = viewer.requireUser();
        var entry = journal.owned(userId, id);
        return new Detail(dto(entry), journal.events(id));
    }

    @PostMapping("/entries")
    public Saved create(Viewer viewer, @Valid @RequestBody CreateRequest req) {
        long userId = viewer.requireUser();
        var text = text(req.title(), req.topic(), req.fact(), req.feeling(), req.nextStep());
        var entry = journal.create(userId, clean(req.clientKey()), text, req.sourceKind(), clean(req.sourceLabel()),
                clean(req.remindAt()), Boolean.TRUE.equals(req.remindMail()));
        return new Saved(dto(entry), safety.crisis(text.all()));
    }

    @PutMapping("/entries/{id}")
    public Saved update(Viewer viewer, @PathVariable long id, @Valid @RequestBody UpdateRequest req) {
        long userId = viewer.requireUser();
        var text = text(req.title(), req.topic(), req.fact(), req.feeling(), req.nextStep());
        var entry = journal.update(userId, id, req.rev(), text);
        return new Saved(dto(entry), safety.crisis(text.all()));
    }

    @PostMapping("/entries/{id}/reviews")
    public Saved review(Viewer viewer, @PathVariable long id, @Valid @RequestBody ReviewRequest req) {
        long userId = viewer.requireUser();
        String note = clean(req.note());
        String step = clean(req.nextStep());
        var entry = journal.review(userId, id, req.rev(), req.outcome(), note, step, clean(req.remindAt()), Boolean.TRUE.equals(req.remindMail()));
        return new Saved(dto(entry), safety.crisis((note == null ? "" : note) + "\n" + (step == null ? "" : step)));
    }

    @PutMapping("/entries/{id}/reminder")
    public EntryDto reminder(Viewer viewer, @PathVariable long id, @RequestBody ReminderRequest req) {
        long userId = viewer.requireUser();
        return dto(journal.reminder(userId, id, clean(req.remindAt()), Boolean.TRUE.equals(req.remindMail())));
    }

    @PostMapping("/entries/{id}/end")
    public EntryDto end(Viewer viewer, @PathVariable long id) {
        return dto(journal.end(viewer.requireUser(), id));
    }

    @PostMapping("/entries/{id}/reopen")
    public EntryDto reopen(Viewer viewer, @PathVariable long id) {
        return dto(journal.reopen(viewer.requireUser(), id));
    }

    @DeleteMapping("/entries/{id}")
    public ResponseEntity<Void> delete(Viewer viewer, @PathVariable long id) {
        journal.delete(viewer.requireUser(), id);
        return ResponseEntity.noContent().build();
    }

    /** 行动时间线：按东京日期范围，最多 62 天；topic 可选，NONE 表示没选主题的记录 */
    @GetMapping("/timeline")
    @Transactional(readOnly = true)
    public List<JournalService.TimelineItem> timeline(
            Viewer viewer, @RequestParam String from, @RequestParam String to, @RequestParam(required = false) String topic) {
        long userId = viewer.requireUser();
        var range = range(from, to);
        if (topic != null && !"NONE".equals(topic) && !JournalService.TOPICS.contains(topic)) {
            throw ApiException.badRequest("TOPIC_INVALID", "没有这个主题");
        }
        return journal.timeline(userId, range[0], range[1], topic);
    }

    static LocalDate[] range(String from, String to) {
        try {
            var a = LocalDate.parse(from);
            var b = LocalDate.parse(to);
            if (b.isBefore(a) || ChronoUnit.DAYS.between(a, b) > 62) throw ApiException.badRequest("RANGE_INVALID", "日期范围最多 62 天");
            return new LocalDate[] {a, b};
        } catch (DateTimeParseException e) {
            throw ApiException.badRequest("DATE_INVALID", "日期格式不正确");
        }
    }

    private EntryDto dto(JournalEntry e) {
        return EntryDto.of(e, journal.counts(e.getUserId()).get(e.getId()));
    }

    private static JournalService.Text text(String title, String topic, String fact, String feeling, String nextStep) {
        return new JournalService.Text(clean(title), topic, clean(fact), clean(feeling), clean(nextStep));
    }

    /** 去掉首尾空白；只有空白时当作没写 */
    static String clean(String s) {
        if (s == null) return null;
        String t = s.strip();
        return t.isEmpty() ? null : t;
    }
}
