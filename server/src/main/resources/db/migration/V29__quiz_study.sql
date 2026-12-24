-- 在日适应报告（SEO.md 任务 14）：登录用户在结果页单独同意后，这次作答才计入汇总。
-- study_at 同意的时间，没有同意或撤回后为空；study_lang 同意时页面用的语言，汇总按语言分开看。
-- 以前的作答都是空的，不补，不计入。
ALTER TABLE quiz_attempt ADD COLUMN study_at DATETIME(6);
ALTER TABLE quiz_attempt ADD COLUMN study_lang VARCHAR(8);
CREATE INDEX idx_quiz_attempt_study ON quiz_attempt (quiz_slug, study_at);
