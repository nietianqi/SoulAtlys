package com.soulatlys.usage;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;

/** 每人每个东京日期的使用次数（每日一牌、答案之书），以及当天的结果（detail）。 */
@Entity
@Table(name = "daily_usage")
public class DailyUsage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "subject_key", nullable = false)
    private String subjectKey;

    @Column(nullable = false)
    private String kind;

    @Column(name = "tokyo_date", nullable = false)
    private LocalDate tokyoDate;

    @Column(nullable = false)
    private int used;

    /** 每日一牌：牌的 code；答案之书：已翻答案的序号，逗号分隔 */
    private String detail;

    protected DailyUsage() {}

    public DailyUsage(String subjectKey, String kind, LocalDate tokyoDate) {
        this.subjectKey = subjectKey;
        this.kind = kind;
        this.tokyoDate = tokyoDate;
    }

    public String getKind() {
        return kind;
    }

    public int getUsed() {
        return used;
    }

    public String getDetail() {
        return detail;
    }

    void record(String detail) {
        this.used++;
        this.detail = detail;
    }

    void moveTo(String subjectKey) {
        this.subjectKey = subjectKey;
    }
}
