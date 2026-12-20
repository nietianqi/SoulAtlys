ALTER TABLE quiz_attempt ADD COLUMN attempt_key VARCHAR(36);
CREATE UNIQUE INDEX uq_quiz_attempt_key ON quiz_attempt (attempt_key);
