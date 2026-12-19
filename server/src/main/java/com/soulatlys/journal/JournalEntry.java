package com.soulatlys.journal;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;
import java.util.Objects;

/**
 * 心事记录（PRD F03）：事实、感受、下一步，至少一项不为空。只有本人能看到，不用于匹配倾听师和咨询师。
 * 写了下一步且还没“试过了”、记录未结束时，这条记录在待回顾里。提醒开关只决定是否定时通知。
 */
@Entity
@Table(name = "journal_entry")
public class JournalEntry {

    public static final String OPEN = "OPEN";
    public static final String ENDED = "ENDED";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    private String title;
    private String topic;
    private String fact;
    private String feeling;

    @Column(name = "next_step")
    private String nextStep;

    @Column(name = "step_tried", nullable = false)
    private boolean stepTried;

    @Column(name = "step_at")
    private LocalDateTime stepAt;

    @Column(nullable = false)
    private String status = OPEN;

    @Column(nullable = false)
    private int rev;

    @Column(name = "client_key")
    private String clientKey;

    @Column(name = "source_kind")
    private String sourceKind;

    @Column(name = "source_label")
    private String sourceLabel;

    @Column(name = "remind_at")
    private LocalDateTime remindAt;

    @Column(name = "remind_mail", nullable = false)
    private boolean remindMail;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    protected JournalEntry() {}

    public JournalEntry(Long userId, String clientKey, String sourceKind, String sourceLabel, LocalDateTime now) {
        this.userId = userId;
        this.clientKey = clientKey;
        this.sourceKind = sourceKind;
        this.sourceLabel = sourceLabel;
        this.createdAt = now;
        this.updatedAt = now;
    }

    /** 改写内容。返回 true 表示写了一个新的下一步（时间线要记一笔）。删掉下一步时一并取消提醒。 */
    boolean write(String title, String topic, String fact, String feeling, String nextStep, LocalDateTime now) {
        this.title = title;
        this.topic = topic;
        this.fact = fact;
        this.feeling = feeling;
        boolean newStep = nextStep != null && !Objects.equals(nextStep, this.nextStep);
        if (newStep) {
            this.stepTried = false;
            this.stepAt = now;
        }
        this.nextStep = nextStep;
        if (nextStep == null) {
            this.stepAt = null;
            this.stepTried = false;
            cancelReminder();
        }
        touch(now);
        return newStep;
    }

    /** 还在待回顾：未结束、写了下一步、这一步还没试过 */
    public boolean pending() {
        return OPEN.equals(status) && nextStep != null && !stepTried;
    }

    void markTried(LocalDateTime now) {
        this.stepTried = true;
        cancelReminder();
        touch(now);
    }

    void end(LocalDateTime now) {
        this.status = ENDED;
        cancelReminder();
        touch(now);
    }

    void reopen(LocalDateTime now) {
        this.status = OPEN;
        touch(now);
    }

    void remind(LocalDateTime at, boolean mail, LocalDateTime now) {
        this.remindAt = at;
        this.remindMail = at != null && mail;
        touch(now);
    }

    void cancelReminder() {
        this.remindAt = null;
        this.remindMail = false;
    }

    void touch(LocalDateTime now) {
        this.updatedAt = now;
        this.rev++;
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public String getTitle() {
        return title;
    }

    public String getTopic() {
        return topic;
    }

    public String getFact() {
        return fact;
    }

    public String getFeeling() {
        return feeling;
    }

    public String getNextStep() {
        return nextStep;
    }

    public boolean isStepTried() {
        return stepTried;
    }

    public LocalDateTime getStepAt() {
        return stepAt;
    }

    public String getStatus() {
        return status;
    }

    public int getRev() {
        return rev;
    }

    public String getClientKey() {
        return clientKey;
    }

    public String getSourceKind() {
        return sourceKind;
    }

    public String getSourceLabel() {
        return sourceLabel;
    }

    public LocalDateTime getRemindAt() {
        return remindAt;
    }

    public boolean isRemindMail() {
        return remindMail;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
}
