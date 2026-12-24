package com.soulatlys.community;

import java.util.List;
import java.util.Map;

/**
 * 社区七个板块，与专业测评的七个方向对应（BRD B13）。M3 先开亲密关系和在日生活，未开放的板块不显示，直接访问提示暂未开放。
 * 话题标签取自对应测评方向的二级分类（PRD F04），名称由前端按语言显示。
 */
public final class Boards {

    public record Board(String code, boolean open, List<String> tags) {}

    public static final List<Board> ALL = List.of(
            new Board("LOVE", true, List.of("ATTACHMENT", "PARTNERSHIP", "BREAKUP")),
            new Board("JAPAN_LIFE", true, List.of("HABITS", "MONEY", "LIFE_CHANGE")),
            new Board("EMOTION", false, List.of("FEELINGS", "STRESS", "SLEEP")),
            new Board("FAMILY", false, List.of("ORIGIN", "PARENTING")),
            new Board("PEOPLE", false, List.of("FRIENDSHIP", "SOCIAL")),
            new Board("WORK", false, List.of("STUDY", "CAREER", "WORK_STATE", "TEAM", "BOSS")),
            new Board("SELF", false, List.of("PERSONALITY", "SELF_ESTEEM", "VALUES")));

    private static final Map<String, Board> BY_CODE = Map.copyOf(
            ALL.stream().collect(java.util.stream.Collectors.toMap(Board::code, b -> b)));

    private Boards() {}

    public static List<Board> open() {
        return ALL.stream().filter(Board::open).toList();
    }

    public static java.util.Optional<Board> openBoard(String code) {
        return java.util.Optional.ofNullable(code == null ? null : BY_CODE.get(code)).filter(Board::open);
    }

    /** 头像预设，不上传图片 */
    public static final List<String> AVATARS = List.of("moon", "star", "leaf", "wave", "cloud", "flower", "bird", "mountain");

    /** 帖子类型：问答求助、经验分享、树洞。结果卡是求助或分享帖附带的卡片，从结果页带入 */
    public static final List<String> KINDS = List.of("HELP", "SHARE", "HOLE");

    /** 心情，树洞和今日心情共用，名称由前端按语言显示 */
    public static final List<String> MOODS = List.of("CALM", "HAPPY", "SAD", "ANXIOUS", "ANGRY", "LONELY", "TIRED");

    /** 四种共鸣：抱抱你、理解你、陪伴你、祝福你 */
    public static final List<String> REACTIONS = List.of("HUG", "UNDERSTAND", "COMPANY", "BLESS");

    /** 树洞的回应方式：只收共鸣，或也收回应 */
    public static final List<String> REPLY_MODES = List.of("REACTIONS", "REPLIES");

    public static final List<String> REPORT_REASONS = List.of(
            "PRIVACY", "HARASSMENT", "IMPERSONATION", "FORTUNE_SERVICE", "OFF_PLATFORM", "SPAM", "DANGER", "OTHER");
}
