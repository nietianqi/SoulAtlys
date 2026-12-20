CREATE TABLE growth_customer (
 user_id BIGINT PRIMARY KEY,
 customer_id VARCHAR(100) NOT NULL UNIQUE,
 subscription_id VARCHAR(100),
 state VARCHAR(32) NOT NULL,
 cancel_end BOOLEAN NOT NULL DEFAULT FALSE,
 checkout_id VARCHAR(100),
 FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);
CREATE TABLE reading_meter (
 user_id BIGINT NOT NULL,
 request_id VARCHAR(36) NOT NULL,
 period_start DATETIME(6) NOT NULL,
 created_at DATETIME(6) NOT NULL,
 tokens INT,
 PRIMARY KEY(user_id, request_id),
 INDEX meter_cycle(user_id, period_start),
 FOREIGN KEY (user_id) REFERENCES app_user(id) ON DELETE CASCADE
);
