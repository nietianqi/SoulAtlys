package com.soulatlys.notify;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.contains;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.doThrow;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.timeout;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.LoginCodeSender;
import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/** 用户自己约的提醒、帖子的第一条回应、预约和候补、给客服的危机和久等提醒会真的寄出，别的通知不寄。 */
class ReminderMailTest {

    private final LoginCodeSender sender = mock(LoginCodeSender.class);
    private final ReminderMail mail = new ReminderMail(sender, "https://site.example");

    @Test
    void theReminderGoesOutInTheAccountLanguageWithALink() {
        when(sender.ready()).thenReturn(true);
        assertThat(mail.send(user("ja"), "MATTER_FOLLOWUP", Map.of(), "/ask/7")).isTrue();
        verify(sender, timeout(3000)).deliver(eq("friend@example.test"), eq(ReminderMail.letter(Lang.JA, "MATTER_FOLLOWUP", Map.of()).subject()), contains("https://site.example/ja/ask/7"));
    }

    @Test
    void otherKindsAndUnconfiguredMailAreNotSent() {
        assertThat(mail.send(user("ja"), "MATTER_FOLLOWUP", Map.of(), "/ask/7")).isFalse();
        when(sender.ready()).thenReturn(true);
        assertThat(mail.send(user("ja"), "PAYMENT_FAILED", Map.of(), "/talk")).isFalse();
        verify(sender, never()).deliver(any(), any(), any());
    }

    @Test
    void nothingIsSentWhenTheTransactionRollsBackAndAFailureStaysHere() {
        when(sender.ready()).thenReturn(true);
        doThrow(new ApiException(org.springframework.http.HttpStatus.SERVICE_UNAVAILABLE, "EMAIL_UNAVAILABLE", "x")).when(sender).deliver(anyString(), anyString(), anyString());
        TransactionSynchronizationManager.initSynchronization();
        try {
            assertThat(mail.send(user("en"), "REVIEW_REMINDER", Map.of(), "/journal/3")).isTrue();
            verify(sender, never()).deliver(any(), any(), any());
            TransactionSynchronizationManager.getSynchronizations().forEach(TransactionSynchronization::afterCommit);
        } finally {
            TransactionSynchronizationManager.clearSynchronization();
        }
        verify(sender, timeout(3000)).deliver(eq("friend@example.test"), anyString(), contains("/en/journal/3"));
    }

    @Test
    void everyLanguageHasItsOwnTextAndWithoutAnAddressThereIsNoLink() {
        var plain = new ReminderMail(sender, "");
        var at = Map.of("at", "2026-12-26T10:00:00Z", "code", "B-SECRET", "kind", "COUNSELOR");
        for (String kind : List.of("MATTER_FOLLOWUP", "TALK_FOLLOWUP", "BOOKING_CONFIRMED", "BOOKING_REMINDER", "BOOKING_RESCHEDULED", "BOOKING_CANCELLED",
                "WAITLIST_OPEN", "WORK_BOOKING_CONFIRMED", "WORK_BOOKING_REMINDER", "WORK_BOOKING_RESCHEDULED", "WORK_BOOKING_CANCELLED", "OPS_SAFETY_ALERT",
                "COMMUNITY_REPLY", "OPS_COMMUNITY_ALERT", "OPS_NO_REPLY", "FINANCE_ALERT", "PROVIDER_APPROVED", "PROVIDER_RETURNED")) {
            var texts = new java.util.HashSet<String>();
            for (Lang lang : Lang.values()) {
                var letter = ReminderMail.letter(lang, kind, at);
                assertThat(letter.subject()).isNotBlank();
                String text = plain.text(letter, lang, "/ask/7");
                assertThat(text).doesNotContain("/ask/", "B-SECRET", "COUNSELOR");
                // 预约和候补写东京时间，回顾、社区和给客服的提醒不写时间
                assertThat(text.contains("19:00")).as(kind + lang).isEqualTo(kind.contains("BOOKING") || kind.equals("WAITLIST_OPEN"));
                texts.add(text);
            }
            assertThat(texts).hasSize(Lang.values().length);
        }
    }

    @Test
    void theTimeIsWrittenTheWayEachLanguageDoes() {
        var at = Map.of("at", "2026-12-26T10:00:00Z");
        assertThat(ReminderMail.letter(Lang.ZH_HANS, "BOOKING_REMINDER", at).body()).contains("12月26日（周六）19:00（东京时间）");
        assertThat(ReminderMail.letter(Lang.EN, "BOOKING_REMINDER", at).body()).contains("Sat, Dec 26, 19:00 (Tokyo time)");
        assertThat(ReminderMail.letter(Lang.JA, "BOOKING_REMINDER", at).body()).contains("12月26日(土) 19:00（日本時間）");
        assertThat(ReminderMail.letter(Lang.KO, "BOOKING_REMINDER", at).body()).contains("12월 26일 (토) 19:00 (도쿄 시간)");
    }

    private static AppUser user(String locale) {
        var user = mock(AppUser.class);
        when(user.isActive()).thenReturn(true);
        when(user.getLocale()).thenReturn(locale);
        when(user.getEmail()).thenReturn("friend@example.test");
        return user;
    }
}
