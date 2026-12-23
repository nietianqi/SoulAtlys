package com.soulatlys.answerbook;

import com.soulatlys.auth.Viewer;
import com.soulatlys.common.Hashes;
import com.soulatlys.common.Times;
import com.soulatlys.content.ContentService;
import com.soulatlys.content.Lang;
import com.soulatlys.usage.DailyUsageService;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

/**
 * 答案之书（名称待律师确认，备用名“翻一句答案”）。每人每个东京日期 3 次。
 * 当天翻过的答案存在使用记录里，同一天内不会重复同一句，登录前后也保持一致。记录的是第几句，换语言只换译文。
 */
@Service
public class AnswerBookService {

    public static final int DAILY_LIMIT = 3;

    public record Page(int page, String answer, String followUp) {}

    public record State(int used, int remaining, int limit, Page last) {}

    public record Opened(int page, String answer, String followUp, int used, int remaining, int limit) {}

    private final ContentService content;
    private final DailyUsageService usage;
    private final Times times;

    public AnswerBookService(ContentService content, DailyUsageService usage, Times times) {
        this.content = content;
        this.usage = usage;
        this.times = times;
    }

    public State today(Viewer viewer, Lang lang) {
        var today = usage.get(viewer.subjectKey(), DailyUsageService.ANSWER_BOOK, times.today());
        List<Integer> picked = parse(today.detail());
        Page last = picked.isEmpty() ? null : page(picked.get(picked.size() - 1), lang);
        return new State(today.used(), Math.max(0, DAILY_LIMIT - today.used()), DAILY_LIMIT, last);
    }

    public Opened open(Viewer viewer, Lang lang) {
        LocalDate date = times.today();
        String subject = viewer.subjectKey();
        var today = usage.consume(subject, DailyUsageService.ANSWER_BOOK, date, DAILY_LIMIT, prev -> {
            List<Integer> picked = new ArrayList<>(parse(prev));
            picked.add(next(subject, date, picked));
            return picked.stream().map(String::valueOf).collect(Collectors.joining(","));
        });
        List<Integer> picked = parse(today.detail());
        Page p = page(picked.get(picked.size() - 1), lang);
        return new Opened(p.page(), p.answer(), p.followUp(), today.used(), DAILY_LIMIT - today.used(), DAILY_LIMIT);
    }

    /** 第 n 次翻到的答案由“人 + 日期 + n”决定，并跳过今天已经翻到过的 */
    int next(String subject, LocalDate date, List<Integer> picked) {
        int size = content.answers(Lang.DEFAULT).size();
        int index = Hashes.pick(subject + "|" + date + "|answer|" + (picked.size() + 1), size);
        while (picked.contains(index) && picked.size() < size) index = (index + 1) % size;
        return index;
    }

    private Page page(int index, Lang lang) {
        // 当天换过内容、句数变少时，已翻到的序号可能超出范围，绕回去取
        var a = content.answers(lang).get(index % content.answers(lang).size());
        return new Page(8 + index * 7, a.answer(), a.followUp());
    }

    private static List<Integer> parse(String detail) {
        if (detail == null || detail.isBlank()) return List.of();
        return Arrays.stream(detail.split(",")).map(Integer::valueOf).toList();
    }
}
