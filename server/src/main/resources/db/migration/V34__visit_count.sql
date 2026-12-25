-- 匿名的来访统计，每天每种来法一行，只有总数。没有设备编号、账号、IP 地址，也没有几点几分
CREATE TABLE visit_count (
    tokyo_date DATE NOT NULL,
    lang VARCHAR(8) NOT NULL,
    source VARCHAR(8) NOT NULL,
    page VARCHAR(80) NOT NULL,
    visits INT NOT NULL,
    uses INT NOT NULL,
    joins INT NOT NULL,
    PRIMARY KEY (tokyo_date, lang, source, page)
);
