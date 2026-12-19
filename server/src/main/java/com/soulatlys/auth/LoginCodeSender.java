package com.soulatlys.auth;

import com.soulatlys.config.AppConfig.AppProperties;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Component;

/**
 * 发送登录验证码。邮件服务尚未接入（M1 上线前要接，见 README「还没做」），
 * 目前只在开发环境把验证码写进日志，并通过接口返回给前端。
 */
@Component
public class LoginCodeSender {

    private static final Logger log = LoggerFactory.getLogger(LoginCodeSender.class);

    private final AppProperties props;

    public LoginCodeSender(AppProperties props) {
        this.props = props;
    }

    public void send(String email, String code) {
        if (props.exposeDevCode()) {
            log.info("[开发环境] 登录验证码 {}（邮件发送未接入）", code);
        } else {
            log.warn("邮件发送未接入，验证码没有发出。请在生产环境前接入邮件服务。");
        }
    }
}
