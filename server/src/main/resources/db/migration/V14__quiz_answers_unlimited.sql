-- 测评不再限制题数，逐题答案改用不限长的列。原有答案原样保留。
ALTER TABLE quiz_attempt MODIFY COLUMN answers TEXT;
