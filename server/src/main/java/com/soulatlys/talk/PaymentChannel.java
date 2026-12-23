package com.soulatlys.talk;

import com.soulatlys.content.Lang;
import java.time.LocalDateTime;

/**
 * 支付渠道（PRD F08 首版支付方式：信用卡、网页版 Apple Pay、Google Pay）。真实渠道是 {@link StripeChannel}，开发环境用
 * {@link MockPaymentChannel}；没有可用渠道时预约停止新售。换渠道只要换一个实现，退款、结算和打款都不用改。
 * 渠道只保管支付资料，平台只存订单号和渠道凭证编号。单次预约只申请本次扣款，不建立续扣授权。
 * 这里的方法都会访问外部服务，不能在数据库事务里调用。
 */
public interface PaymentChannel {

    /**
     * 要收的一笔钱。给渠道的只有这些，不含用户的邮箱、和谁谈、谈什么、是哪套测评。
     * title 是收款页和收据上的名称；page 是付完回到哪一页（带语言，不带域名）；booking 区分预约和单次解锁。
     */
    record Sale(String orderNo, int amount, String title, String page, Lang lang, LocalDateTime now, boolean booking) {}

    /** ref 是收款页编号；next 是前端下一步要打开的地址 */
    record Started(String ref, String next) {}

    /** OPEN 还可以付；PROCESSING 已提交、还没到账；CLOSED 已关闭，不会再扣款；UNKNOWN 渠道不支持查单 */
    enum State { OPEN, PROCESSING, PAID, CLOSED, UNKNOWN }

    /** next 只在 OPEN 时有；amount、currency 和 payRef 只在 PAID 时有 */
    record Look(State state, String next, int amount, String currency, String payRef) {
        public static Look of(State state) {
            return new Look(state, null, 0, null, null);
        }
    }

    enum RefundState { SUCCEEDED, PENDING, FAILED }

    record RefundLook(RefundState state, String ref) {}

    /** 存进订单，用来确认查单和退款找的是同一个渠道 */
    String name();

    /** 不访问外部服务的渠道，退款可以当场做完 */
    default boolean local() {
        return false;
    }

    /** 会真的扣款。测试密钥和模拟渠道都不会 */
    default boolean live() {
        return false;
    }

    /** 预约能不能新售。暂停新售时仍须继续查账和退款。单次解锁另有自己的开关 */
    default boolean salesEnabled() { return true; }

    Started start(Sale sale);

    /** 查单。以这里的结果为准，不相信通知里写的内容 */
    Look look(TalkStore.OrderRow order);

    /** 异常实收款只接受渠道已全退的证据。未知、部分退款和在途一律保持待核对。 */
    default boolean fullyRefunded(Look paid) { return false; }

    /** 关闭还没付的收款页并返回最后的状态。已经付过的返回 PAID */
    Look close(TalkStore.OrderRow order);

    /** 原路退款，同一个退款单号重复调用只退一次。渠道暂时没有响应时抛异常，稍后再试 */
    RefundLook refund(TalkStore.OrderRow order, TalkStore.RefundRow refund);
}
