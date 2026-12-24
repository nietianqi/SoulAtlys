package com.soulatlys.talk;

import static org.assertj.core.api.Assertions.*;
import com.soulatlys.auth.*;
import com.soulatlys.common.*;
import java.util.*;
import java.time.temporal.ChronoUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class OperationsFlowTest {
    @Autowired ProviderApplications apps;
    @Autowired FinanceController finance;
    @Autowired AppUserRepository users;
    @Autowired Times times;
    @Autowired TalkStore store;
    @Autowired BookingService bookings;
    @Autowired PaymentService payments;
    @Autowired ProviderService providers;

    private Viewer account(String role) {
        var a=new AppUser(UUID.randomUUID()+"@test.example","tester","ja",times.nowUtc());
        a.setRoles(role);
        return new Viewer(users.save(a).getId(),null);
    }
    private ProviderApplications.Form form(int revision) {
        return new ProviderApplications.Form("LISTENER","测试",List.of("ja"),List.of("TEXT"),List.of("LOVE"),
                "ja","紹介","範囲",null,null,revision);
    }
    private long approved(Viewer v, Viewer staff) {
        var a=apps.submit(v,form(0));
        var r=new ProviderApplications.Review(a.revision(),true,null,null,null,times.today(),times.today().plusDays(5),false);
        assertThatThrownBy(()->apps.review(v,a.id(),r)).isInstanceOf(ApiException.class);
        apps.review(staff,a.id(),r);
        assertThatThrownBy(()->apps.review(staff,a.id(),r)).isInstanceOf(ApiException.class);
        return store.providerOfUser(v.userId()).orElseThrow().id();
    }

    @Test
    void liveBookingsRequireExplicitApprovalEvenWithCredentials() {
        assertThat(new StripeChannel(null,"sk_live_dummy","https://example.invalid").salesEnabled()).isFalse();
        assertThat(new StripeChannel(null,"sk_test_dummy","http://localhost:3100").salesEnabled()).isTrue();
    }

    @Test
    void payoutsNeverMixSimulatedTestAndLiveSales() {
        assertThat(new StripeChannel(null,"sk_test_dummy","http://localhost:3100").name())
                .isNotEqualTo(new StripeChannel(null,"sk_live_dummy","https://example.invalid").name());
        var f=account("FINANCE");
        long p=approved(account(""),account("SUPPORT"));
        var b=completed(p);
        var o=store.paidOrder(b.id()).orElseThrow();
        finance.decide(f,b.code(),new FinanceController.Decision("RELEASE",o.orderNo(),null,null,"verified"));
        var transfer=new FinanceController.Transfer(List.of(b.code()),p,FinanceController.period(b),1400,times.today(),"receipt");
        store.db.sql("update payment_order set channel='STRIPE_T' where id=:i").param("i",o.id()).update();
        assertThat(finance.desk(f).lines()).noneMatch(line->line.code().equals(b.code()));
        assertThatThrownBy(()->finance.payout(f,transfer)).isInstanceOf(ApiException.class);
    }

    @Test
    void disputesBlockPayoutUntilSeparateReviewAndRelease() {
        var f=account("FINANCE");
        var b=completed(approved(account(""),account("SUPPORT")));
        var o=store.paidOrder(b.id()).orElseThrow();
        payments.disputed(o.channelPay());
        var release=new FinanceController.Decision("RELEASE",o.orderNo(),null,null,"review");
        var resolved=new FinanceController.Decision("RESOLVED",o.orderNo(),null,null,"verified");
        assertThatThrownBy(()->finance.decide(f,b.code(),release)).isInstanceOf(ApiException.class);
        assertThatThrownBy(()->finance.decide(f,b.code(),resolved)).isInstanceOf(ApiException.class);
        finance.decide(f,b.code(),new FinanceController.Decision("DISPUTE_WON",o.orderNo(),null,null,"receipt"));
        finance.decide(f,b.code(),resolved);
        assertThat(store.requireBooking(b.code()).settlement()).isEqualTo("FROZEN");
        finance.decide(f,b.code(),release);
        assertThat(store.requireBooking(b.code()).settlement()).isEqualTo("READY");
    }

    @Test
    void onlyFailedRefundCanBeRetried() throws Exception {
        var f=account("FINANCE");
        var b=completed(approved(account(""),account("SUPPORT")));
        var o=store.paidOrder(b.id()).orElseThrow();
        String ref="f"+o.orderNo();
        store.db.sql("insert into refund(refund_no,order_id,amount,reason,status,created_at) values(:r,:i,500,'SHORTFALL','FAILED',:t)")
                .param("r",ref).param("i",o.id()).param("t",times.nowUtc()).update();
        var retry=new FinanceController.Decision("RETRY",o.orderNo(),ref,0,"verified");
        finance.decide(f,b.code(),retry);
        assertThatThrownBy(()->finance.decide(f,b.code(),retry)).isInstanceOf(ApiException.class);
        for (int i=0;i<100 && store.order(o.id()).orElseThrow().refunded()==0;i++) Thread.sleep(50);
        assertThat(store.order(o.id()).orElseThrow().refunded()).isEqualTo(500);
        assertThat(store.refund(ref).orElseThrow().generation()).isEqualTo(1);
    }

    @Test
    void reviewIsVersionedAndTrainingIsRequired() {
        var staff=account("SUPPORT");
        var v=account("");
        var a=apps.submit(v,form(0));
        assertThat(apps.queue(staff)).contains(a);
        assertThatThrownBy(()->apps.queue(account("FINANCE"))).isInstanceOf(ApiException.class);
        var invalid=new ProviderApplications.Review(1,true,null,null,null,null,null,false);
        assertThatThrownBy(()->apps.review(staff,a.id(),invalid)).isInstanceOf(ApiException.class);
        apps.review(staff,a.id(),new ProviderApplications.Review(1,false,"TRAINING",null,null,null,null,false));
        assertThat(apps.mine(v).orElseThrow().reason()).isEqualTo("TRAINING");
        assertThatThrownBy(()->apps.submit(v,form(0))).isInstanceOf(ApiException.class);
        assertThat(apps.submit(v,form(1)).revision()).isEqualTo(2);
        assertThatThrownBy(()->apps.review(staff,a.id(),invalid)).isInstanceOf(ApiException.class);
    }

    @Test
    void supervisionAndPayoutUseCurrentState() {
        var staff=account("SUPPORT");
        long p=approved(account(""),staff);
        var renewal=new ProviderApplications.Renewal(times.today().plusDays(5),times.today().plusDays(20));
        apps.renew(staff,p,renewal);
        assertThatThrownBy(()->apps.renew(staff,p,renewal)).isInstanceOf(ApiException.class);
        assertThat(apps.supervision(staff)).anyMatch(s->s.id()==p && renewal.due().equals(s.due()));
        var f=account("FINANCE");
        assertThatThrownBy(()->finance.desk(staff)).isInstanceOf(ApiException.class);
        var b=completed(p);
        var transfer=new FinanceController.Transfer(List.of(b.code()),p,FinanceController.period(b),1400,times.today(),"test");
        assertThatThrownBy(()->finance.payout(f,transfer)).isInstanceOf(ApiException.class);
        var o=store.paidOrder(b.id()).orElseThrow();
        var release=new FinanceController.Decision("RELEASE",o.orderNo(),null,null,"verified");
        finance.decide(f,b.code(),release);
        assertThatThrownBy(()->finance.payout(f,new FinanceController.Transfer(transfer.codes(),p,transfer.period(),1,times.today(),"test")))
                .isInstanceOf(ApiException.class);
        long id=finance.payout(f,transfer);
        assertThatThrownBy(()->finance.payout(f,transfer)).isInstanceOf(ApiException.class);
        assertThat(finance.desk(f).payouts()).anyMatch(row->row.id()==id && row.amount()==1400);
        finance.cancel(f,id,new FinanceController.VoidRequest("bank reversal"));
        assertThatThrownBy(()->finance.cancel(f,id,new FinanceController.VoidRequest("again"))).isInstanceOf(ApiException.class);
        assertThat(finance.desk(f).lines()).anyMatch(l->l.code().equals(b.code()) && l.settlement().equals("READY"));
    }

    private List<String> told(Viewer v) {
        return store.db.sql("select kind from notification where user_id=:u order by id").param("u",v.userId()).query(String.class).list();
    }

    @Test
    void applicantHearsTheResultAndMayWithdrawUntilApproved() {
        var v=account(""); var staff=account("SUPPORT");
        assertThatThrownBy(()->apps.withdraw(v)).isInstanceOf(ApiException.class);
        var a=apps.submit(v,form(0));
        apps.review(staff,a.id(),new ProviderApplications.Review(1,false,"PROFILE",null,null,null,null,false));
        assertThat(told(v)).containsExactly("PROVIDER_RETURNED");
        apps.withdraw(v);
        assertThat(apps.mine(v)).isEmpty();
        // 撤回后可以重新申请，之前打开的审核页不能再处理旧的那份
        approved(v,staff);
        assertThatThrownBy(()->apps.review(staff,a.id(),new ProviderApplications.Review(1,false,"PROFILE",null,null,null,null,false)))
                .isInstanceOf(ApiException.class);
        assertThat(told(v)).containsExactly("PROVIDER_RETURNED","PROVIDER_APPROVED");
        assertThatThrownBy(()->apps.withdraw(v)).isInstanceOf(ApiException.class);
    }

    @Test
    void expiredCounselorCanBeRenewedAfterTheNewCertificateIsChecked() {
        var v=account(""); var staff=account("SUPPORT");
        var today=times.today();
        var a=apps.submit(v,new ProviderApplications.Form("COUNSELOR","测试",List.of("ja"),List.of("VIDEO"),List.of("LOVE"),
                "ja","紹介","範囲","公認心理師","発行元",0));
        apps.review(staff,a.id(),new ProviderApplications.Review(1,true,null,today.minusYears(1),today,null,null,true));
        long p=store.providerOfUser(v.userId()).orElseThrow().id();
        assertThat(store.requireProvider(p).certifiedReply()).isTrue();
        var past=today.minusDays(1);
        store.db.sql("update provider set expires_on=:d where id=:p").param("d",past).param("p",p).update();
        assertThat(store.requireProvider(p).sellable(today)).isFalse();
        assertThat(apps.supervision(staff)).anyMatch(s->s.id()==p && s.kind().equals("COUNSELOR") && past.equals(s.due()));
        var due=today.plusYears(5);
        assertThatThrownBy(()->apps.renew(v,p,new ProviderApplications.Renewal(past,due))).isInstanceOf(ApiException.class);
        assertThatThrownBy(()->apps.renew(staff,p,new ProviderApplications.Renewal(past,today.plusYears(11)))).isInstanceOf(ApiException.class);
        assertThatThrownBy(()->apps.renew(staff,p,new ProviderApplications.Renewal(today,due))).isInstanceOf(ApiException.class);
        apps.renew(staff,p,new ProviderApplications.Renewal(past,due));
        var now=store.requireProvider(p);
        assertThat(now.sellable(today)).isTrue();
        assertThat(now.verifiedOn()).isEqualTo(today);
        // 社区答疑单独开关，资质和接预约都不受影响；本人不能给自己开
        assertThatThrownBy(()->apps.certify(v,p,new ProviderApplications.Switch(false))).isInstanceOf(ApiException.class);
        apps.certify(staff,p,new ProviderApplications.Switch(false));
        assertThat(apps.certified(staff)).filteredOn(c->c.id()==p).singleElement()
                .satisfies(c->{ assertThat(c.community()).isFalse(); assertThat(c.qualified()).isTrue(); assertThat(c.bookable()).isTrue(); });
        assertThatThrownBy(()->apps.certify(staff,p,new ProviderApplications.Switch(false))).isInstanceOf(ApiException.class);
        assertThat(store.db.sql("select count(*) from supervision_log where provider_id=:p").param("p",p).query(Long.class).single()).isOne();
    }

    @Autowired WorkService work;

    @Test
    void withdrawnSlotCanBePublishedAgainAndQualificationAppliesOnServiceDay() {
        var listener = account("");
        long provider = approved(listener,account("SUPPORT"));
        var start = times.nowUtc().truncatedTo(ChronoUnit.HOURS).plusDays(3);
        var starts = List.of(Times.iso(start));
        assertThat(providers.publish(provider,List.of(start.plusDays(7))).created()).isZero();
        assertThat(work.publish(listener,starts).created()).isOne();
        long slot = work.slots(listener).getFirst().id();
        work.removeSlot(listener,slot);
        assertThat(work.publish(listener,starts).created()).isOne();
        assertThat(work.slots(listener)).hasSize(1);
        assertThat(work.slots(listener).getFirst().id()).isEqualTo(slot);
        var client=account("");
        var req=new BookingService.LockRequest(slot,"ja","TEXT","LOVE","DIRECT");
        var b=bookings.lock(client,req);
        store.db.sql("update provider set supervision_due=:today where id=:p")
                .param("today",times.today()).param("p",provider).update();
        assertThatThrownBy(()->bookings.pay(client,b.code(),"CARD")).isInstanceOf(ApiException.class);
        assertThatThrownBy(()->bookings.lock(client,req)).isInstanceOf(ApiException.class);
        assertThat(store.ordersOfBooking(store.requireBooking(b.code()).id())).isEmpty();
    }

    @Test
    void pausedSalesLeaveWaitlistUntouched() {
        var channels = new org.springframework.beans.factory.support.StaticListableBeanFactory();
        channels.addBean("paused",new StripeChannel(null,"sk_live_dummy","https://example.invalid"));
        var db=org.mockito.Mockito.mock(TalkStore.class);
        new WaitlistService(db,times,null,null,channels.getBeanProvider(PaymentChannel.class)).onSlotFreed(7L);
        org.mockito.Mockito.verifyNoInteractions(db);
    }

    private TalkStore.BookingRow completed(long p) {
        var v=account("");
        providers.publish(p,List.of(times.nowUtc().truncatedTo(ChronoUnit.HOURS).plusDays(3)));
        long slot=store.db.sql("select id from service_slot where provider_id=:p").param("p",p).query(Long.class).single();
        var b=bookings.lock(v,new BookingService.LockRequest(slot,"ja","TEXT","LOVE","DIRECT"));
        var o=bookings.pay(v,b.code(),"CARD");
        payments.onNotice(new PaymentService.Notice(o.orderNo(),o.orderNo(),PaymentService.Result.SUCCEEDED,2000,"JPY","pi_"+o.orderNo(),false));
        store.db.sql("update booking set starts_at=:t,status='COMPLETED',settlement='FROZEN' where code=:b")
                .param("t",times.nowUtc().minusDays(1)).param("b",b.code()).update();
        return store.requireBooking(b.code());
    }

    @Test
    void failedRefundNeedsEvidenceBeforeRelease() {
        var f=account("FINANCE");
        var b=completed(approved(account(""),account("SUPPORT")));
        var o=store.paidOrder(b.id()).orElseThrow();
        String ref="r"+o.orderNo();
        store.db.sql("insert into refund(refund_no,order_id,amount,reason,status,created_at) values(:r,:i,500,'SHORTFALL','FAILED',:t)")
                .param("r",ref).param("i",o.id()).param("t",times.nowUtc()).update();
        store.db.sql("update payment_order set escalated=true where id=:i").param("i",o.id()).update();
        var release=new FinanceController.Decision("RELEASE",o.orderNo(),null,null,"verified");
        var offline=new FinanceController.Decision("OFFLINE",o.orderNo(),ref,0,"bank receipt");
        assertThatThrownBy(()->finance.decide(f,b.code(),release)).isInstanceOf(ApiException.class);
        finance.decide(f,b.code(),offline);
        assertThatThrownBy(()->finance.decide(f,b.code(),offline)).isInstanceOf(ApiException.class);
        finance.decide(f,b.code(),new FinanceController.Decision("RESOLVED",o.orderNo(),null,null,"verified"));
        finance.decide(f,b.code(),release);
        assertThat(store.requireBooking(b.code()).providerAmount()).isEqualTo(1050);
        assertThat(store.order(o.orderNo()).orElseThrow().refunded()).isEqualTo(500);
    }
}
