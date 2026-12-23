package com.soulatlys;

import static org.assertj.core.api.Assertions.assertThat;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.AppUserRepository;
import com.soulatlys.auth.Viewer;
import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import com.soulatlys.talk.BookingService;
import com.soulatlys.talk.BookingService.LockRequest;
import com.soulatlys.talk.NoShowService;
import com.soulatlys.talk.PaymentService;
import com.soulatlys.talk.PaymentService.Notice;
import com.soulatlys.talk.PaymentService.Result;
import com.soulatlys.talk.ProviderService;
import com.soulatlys.talk.ProviderService.NewProvider;
import com.soulatlys.talk.RoomService;
import com.soulatlys.talk.ServiceRules.Kind;
import com.soulatlys.talk.ServiceRules.Mode;
import com.soulatlys.talk.SessionClock;
import com.soulatlys.talk.TalkStore;
import java.time.Duration;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.function.Consumer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.simple.JdbcClient;

/**
 * 倾诉与咨询的预约、支付、改期、会谈和结算，对照 PRD F08–F11 的验收用例。
 * 时间用可拨动的测试时钟，定时任务由测试直接调用。
 */
@SpringBootTest
@Import(TestClock.Config.class)
class ServicesFlowTest {

    @Autowired TestClock clock;
    @Autowired Times times;
    @Autowired AppUserRepository users;
    @Autowired ProviderService providers;
    @Autowired BookingService bookings;
    @Autowired PaymentService payments;
    @Autowired SessionClock jobs;
    @Autowired RoomService rooms;
    @Autowired NoShowService noShows;
    @Autowired TalkStore store;
    @Autowired JdbcClient db;

    private record Prov(long id, Viewer viewer) {}

    @BeforeEach
    void freeze() {
        clock.freeze();
    }

    @AfterEach
    void reset() {
        clock.reset();
    }

    @Autowired com.soulatlys.talk.WaitlistService waits;

    @Test
    void modeAndDirectionMustMatchEvenForOldProfiles() {
        var p = provider(Kind.COUNSELOR);
        long id = slot(p, base());
        var a = user();
        assertThat(providers.detail(p.id(), com.soulatlys.content.Lang.ZH_HANS).card().modes()).containsExactly("VIDEO");
        assertThat(err(() -> bookings.lock(a, req(id, "TEXT")))).isEqualTo("MODE_REQUIRED");
        assertThat(err(() -> bookings.lock(a, new LockRequest(id, "ja", "VIDEO", "WORK", "DIRECT")))).isEqualTo("DIRECTION_INVALID");
        assertThat(providers.matches("COUNSELOR", "zh-Hans", "LOVE", null, null, "VIDEO", null).availability()).isEqualTo("AVAILABLE");
    }

    @Test
    void waitlistRespectsModeDeduplicatesAndStopsOnBooking() {
        var p = provider(Kind.LISTENER);
        var a = user();
        var d = Times.tokyoDate(base());
        var entry = waits.join(a, "LISTENER", "zh-Hans", "LOVE", "TEXT", null, d, d.plusDays(1));
        assertThat(waits.join(a, "LISTENER", "zh-Hans", "LOVE", "TEXT", null, d, d.plusDays(1)).id()).isEqualTo(entry.id());
        db.sql("update provider set modes = 'VOICE' where id = :p").param("p", p.id()).update();
        slot(p, base());
        assertThat(waits.mine(a).getFirst().status()).isEqualTo("WAITING");
        db.sql("update provider set modes = 'TEXT' where id = :p").param("p", p.id()).update();
        var available = slot(p, base().plusHours(2));
        assertThat(waits.mine(a).getFirst().status()).isEqualTo("NOTIFIED");
        book(a, available, "TEXT");
        assertThat(waits.mine(a)).isEmpty();
    }

    @Test
    void excludedProviderDoesNotTriggerWaitlist() {
        var p = provider(Kind.LISTENER);
        var a = user();
        var d = Times.tokyoDate(base());
        waits.join(a, "LISTENER", "zh-Hans", "LOVE", null, p.id(), d, d);
        slot(p, base());
        assertThat(waits.mine(a).getFirst().status()).isEqualTo("WAITING");
        slot(provider(Kind.LISTENER), base());
        assertThat(waits.mine(a).getFirst().status()).isEqualTo("NOTIFIED");
    }

