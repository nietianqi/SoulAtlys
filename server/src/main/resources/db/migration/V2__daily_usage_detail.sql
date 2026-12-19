-- 记下当天抽到的牌（牌的 code）或翻过的答案（序号列表），
-- 这样游客登录后把当天记录并入账号时，牌面和已翻的页都保持不变。
ALTER TABLE daily_usage ADD COLUMN detail VARCHAR(200);
