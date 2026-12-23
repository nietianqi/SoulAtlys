package com.soulatlys.unlock;

import com.soulatlys.common.Times;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.growth.Membership;
import com.soulatlys.quiz.QuizService;
import java.util.Map;
import java.util.Set;
import org.springframework.beans.factory.support.StaticListableBeanFactory;
import org.springframework.jdbc.core.simple.JdbcClient;

/** 测试里用另一套会员或阶段设置时，手工装一份解锁服务。没有收款渠道 */
public final class Kit {

    private Kit() {}

    public static Unlocks unlocks(JdbcClient db, Times times, AppProperties app, Membership membership, QuizService quizzes) {
        return unlocks(db, times, app, membership, quizzes, "");
    }

    static Unlocks unlocks(JdbcClient db, Times times, AppProperties app, Membership membership, QuizService quizzes, String adUnit) {
        var settings = new UnlockSettings(Map.of(), Map.of(), adUnit, 5, Set.of());
        return new Unlocks(db, times, app, settings, membership, quizzes,
                new Sales(new StaticListableBeanFactory().getBeanProvider(com.soulatlys.talk.PaymentChannel.class), settings));
    }
}