    @Test
    void changesInvalidateSharesAndStaleRequestsStayClosed() {
        var p = provider(Kind.COUNSELOR);
        var a = user();
        var code = book(a, slot(p, base()), "VIDEO");
        var next = slot(p, base().plusHours(2));
        bookings.share(a, code, "一件事", 0);
        assertThat(err(() -> bookings.share(user(), code, "其他", 1))).isEqualTo("BOOKING_NOT_FOUND");
        assertThat(err(() -> bookings.feedback(a, code, "GOOD"))).isEqualTo("REVIEW_CLOSED");
        assertThat(bookings.reschedule(a, code, next).shareText()).isNull();
        assertThat(err(() -> bookings.share(a, code, "过时的授权", 1))).isEqualTo("SHARE_CHANGED");
        bookings.share(a, code, "重新确认", 2);
        assertThat(bookings.revokeShare(a, code, 3).shareText()).isNull();
        assertThat(bookings.revokeShare(a, code, 3).shareVersion()).isEqualTo(4);
        bookings.share(a, code, "最新授权", 4);
        assertThat(err(() -> bookings.revokeShare(a, code, 3))).isEqualTo("SHARE_CHANGED");
        assertThat(bookings.get(a, code).shareText()).isEqualTo("最新授权");
        assertThat(err(() -> bookings.share(a, code, "旧请求", 2))).isEqualTo("SHARE_CHANGED");
    }

    // ---------- 支付与锁定 ----------

