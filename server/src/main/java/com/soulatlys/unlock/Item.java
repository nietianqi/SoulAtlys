package com.soulatlys.unlock;

import com.soulatlys.content.Lang;

/**
 * 收费的三处，每处都能单次付费，也能看一段广告。每日一牌、测评基础结果、历史、收藏和求助一直免费，不在这里。
 * 看广告只给一次或 24 小时，付费给得更多、更久；括号里是默认值，价格和秒数可以用设置改。
 */
public enum Item {
    /** 任意一个塔罗牌阵（付费 1 次，30 天内用；广告 1 次，24 小时内用） */
    SPREAD(100, 1, 30, 1),
    /** 每日一牌的 AI 追问（付费 10 次，30 天内用；广告 1 次，24 小时内用） */
    READING(150, 10, 15, 1),
    /** 某一套测评的深度报告（付费长期看，重做也算；广告看 24 小时） */
    REPORT(300, 0, 30, 0);

    final int price;
    /** 0 表示期限内随便看，不计次数 */
    final int uses;
    final int seconds;
    final int adUses;

    Item(int price, int uses, int seconds, int adUses) {
        this.price = price;
        this.uses = uses;
        this.seconds = seconds;
        this.adUses = adUses;
    }

    /** 收款页和收据上的名称。不写是哪一套测评，也不写抽到什么 */
    String title(Lang lang) {
        return "SoulAtlys " + switch (this) {
            case SPREAD -> switch (lang) {
                case ZH_HANS -> "塔罗牌阵 1 次";
                case JA -> "タロットスプレッド 1回";
                case KO -> "타로 스프레드 1회";
                case EN -> "tarot spread, 1 draw";
            };
            case READING -> switch (lang) {
                case ZH_HANS -> "AI 解牌 " + uses + " 次";
                case JA -> "AI解説 " + uses + "回";
                case KO -> "AI 해석 " + uses + "회";
                case EN -> "AI reading, " + uses + " replies";
            };
            case REPORT -> switch (lang) {
                case ZH_HANS -> "测评深度报告 1 份";
                case JA -> "詳細レポート 1件";
                case KO -> "심층 리포트 1건";
                case EN -> "in-depth report, 1 assessment";
            };
        };
    }
}
