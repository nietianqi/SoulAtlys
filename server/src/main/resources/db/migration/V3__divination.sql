-- 生命灵数“记住生日”：只有用户勾选时才保存，可在“我的”里删除
ALTER TABLE app_user ADD COLUMN birth_date DATE;
