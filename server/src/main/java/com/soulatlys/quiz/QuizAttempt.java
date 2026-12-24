package com.soulatlys.quiz;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDateTime;

/**
 * 一次测评。登录用户保存每题的选择（用于记录与对比）；
 * 游客保存设备编号、时间、各做法的次数（维度测评是各维度的总分和题数）和反馈，用于完成率、有帮助率等质量指标，不保存逐题答案。
 * 游客在同一次浏览里登录时，这条记录连同逐题选择转到账号名下（claim）。
 * 这里多存一项，就要同步改页面上的说明（web/src/i18n/care.ts 的 retention，四种语言）。
 */
@Entity
@Table(name = "quiz_attempt")
public class QuizAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "client_id")
    private String clientId;

    @Column(name = "quiz_slug", nullable = false)
    private String quizSlug;

    @Column(name = "quiz_version", nullable = false)
    private String quizVersion;

    /** 逐题选择，如 "0,2,1,1,0,2"；游客为 null */
    private String answers;

    @Column(name = "attempt_key", length = 36)
    private String attemptKey;

    /** 各做法次数，如 "PURSUE:2,NEGOTIATE:3,WAIT:1"；维度测评是 维度:总分/题数，如 "WORRY:45/15" */
    @Column(nullable = false)
    private String counts;

    private String feedback;
    private String feedbackReason;
    private long feedbackVersion;

    /** 本人同意把这次作答计入适应报告的时间，没有同意或撤回后为 null（见 QuizStudy） */
    @Column(name = "study_at")
    private LocalDateTime studyAt;

    /** 同意时页面用的语言 */
    @Column(name = "study_lang", length = 8)
    private String studyLang;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected QuizAttempt() {}

    public QuizAttempt(Long userId, String clientId, String quizSlug, String quizVersion, String answers, String counts, LocalDateTime now, String attemptKey) {
        this.userId = userId;
        this.clientId = clientId;
        this.quizSlug = quizSlug;
        this.quizVersion = quizVersion;
        this.answers = answers;
        this.counts = counts;
        this.attemptKey = attemptKey;
        this.createdAt = now;
    }

    /** 转到账号名下，不再留设备编号 */
    public void claim(long userId, String answers) {
        this.userId = userId;
        this.clientId = null;
        this.answers = answers;
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public String getClientId() {
        return clientId;
    }

    public String getQuizSlug() {
        return quizSlug;
    }

    public String getQuizVersion() {
        return quizVersion;
    }

    public String getAnswers() {
        return answers;
    }

    public String getCounts() {
        return counts;
    }

    public String getFeedback() {
        return feedback;
    }

    public long getFeedbackVersion() { return feedbackVersion; }
    public String getFeedbackReason() { return feedbackReason; }

    public void setFeedback(String feedback, String reason) {
        this.feedback = feedback;
        this.feedbackReason = reason;
        this.feedbackVersion++;
    }

    public LocalDateTime getStudyAt() {
        return studyAt;
    }

    public void study(LocalDateTime at, String lang) {
        this.studyAt = at;
        this.studyLang = lang;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
}
