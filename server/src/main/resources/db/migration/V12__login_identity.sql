-- Hash the case-sensitive issuer subject before indexing on MySQL.
CREATE TABLE login_identity (
    provider VARCHAR(12) NOT NULL,
    subject_hash CHAR(64) NOT NULL,
    user_id BIGINT NOT NULL,
    linked_at DATETIME(6) NOT NULL,
    PRIMARY KEY (provider,subject_hash),
    UNIQUE (user_id,provider),
    FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);
