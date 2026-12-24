package com.soulatlys.config;

import com.soulatlys.auth.ViewerArgumentResolver;
import com.soulatlys.common.Speed;
import com.soulatlys.content.LangArgumentResolver;
import com.zaxxer.hikari.HikariDataSource;
import java.time.Clock;
import java.util.List;
import org.springframework.beans.factory.config.BeanPostProcessor;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.scheduling.concurrent.ThreadPoolTaskScheduler;
import org.springframework.context.annotation.Configuration;
import org.springframework.web.method.support.HandlerMethodArgumentResolver;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

@Configuration
@org.springframework.scheduling.annotation.EnableScheduling
@EnableConfigurationProperties({AppConfig.AppProperties.class, com.soulatlys.common.Switches.class, com.soulatlys.unlock.UnlockSettings.class})
public class AppConfig implements WebMvcConfigurer {

    @Bean
    @org.springframework.context.annotation.Primary
    ThreadPoolTaskScheduler taskScheduler() {
        var scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("app-clock-");
        return scheduler;
    }

    // 外部渠道可能耗尽整个请求超时，不占用时段释放和提醒的调度线程。
    @Bean
    ThreadPoolTaskScheduler paymentScheduler() {
        var scheduler = new ThreadPoolTaskScheduler();
        scheduler.setThreadNamePrefix("payment-sync-");
        return scheduler;
    }

    private final ViewerArgumentResolver viewerResolver;
    private final LangArgumentResolver langResolver;
    private final Speed speed;

    public AppConfig(ViewerArgumentResolver viewerResolver, LangArgumentResolver langResolver, Speed speed) {
        this.viewerResolver = viewerResolver;
        this.langResolver = langResolver;
        this.speed = speed;
    }

    @Bean
    Clock clock() {
        return Clock.systemUTC();
    }

    /**
     * 少和 MySQL 来回几次：只读事务不再每次通知数据库切换只读、再切回来（每个请求省 4 次），查询语句的解析结果留着重用。
     * 只在 MySQL 上设，H2 不认识这些设置。
     */
    @Bean
    static BeanPostProcessor mysqlRoundTrips() {
        return new BeanPostProcessor() {
            @Override
            public Object postProcessAfterInitialization(Object bean, String name) {
                if (bean instanceof HikariDataSource ds && ds.getJdbcUrl() != null && ds.getJdbcUrl().startsWith("jdbc:mysql:")) {
                    ds.addDataSourceProperty("readOnlyPropagatesToServer", "false");
                    ds.addDataSourceProperty("cachePrepStmts", "true");
                }
                return bean;
            }
        };
    }

    @Override
    public void addInterceptors(InterceptorRegistry registry) {
        registry.addInterceptor(speed).addPathPatterns("/api/**");
    }

    @Override
    public void addArgumentResolvers(List<HandlerMethodArgumentResolver> resolvers) {
        resolvers.add(viewerResolver);
        resolvers.add(langResolver);
    }

    /**
     * @param exposeDevCode 开发环境把登录验证码直接返回给前端（仅限隔离演示）。生产必须为 false。
     * @param requireReview 为 true 时，没有复核人信息的测评不上线（BRD：未复核的测评不上线）。
     * @param tokenDays 登录状态保留天数
     * @param stage 开放阶段（BRD B11）：1 占卜测评记录，2 加倾诉咨询，3 加社区，4 加会员。未开放的接口直接访问也返回 404
     * @param mockPayments 使用开发用模拟支付渠道（不扣款）。生产必须为 false，接入真实渠道前预约不开放购买
     * @param demoData 启动时写入演示用的服务者、档期、版主和社区帖子。只用于本地开发
     */
    @ConfigurationProperties(prefix = "app")
    public record AppProperties(boolean exposeDevCode, boolean requireReview, int tokenDays, int stage, boolean mockPayments, boolean demoData) {
        public AppProperties {
            if (tokenDays <= 0) tokenDays = 30;
            if (stage <= 0) stage = 1;
        }
    }
}
