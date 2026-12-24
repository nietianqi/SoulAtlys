package com.soulatlys.community;

import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * 帖子谁能看到、什么算有效回应、什么算还在等。列表、提醒、陪伴者领取和运营指标都用这里的条件，不各写各的。
 * 片段接在 “from post p where …” 后面；写明了需要哪些参数。
 */
public final class PostRules {

    private PostRules() {}

    /** 任何人都能打开的帖子。需要参数 cutoff */
    static final String PUBLIC = " p.status = 'PUBLISHED' and (p.visibility <> 'DAY' or p.published_at > :cutoff)";

    /** 深夜树洞只在“树洞”分栏出现，那里顶部固定显示求助资源；推荐、等你回应、关注和陪伴者领取都不列 */
    static final String NOT_NIGHT = " and not (p.kind = 'HOLE' and p.late_night = true)";

    /** 读者和作者之间没有拉黑。需要参数 me，未登录传 -1 */
    static final String NOT_BLOCKED = " and p.author_id not in (select blocked_id from community_block where user_id = :me)"
            + " and p.author_id not in (select user_id from community_block where blocked_id = :me)";

    /**
     * 有效回应：帖子作者以外的人写的、现在公开的、有实际内容的回应，并且作者和回应的人之间没有拉黑。
     * 共鸣、作者自己的补充、只有表情的、待审和下架的都不算。用在 post_comment c 上。
     */
    static final String EFFECTIVE = " c.status = 'VISIBLE' and c.author_id <> p.author_id and c.effective = true"
            + " and not exists (select 1 from community_block b where (b.user_id = p.author_id and b.blocked_id = c.author_id)"
            + " or (b.user_id = c.author_id and b.blocked_id = p.author_id))";

    private static final String ANSWERED = "exists (select 1 from post_comment c where c.post_id = p.id and" + EFFECTIVE + ")";

    /** 希望有人回应的：求助帖和愿意收回应的树洞。每日话题的回答是聊天，不算求助 */
    static final String ASKS = " and p.topic is null and (p.kind = 'HELP' or (p.kind = 'HOLE' and p.reply_mode = 'REPLIES'))";

    /** 还没有有效回应，作者也没有说已得到帮助或先暂停 */
    static final String UNANSWERED = ASKS + " and p.care in ('OPEN', 'MORE') and not " + ANSWERED;

    /** “仍想听听”从选的时候起保留这么多天，免得一直占着“等你回应” */
    static final int MORE_DAYS = 7;

    /** 想收到回应的：还没有有效回应，或作者说仍想听听。需要参数 more */
    static final String WANTS_REPLY = ASKS + " and p.care in ('OPEN', 'MORE') and (not " + ANSWERED
            + " or (p.care = 'MORE' and p.care_at > :more))";

    /** 没有危机信号，或值班的人确认过没有危险。有信号的由值班的人处理，不交给陪伴者 */
    static final String CALM = " and not exists (select 1 from community_alert a where a.post_id = p.id"
            + " and (a.handled_at is null or a.result <> 'NO_DANGER'))";

    /**
     * 一条帖子的求助状态：WAITING 等待回应，ANSWERED 已有回应，MORE 仍想听听，HELPED 已得到帮助，PAUSED 暂停回应。
     * 不求回应的帖子（经验分享、只收共鸣的树洞、话题回答）为空。
     */
    static String care(boolean asks, String care, boolean answered) {
        if (!asks) return null;
        if ("HELPED".equals(care) || "PAUSED".equals(care)) return care;
        if (!answered) return "WAITING";
        return "MORE".equals(care) ? "MORE" : "ANSWERED";
    }

    /**
     * 回应被删除、下架，或双方拉黑、解除拉黑之后，重新算第一条有效回应：总是现在仍有效的最早一条的时间。
     * 一条都没有了就重新等，也重新计入久等提醒。先审后发的按放行的时间算，那时对方才看得到。
     */
    public static void refreshAnswered(JdbcClient db, long postId) {
        db.sql("update post p set answered_at = null, nudged_at = null where p.id = :p and p.answered_at is not null and not " + ANSWERED)
                .param("p", postId).update();
        db.sql("update post p set answered_at = (select min(coalesce(c.approved_at, c.created_at)) from post_comment c where c.post_id = p.id and"
                + EFFECTIVE + ") where p.id = :p").param("p", postId).update();
    }
}
