-- 登录密码。自愿设置，没设置时为空，只能用验证码或第三方登录。只存 BCrypt 哈希
ALTER TABLE app_user ADD COLUMN password_hash VARCHAR(100) NULL;

-- 这次登录是不是用邮箱验证码完成的：刚用验证码登录的 10 分钟内，设置密码不用再收一次验证码
ALTER TABLE session_token ADD COLUMN by_code BOOLEAN NOT NULL DEFAULT FALSE;

-- 密码连续输错的次数。按邮箱的哈希记，没注册过的邮箱也一样记，看不出邮箱有没有注册
CREATE TABLE password_attempt (
    email_hash CHAR(64)    NOT NULL PRIMARY KEY,
    failures   INT         NOT NULL,
    last_at    DATETIME(6) NOT NULL
);
CREATE INDEX idx_password_attempt_last ON password_attempt (last_at);