    @Test
    void onlyOneUserCanLockASlotAndDuplicateNoticesPayOnce() {
        var p = provider(Kind.COUNSELOR);
        long slot = slot(p, base());
        var a = user();
        var b = user();
        var locked = bookings.lock(a, req(slot, "VIDEO"));
        assertThat(locked.status()).isEqualTo("LOCKED");
        assertThat(locked.price()).isEqualTo(5500);
        // T09-1：同一时段只能有一人锁定
        assertThat(err(() -> bookings.lock(b, req(slot, "VIDEO")))).isEqualTo("SLOT_TAKEN");

        var pay = bookings.pay(a, locked.code(), "CARD");
        assertThat(err(() -> bookings.pay(a, locked.code(), "CARD"))).isEqualTo("PAYMENT_PENDING");
        // T08-1：同一通知重复到达，或渠道换了编号再发一次成功，都只记一次支付
        var notice = new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, 5500, "JPY");
        payments.onNotice(notice);
        payments.onNotice(notice);
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, 5500, "JPY"));

        var booking = bookings.get(a, locked.code());
        assertThat(booking.status()).isEqualTo("BOOKED");
        assertThat(count("select count(*) from payment_order where booking_id = (select id from booking where code = '"
                + locked.code() + "') and status = 'PAID'")).isEqualTo(1);
        assertThat(store.order(pay.orderNo()).orElseThrow().refunded()).isZero();
        assertThat(store.slot(slot).orElseThrow().status()).isEqualTo("BOOKED");
    }

    @Test
    void paymentThatArrivesAfterTheLockIsRefundedOnce() {
        var p = provider(Kind.COUNSELOR);
        long slot = slot(p, base());
        var a = user();
        var b = user();
        var locked = bookings.lock(a, req(slot, "VIDEO"));
        var pay = bookings.pay(a, locked.code(), "APPLE_PAY");

        // 锁 10 分钟到期，时段释放给别人
        clock.advance(Duration.ofMinutes(11));
        jobs.tick();
        var other = bookings.lock(b, req(slot, "VIDEO"));
        assertThat(other.status()).isEqualTo("LOCKED");

        // T09-2：迟到的成功通知不出票，原路全额退款；T09-4：重放不再退
        var late = new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, 5500, "JPY");
        payments.onNotice(late);
        payments.onNotice(late);
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, 5500, "JPY"));

        assertThat(store.booking(locked.code()).orElseThrow().status()).isEqualTo("LOCK_EXPIRED");
        var order = store.order(pay.orderNo()).orElseThrow();
        assertThat(order.status()).isEqualTo("PAID");
        assertThat(order.refunded()).isEqualTo(5500);
        assertThat(count("select count(*) from refund where order_id = " + order.id())).isEqualTo(1);
        assertThat(store.booking(other.code()).orElseThrow().status()).isEqualTo("LOCKED");
    }

    @Test
    void failedPaymentCanBeRetriedWhileTheLockHolds() {
        var p = provider(Kind.LISTENER);
        long slot = slot(p, base());
        var a = user();
        var locked = bookings.lock(a, req(slot, "TEXT"));
        var first = bookings.pay(a, locked.code(), "CARD");
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), first.orderNo(), Result.FAILED, 2000, "JPY"));
        assertThat(store.booking(locked.code()).orElseThrow().status()).isEqualTo("LOCKED");
        var second = bookings.pay(a, locked.code(), "GOOGLE_PAY");
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), second.orderNo(), Result.SUCCEEDED, 2000, "JPY"));
        assertThat(bookings.get(a, locked.code()).status()).isEqualTo("BOOKED");
        assertThat(bookings.get(a, locked.code()).price()).isEqualTo(2000);
    }

    private void notifyPayment(String order, Result result) {
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), order, result, 2000, "JPY"));
    }

    @Test
    void priorFailureCannotUnlockANewPaymentAttempt() {
        var buyer = user();
        var code = bookings.lock(buyer, req(slot(provider(Kind.LISTENER), base()), "TEXT")).code();
        var first = bookings.pay(buyer, code, "CARD").orderNo();
        notifyPayment(first, Result.FAILED);
        var second = bookings.pay(buyer, code, "GOOGLE_PAY").orderNo();
        notifyPayment(first, Result.FAILED);
        assertThat(bookings.get(buyer, code).status()).isEqualTo("CONFIRMING");
        assertThat(err(() -> bookings.pay(buyer, code, "CARD"))).isEqualTo("PAYMENT_PENDING");
        notifyPayment(second, Result.SUCCEEDED);
        assertThat(bookings.get(buyer, code).order().orderNo()).isEqualTo(second);
    }

    @Test
    void supersededSuccessIsRefundedWithoutTakingTheNewLock() {
        var buyer = user();
        var code = bookings.lock(buyer, req(slot(provider(Kind.LISTENER), base()), "TEXT")).code();
        var first = bookings.pay(buyer, code, "CARD").orderNo();
        notifyPayment(first, Result.FAILED);
        var second = bookings.pay(buyer, code, "GOOGLE_PAY").orderNo();
        notifyPayment(first, Result.SUCCEEDED);
        notifyPayment(first, Result.SUCCEEDED);
        assertThat(store.order(first).orElseThrow().refunded()).isEqualTo(2000);
        assertThat(bookings.get(buyer, code).status()).isEqualTo("CONFIRMING");
        assertThat(bookings.get(buyer, code).order().orderNo()).isEqualTo(second);
        notifyPayment(second, Result.SUCCEEDED);
        assertThat(bookings.get(buyer, code).order().refunded()).isZero();
        assertThat(bookings.cancel(buyer, code).order().refunded()).isEqualTo(2000);
        assertThat(store.order(second).orElseThrow().refunded()).isEqualTo(2000);
    }

    @Test
    void delayedOldSuccessCannotReplaceTheDisplayedPaidOrder() {
        var buyer = user();
        var code = bookings.lock(buyer, req(slot(provider(Kind.LISTENER), base()), "TEXT")).code();
        var old = bookings.pay(buyer, code, "CARD").orderNo();
        notifyPayment(old, Result.FAILED);
        var current = bookings.pay(buyer, code, "APPLE_PAY").orderNo();
        notifyPayment(current, Result.SUCCEEDED);
        notifyPayment(old, Result.SUCCEEDED);
        assertThat(bookings.get(buyer, code).order().orderNo()).isEqualTo(current);
        assertThat(store.order(old).orElseThrow().refunded()).isEqualTo(2000);
        assertThat(bookings.cancel(buyer, code).order().refunded()).isEqualTo(2000);
    }

    @Test
    void cannotSellAfterTheSessionHasStarted() {
        var buyer = user();
        var start = base();
        long id = slot(provider(Kind.LISTENER), start);
        moveTo(start.minusMinutes(2));
        var locked = bookings.lock(buyer, req(id, "TEXT"));
        var order = bookings.pay(buyer, locked.code(), "CARD");
        moveTo(start);
        notifyPayment(order.orderNo(), Result.SUCCEEDED);
        assertThat(bookings.get(buyer, locked.code()).status()).isEqualTo("LOCK_EXPIRED");
        assertThat(store.order(order.orderNo()).orElseThrow().refunded()).isEqualTo(2000);
        assertThat(providers.detail(store.booking(locked.code()).orElseThrow().providerId(),
                com.soulatlys.content.Lang.ZH_HANS).slots()).isEmpty();
    }

    @Test
    void successfulRescheduleDoesNotNotifyOwnerAboutTheReleasedSlot() {
        var buyer = user();
        var other = user();
        var p = provider(Kind.LISTENER);
        var code = book(buyer, slot(p, base()), "TEXT");
        long later = slot(p, base().plusHours(1));
        var d = Times.tokyoDate(base());
        for (var v : List.of(buyer, other)) waits.join(v, "LISTENER", "zh-Hans", "LOVE", "TEXT", null, d, d.plusDays(1));
        bookings.reschedule(buyer, code, later);
        assertThat(waits.mine(buyer)).isEmpty();
        assertThat(waits.mine(other).getFirst().status()).isEqualTo("NOTIFIED");
        assertThat(count("select count(*) from notification where user_id = " + buyer.userId() + " and kind = 'WAITLIST_OPEN'")).isZero();
    }

    // ---------- 取消与改期 ----------

    @Test
    void cancellingExactly24HoursBeforeRefundsInFull() {
        var p = provider(Kind.COUNSELOR);
        var start = base();
        long slot = slot(p, start);
        var a = user();
        String code = book(a, slot, "VIDEO");
        moveTo(start.minusHours(24));
        var options = bookings.changeOptions(a, code);
        assertThat(options.window()).isEqualTo("EARLY");
        assertThat(options.canCancel()).isTrue();
        assertThat(options.refund()).isEqualTo(5500);
        // T10-1
        assertThat(bookings.cancel(a, code).status()).isEqualTo("CANCELLED");
        assertThat(store.paidOrder(store.booking(code).orElseThrow().id()).orElseThrow().refunded()).isEqualTo(5500);
        assertThat(store.slot(slot).orElseThrow().status()).isEqualTo("OPEN");
    }

    @Test
    void lessThan24HoursAllowsOneRescheduleAndAFailedOneKeepsTheOriginal() {
        var p = provider(Kind.COUNSELOR);
        var start = base();
        long original = slot(p, start);
        long taken = slot(p, start.minusHours(2));
        long earlier = slot(p, start.minusHours(4));
        long another = slot(p, start.minusHours(6));
        var a = user();
        var b = user();
        String code = book(a, original, "VIDEO");
        book(b, taken, "VIDEO");

        moveTo(start.minusMinutes(23 * 60 + 59));
        var options = bookings.changeOptions(a, code);
        assertThat(options.window()).isEqualTo("LATE");
        assertThat(options.canCancel()).isFalse();
        assertThat(options.canReschedule()).isTrue();
        assertThat(options.reschedulesLeft()).isEqualTo(1);
        assertThat(err(() -> bookings.cancel(a, code))).isEqualTo("CANCEL_NOT_ALLOWED");

        // T10-2：新时段已被占时改期失败，原预约和原时段不变，也不占用改期次数
        assertThat(err(() -> bookings.reschedule(a, code, taken))).isEqualTo("SLOT_TAKEN");
        var kept = store.booking(code).orElseThrow();
        assertThat(kept.slotId()).isEqualTo(original);
        assertThat(kept.reschedulesUsed()).isZero();
        assertThat(store.slot(original).orElseThrow().status()).isEqualTo("BOOKED");

        var moved = bookings.reschedule(a, code, earlier);
        assertThat(moved.reschedulesUsed()).isEqualTo(1);
        assertThat(store.slot(original).orElseThrow().status()).isEqualTo("OPEN");
        assertThat(store.slot(earlier).orElseThrow().status()).isEqualTo("BOOKED");
        // 不足 24 小时只能改一次
        assertThat(err(() -> bookings.reschedule(a, code, another))).isEqualTo("RESCHEDULE_USED");
    }

    // ---------- 会谈与结算 ----------

    @Test
    void lateUserIsRefundedForUnservedMinutes() {
        var p = provider(Kind.COUNSELOR);
        var start = base();
        var a = user();
        String code = book(a, slot(p, start), "VIDEO");
        var end = start.plusMinutes(50);
        // T10-4：咨询师提前 5 分钟在等候区，用户迟到 8 分钟，按原计划结束
        run(start.minusMinutes(5), end, now -> {
            rooms.heartbeat(p.viewer(), code);
            if (!now.isBefore(start.plusMinutes(8))) rooms.heartbeat(a, code);
        });
        jobs.tick();
        var b = store.booking(code).orElseThrow();
        assertThat(b.status()).isEqualTo("COMPLETED");
        assertThat(b.effectiveMinutes()).isEqualTo(42);
        assertThat(bookings.feedback(a, code, "GOOD").fit()).isEqualTo("GOOD");
        assertThat(bookings.feedback(a, code, "MISMATCH").fit()).isEqualTo("MISMATCH");
        assertThat(err(() -> bookings.feedback(p.viewer(), code, "GOOD"))).isEqualTo("BOOKING_NOT_FOUND");
        assertThat(store.paidOrder(b.id()).orElseThrow().refunded()).isEqualTo(880);
        assertThat(b.providerAmount()).isEqualTo(3696);
        assertThat(b.platformAmount()).isEqualTo(924);
        assertThat(b.settlement()).isEqualTo("READY");
    }

    @Test
    void textSessionExcludesTheSlowFirstReplyAndHidesMessagesFromTheListenerAfterwards() {
        var p = provider(Kind.LISTENER);
        var start = base();
        var a = user();
        String code = book(a, slot(p, start), "TEXT");

        // T03-3：分享一句话，倾听师只看到这句话；撤回后立即不可见
        bookings.share(a, code, "最近和伴侣总是吵架", 0);
        assertThat(rooms.view(p.viewer(), code).share()).isEqualTo("最近和伴侣总是吵架");
        bookings.revokeShare(a, code, 1);
        assertThat(rooms.view(p.viewer(), code).share()).isNull();

        // T10-9：倾听师第 6 分钟才首次回复，有效 19 分钟，退 480 日元
        var end = start.plusMinutes(25);
        Map<Long, String[]> script = Map.of(
                30L, new String[] {"U", "你好，我想聊聊最近的事"},
                360L, new String[] {"P", "你好，我在，慢慢说"},
                480L, new String[] {"U", "就是和他总为小事吵"},
                540L, new String[] {"P", "听起来你很累"},
                1200L, new String[] {"U", "是的"},
                1260L, new String[] {"P", "谢谢你愿意说出来"});
        run(start.minusMinutes(2), end, now -> {
            rooms.heartbeat(a, code);
            rooms.heartbeat(p.viewer(), code);
            var line = script.get(Duration.between(start, now).toSeconds());
            if (line != null) rooms.send("U".equals(line[0]) ? a : p.viewer(), code, line[1]);
        });
        jobs.tick();
        var b = store.booking(code).orElseThrow();
        assertThat(b.effectiveMinutes()).isEqualTo(19);
        assertThat(store.paidOrder(b.id()).orElseThrow().refunded()).isEqualTo(480);
        assertThat(b.providerAmount()).isEqualTo(1064);
        assertThat(b.platformAmount()).isEqualTo(456);

        // T10-3：结束后倾听师看不到聊天记录，用户自己仍可查看
        var providerView = rooms.view(p.viewer(), code);
        assertThat(providerView.messagesClosed()).isTrue();
        assertThat(providerView.messages()).isEmpty();
        assertThat(rooms.view(a, code).messages()).hasSize(6);
        // 陌生人当作不存在
        assertThat(err(() -> rooms.view(user(), code))).isEqualTo("BOOKING_NOT_FOUND");
    }

    @Test
    void absentUserIsNotRefundedAfterReview() {
        var p = provider(Kind.COUNSELOR);
        var start = base();
        var a = user();
        String code = book(a, slot(p, start), "VIDEO");
        run(start.minusMinutes(5), start.plusMinutes(10), now -> rooms.heartbeat(p.viewer(), code));
        jobs.tick();
        var review = store.booking(code).orElseThrow();
        assertThat(review.status()).isEqualTo("NO_SHOW_REVIEW");
        assertThat(review.absentParty()).isEqualTo("USER");
        assertThat(noShows.pending()).extracting(NoShowService.Pending::code).contains(code);

        // T10-7：核实为用户缺席，不退款，咨询师按 80% 结算
        noShows.resolve(code, NoShowService.Finding.USER_ABSENT);
        var b = store.booking(code).orElseThrow();
        assertThat(b.status()).isEqualTo("COMPLETED");
        assertThat(store.paidOrder(b.id()).orElseThrow().refunded()).isZero();
        assertThat(b.providerAmount()).isEqualTo(4400);
        assertThat(b.platformAmount()).isEqualTo(1100);
    }

    @Test
    void unresolvedRefundDoesNotBecomeReadyRevenue() {
        var p = provider(Kind.LISTENER);
        var start = base();
        var buyer = user();
        var code = book(buyer, slot(p, start), "TEXT");
        moveTo(start.plusMinutes(10));
        jobs.tick();
        var order = store.paidOrder(store.requireBooking(code).id()).orElseThrow();
        db.sql("""
                insert into refund (refund_no, order_id, amount, reason, status, created_at)
                values (:n, :id, 2000, 'PROVIDER_ABSENT', 'FAILED', :now)
                """).param("id", order.id()).param("n", "F" + order.id()).param("now", times.nowUtc()).update();
        noShows.resolve(code, NoShowService.Finding.PROVIDER_ABSENT);
        var b = store.requireBooking(code);
        assertThat(b.settlement()).isEqualTo("FROZEN");
        assertThat(b.providerAmount()).isZero();
        assertThat(b.platformAmount()).isZero();
        assertThat(store.order(order.orderNo()).orElseThrow().escalated()).isTrue();
        assertThat(count("select count(*) from refund where order_id = " + order.id())).isEqualTo(1);
    }

    @Test
    void absentProviderMeansAFullRefund() {
        var p = provider(Kind.LISTENER);
        var start = base();
        var a = user();
        String code = book(a, slot(p, start), "TEXT");
        run(start.minusMinutes(1), start.plusMinutes(10), now -> rooms.heartbeat(a, code));
        jobs.tick();
        assertThat(store.booking(code).orElseThrow().absentParty()).isEqualTo("PROVIDER");
        noShows.resolve(code, NoShowService.Finding.PROVIDER_ABSENT);
        var b = store.booking(code).orElseThrow();
        assertThat(store.paidOrder(b.id()).orElseThrow().refunded()).isEqualTo(2000);
        assertThat(b.providerAmount()).isZero();
        assertThat(b.platformAmount()).isZero();
    }

    // ---------- 谈完以后：谈过的人、只等这一位、回来看看、危机提醒 ----------

    @Autowired com.soulatlys.talk.PeopleService people;
    @Autowired com.soulatlys.talk.FollowUpService followUps;
    @Autowired com.soulatlys.ops.OpsController ops;

    /** 双方全程在场谈完一场文字倾诉 */
    private String talk(Viewer a, Prov p, LocalDateTime start) {
        String code = book(a, slot(p, start), "TEXT");
        run(start.minusMinutes(1), start.plusMinutes(25), now -> {
            rooms.heartbeat(a, code);
            rooms.heartbeat(p.viewer(), code);
            long s = Duration.between(start, now).toSeconds();
            if (s >= 0 && s % 60 == 0) rooms.send(s % 120 == 0 ? a : p.viewer(), code, "在说话");
        });
        jobs.tick();
        assertThat(store.booking(code).orElseThrow().status()).isEqualTo("COMPLETED");
        return code;
    }

    @Test
    void someoneYouTalkedWithCanBeBookedAgainTheSameWay() {
        var p = provider(Kind.LISTENER);
        var a = user();
        var start = base();
        String cancelled = book(a, slot(p, start.plusDays(2)), "TEXT");
        bookings.cancel(a, cancelled);
        // 只预约过、没谈成的不算
        assertThat(people.mine(a)).isEmpty();
        String code = talk(a, p, start);

        var met = people.mine(a).getFirst();
        assertThat(met.card().id()).isEqualTo(p.id());
        assertThat(met.times()).isEqualTo(1);
        assertThat(List.of(met.lang(), met.mode(), met.direction())).containsExactly("zh-Hans", "TEXT", "LOVE");
        assertThat(met.next()).isNull();
        // 刚才取消放出来的时段现在能直接约
        long free = met.slots().getFirst().id();
        var again = bookings.lock(a, new LockRequest(free, met.lang(), met.mode(), met.direction(), "RETURN"));
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), bookings.pay(a, again.code(), "CARD").orderNo(), Result.SUCCEEDED, again.price(), "JPY"));
        assertThat(people.mine(a).getFirst().next().code()).isEqualTo(again.code());
        assertThat(people.mine(a).getFirst().slots()).isEmpty();
        assertThat(people.mine(user())).isEmpty();

        // 对方不再提供上次的方式：不给直接约的时段，要到主页重新选
        slot(p, start.plusDays(4));
        db.sql("update provider set modes = 'VOICE' where id = :p").param("p", p.id()).update();
        assertThat(people.mine(a).getFirst().slots()).isEmpty();
        assertThat(people.mine(a).getFirst().card().nextSlot()).isNotNull();
        // 觉得不太适合的不再列出来，改了评价又会回来
        bookings.feedback(a, code, "MISMATCH");
        assertThat(people.mine(a)).isEmpty();
        bookings.feedback(a, code, "NEUTRAL");
        assertThat(people.mine(a)).hasSize(1);
    }

    @Test
    void waitingForOnePersonIgnoresEveryoneElse() {
        var p = provider(Kind.LISTENER);
        var other = provider(Kind.LISTENER);
        var a = user();
        var start = base();
        var d = Times.tokyoDate(start);
        long waiting = waits.joinFor(a, p.id(), "zh-Hans", "TEXT").id();
        clock.advance(Duration.ofDays(1));
        assertThat(waits.joinFor(a, p.id(), "zh-Hans", "TEXT").id()).isEqualTo(waiting);
        assertThat(err(() -> waits.joinFor(a, p.id(), "ko", "TEXT"))).isEqualTo("LANG_REQUIRED");
        assertThat(err(() -> waits.joinFor(a, p.id(), "zh-Hans", "VIDEO"))).isEqualTo("MODE_REQUIRED");

        // 别人放出时段、和别人约成，都不影响
        book(a, slot(other, start), "TEXT");
        assertThat(waits.mine(a)).singleElement().satisfies(e -> {
            assertThat(e.status()).isEqualTo("WAITING");
            assertThat(e.providerName()).isEqualTo("测试倾听师");
        });
        // 同时按条件等着的，同一个时段只通知一次
        waits.join(a, "LISTENER", "zh-Hans", null, null, null, d, d.plusDays(3));
        slot(p, start.plusHours(3));
        assertThat(waits.mine(a)).extracting(com.soulatlys.talk.WaitlistService.Entry::status).containsOnly("NOTIFIED");
        assertThat(notified(a, "WAITLIST_OPEN")).isEqualTo(1);
    }

    @Test
    void theAgreedFollowUpIsAskedOnceInTheEvening() {
        var p = provider(Kind.LISTENER);
        var a = user();
        var start = base();
        String later = book(a, slot(p, start.plusDays(6)), "TEXT");
        assertThat(err(() -> followUps.ask(a, later, 3, false))).isEqualTo("REVIEW_CLOSED");
        String code = talk(a, p, start);
        assertThat(bookings.get(a, code).followUp()).isNull();
        assertThat(err(() -> followUps.ask(user(), code, 3, false))).isEqualTo("BOOKING_NOT_FOUND");
        assertThat(err(() -> followUps.ask(p.viewer(), code, 3, false))).isEqualTo("BOOKING_NOT_FOUND");
        assertThat(err(() -> followUps.ask(a, code, 0, false))).isEqualTo("ASK_DAYS_INVALID");
        assertThat(err(() -> followUps.ask(a, code, 31, false))).isEqualTo("ASK_DAYS_INVALID");

        followUps.ask(a, code, 3, true);
        var day = times.today().plusDays(3);
        assertThat(bookings.get(a, code).followUp().askOn()).isEqualTo(day.toString());
        assertThat(followUps.due(a)).isNull();
        moveTo(Times.tokyoStartUtc(day).plusHours(18));
        jobs.tick();
        assertThat(notified(a, "TALK_FOLLOWUP")).isZero();
        assertThat(followUps.due(a).code()).isEqualTo(code);
        moveTo(Times.tokyoStartUtc(day).plusHours(19).plusMinutes(1));
        jobs.tick();
        jobs.tick();
        assertThat(notified(a, "TALK_FOLLOWUP")).isEqualTo(1);
        assertThat(notified(p.viewer(), "TALK_FOLLOWUP")).isZero();

        followUps.answer(a, code, com.soulatlys.talk.FollowUpService.Outcome.SAME, 7, false);
        assertThat(followUps.due(a)).isNull();
        assertThat(bookings.get(a, code).followUp().askOn()).isEqualTo(day.plusDays(7).toString());
        // “过去了”就不再约
        followUps.answer(a, code, com.soulatlys.talk.FollowUpService.Outcome.OVER, 7, true);
        var done = bookings.get(a, code).followUp();
        assertThat(done.askOn()).isNull();
        assertThat(done.outcome()).isEqualTo(com.soulatlys.talk.FollowUpService.Outcome.OVER);
        assertThat(followUps.due(new Viewer(null, "guest-device"))).isNull();
    }

    @Test
    void aCrisisSignalReachesSupportStaffUntilSomeoneHandlesIt() {
        var staff = user();
        var u = users.findById(staff.userId()).orElseThrow();
        u.setRoles("MODERATOR,SUPPORT");
        users.save(u);
        var p = provider(Kind.LISTENER);
        var a = user();
        var start = base();
        String code = book(a, slot(p, start), "TEXT");
        moveTo(start.plusMinutes(1));
        assertThat(rooms.send(a, code, "最近真的不想活了").crisis()).isTrue();
        assertThat(rooms.send(a, code, "真的不想活了").crisis()).isTrue();
        // 同一场没处理完之前只通知一次，服务者和用户自己不收
        assertThat(notified(staff, "OPS_SAFETY_ALERT")).isEqualTo(1);
        assertThat(notified(a, "OPS_SAFETY_ALERT") + notified(p.viewer(), "OPS_SAFETY_ALERT")).isZero();
        var alert = ops.alerts(staff).stream().filter(x -> x.code().equals(code)).findFirst().orElseThrow();
        assertThat(alert.count()).isEqualTo(2);
        assertThat(alert.live()).isTrue();
        assertThat(err(() -> ops.alerts(a))).isEqualTo("FORBIDDEN");
        var handled = new com.soulatlys.ops.OpsController.Handled(com.soulatlys.talk.SafetyAlertService.Result.FOLLOWED, alert.lastId());
        assertThat(err(() -> ops.handled(p.viewer(), code, handled))).isEqualTo("FORBIDDEN");

        // 点下处理之前又来了一条：那一条还留着
        rooms.send(a, code, "我想死");
        ops.handled(staff, code, handled);
        assertThat(ops.alerts(staff).stream().filter(x -> x.code().equals(code)).findFirst().orElseThrow().count()).isEqualTo(1);
        assertThat(err(() -> ops.handled(staff, code, handled))).isEqualTo("ALERT_HANDLED");
        assertThat(db.sql("select count(*) from safety_alert where handled_by = :u").param("u", staff.userId()).query(Long.class).single()).isEqualTo(2);
    }

    private long notified(Viewer v, String kind) {
        return db.sql("select count(*) from notification where user_id = :u and kind = :k").param("u", v.userId()).param("k", kind)
                .query(Long.class).single();
    }

    @Test
    void searchShowsOnlySellableProvidersInTheSessionLanguage() {
        var p = provider(Kind.LISTENER);
        slot(p, base());
        var found = providers.search("LISTENER", "zh-Hans", null, null, null);
        assertThat(found).extracting(ProviderService.ProviderCard::id).contains(p.id());
        assertThat(providers.search("LISTENER", "ko", null, null, null)).extracting(ProviderService.ProviderCard::id).doesNotContain(p.id());
        // 督导过期的倾听师不能售卖
        db.sql("update provider set supervision_due = :d where id = :id").param("d", times.today().minusDays(1)).param("id", p.id()).update();
        assertThat(providers.search("LISTENER", "zh-Hans", null, null, null)).extracting(ProviderService.ProviderCard::id).doesNotContain(p.id());
    }

    // ---------- 工具 ----------

    private LocalDateTime base() {
        return times.nowUtc().truncatedTo(ChronoUnit.HOURS).plusDays(3);
    }

    private void moveTo(LocalDateTime utc) {
        clock.advance(Duration.between(times.nowUtc(), utc));
    }

    /** 从 from 到 to（不含）每 15 秒执行一次，模拟会谈室心跳 */
    private void run(LocalDateTime from, LocalDateTime to, Consumer<LocalDateTime> step) {
        moveTo(from);
        while (times.nowUtc().isBefore(to)) {
            step.accept(times.nowUtc());
            clock.advance(Duration.ofSeconds(15));
        }
    }

    private Viewer user() {
        var u = users.save(new AppUser("u" + UUID.randomUUID().toString().substring(0, 8) + "@test.example", "test", "zh-Hans", times.nowUtc()));
        return new Viewer(u.getId(), null);
    }

    private Prov provider(Kind kind) {
        var v = user();
        var today = times.today();
        long id = kind == Kind.COUNSELOR
                ? providers.create(new NewProvider(v.userId(), kind, "测试咨询师", List.of("zh-Hans", "ja"), List.of(Mode.VIDEO, Mode.TEXT),
                        List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), "公認心理師", "登録機関", today.minusYears(1), null, null, null, true))
                : providers.create(new NewProvider(v.userId(), kind, "测试倾听师", List.of("zh-Hans"), List.of(Mode.TEXT, Mode.VOICE),
                        List.of("LOVE"), Map.of("zh-Hans", "简介"), Map.of(), null, null, null, null, today.minusMonths(1), today.plusMonths(1), false));
        return new Prov(id, v);
    }

    private long slot(Prov p, LocalDateTime start) {
        assertThat(providers.publish(p.id(), List.of(start)).created()).isEqualTo(1);
        return db.sql("select id from service_slot where provider_id = :p and starts_at = :s").param("p", p.id()).param("s", start)
                .query(Long.class).single();
    }

    private static LockRequest req(long slot, String mode) {
        return new LockRequest(slot, "zh-Hans", mode, "LOVE", "DIRECT");
    }

    private String book(Viewer v, long slot, String mode) {
        var locked = bookings.lock(v, req(slot, mode));
        var pay = bookings.pay(v, locked.code(), "CARD");
        payments.onNotice(new Notice("evt-" + UUID.randomUUID(), pay.orderNo(), Result.SUCCEEDED, locked.price(), "JPY"));
        assertThat(bookings.get(v, locked.code()).status()).isEqualTo("BOOKED");
        return locked.code();
    }

    private long count(String sql) {
        return db.sql(sql).query(Long.class).single();
    }

    static String err(Runnable action) {
        try {
            action.run();
        } catch (ApiException e) {
            return e.code();
        }
        throw new AssertionError("应当返回业务错误");
    }
}
