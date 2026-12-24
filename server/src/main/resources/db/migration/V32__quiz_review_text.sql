-- 复核时看到的内容，按语言各记一份指纹。现在的内容对不上，这种语言就不再算通过。只加不改，最新一条说了算。
-- 登记复核时写一条；之后只改了错别字的，由内容编辑写明改了什么，再加一条（note 不为空）
CREATE TABLE quiz_review_text (
    id         BIGINT       NOT NULL AUTO_INCREMENT PRIMARY KEY,
    review_id  BIGINT       NOT NULL,
    lang       VARCHAR(8)   NOT NULL,
    -- 题数、选项对应的做法和分数、分几档
    rules      CHAR(64)     NOT NULL,
    -- 题目、选项、解读和报告的文字，去掉标点和空白
    wording    CHAR(64)     NOT NULL,
    note       VARCHAR(200),
    checked_by BIGINT,
    created_at DATETIME(6)  NOT NULL,
    CONSTRAINT fk_quiz_review_text_review FOREIGN KEY (review_id) REFERENCES quiz_review (id) ON DELETE CASCADE,
    CONSTRAINT fk_quiz_review_text_user FOREIGN KEY (checked_by) REFERENCES app_user (id) ON DELETE SET NULL
);
CREATE INDEX idx_quiz_review_text_review ON quiz_review_text (review_id, lang, id);
