package com.soulatlys.auth;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.doNothing;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.spy;

import com.soulatlys.common.ApiException;
import com.soulatlys.config.AppConfig.AppProperties;
import com.soulatlys.content.Lang;
import jakarta.mail.Message;
import jakarta.mail.internet.InternetAddress;
import jakarta.mail.internet.MimeMessage;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import tools.jackson.databind.json.JsonMapper;

/** 用 SMTP（如 Gmail）发登录验证码。 */
class LoginCodeSenderTest {

    private final JsonMapper json = JsonMapper.builder().build();
    private final AppProperties live = new AppProperties(false, true, 30, 3, false, false);

    @Test
    void theCodeGoesToTheRecipientInTheirLanguage() throws Exception {
        var smtp = spy(new JavaMailSenderImpl());
        doNothing().when(smtp).send(any(MimeMessage.class));
        var sender = new LoginCodeSender(live, json, "", "SoulAtlys <me@gmail.com>", smtp);
        assertThat(sender.configured()).isTrue();

        sender.send("friend@example.test", "123456", Lang.JA);

        var sent = ArgumentCaptor.forClass(MimeMessage.class);
        org.mockito.Mockito.verify(smtp).send(sent.capture());
        var m = sent.getValue();
        assertThat(m.getRecipients(Message.RecipientType.TO)).containsExactly(new InternetAddress("friend@example.test"));
        var from = (InternetAddress) m.getFrom()[0];
        assertThat(from.getAddress()).isEqualTo("me@gmail.com");
        assertThat(from.getPersonal()).isEqualTo("SoulAtlys");
        assertThat(m.getSubject()).isEqualTo("SoulAtlys 認証コード");
        assertThat((String) m.getContent()).contains("123456", "有効期限は10分間です");
    }

    @Test
    void aRejectedPasswordIsReportedAsNotSent() {
        var smtp = spy(new JavaMailSenderImpl());
        doThrow(new MailAuthenticationException("535")).when(smtp).send(any(MimeMessage.class));
        var sender = new LoginCodeSender(live, json, "", "me@gmail.com", smtp);
        assertThatThrownBy(() -> sender.send("friend@example.test", "123456", Lang.EN))
                .isInstanceOfSatisfying(ApiException.class, e -> assertThat(e.code()).isEqualTo("EMAIL_UNAVAILABLE"));
    }

    @Test
    void onlyTheAccountAndPasswordAreNeededForGmail() {
        assertThat(new LoginCodeSender(live, json, "", "", "smtp.gmail.com", 465, "me@gmail.com", "abcd efgh ijkl mnop").configured()).isTrue();
        assertThat(new LoginCodeSender(live, json, "", "", "smtp.gmail.com", 465, "me@gmail.com", "").configured()).isFalse();
        assertThat(new LoginCodeSender(live, json, "", "", "smtp.gmail.com", 465, "", "").configured()).isFalse();
    }

    @Test
    void theConnectionIsAlwaysEncrypted() {
        var direct = LoginCodeSender.smtp("smtp.gmail.com", 465, "me@gmail.com", "abcd efgh ijkl mnop");
        assertThat(direct.getPassword()).isEqualTo("abcdefghijklmnop");
        assertThat(direct.getJavaMailProperties()).containsEntry("mail.smtp.ssl.enable", "true");

        var upgraded = LoginCodeSender.smtp("smtp.example.test", 587, "me", "with space");
        assertThat(upgraded.getPassword()).isEqualTo("with space");
        assertThat(upgraded.getJavaMailProperties()).containsEntry("mail.smtp.starttls.required", "true");
    }
}
