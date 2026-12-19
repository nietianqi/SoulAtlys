package com.soulatlys.talk;

/**
 * 支付渠道（PRD F08 首版支付方式：信用卡、网页版 Apple Pay、Google Pay）。
 * 真实渠道尚未接入；没有可用渠道时预约停止新售。开发环境用 {@link MockPaymentChannel}。
 * 渠道只保管支付资料，平台只存订单号和渠道凭证引用。单次预约只申请本次扣款，不建立续扣授权。
 */
public interface PaymentChannel {

    /** 发起扣款，返回前端下一步要打开的地址（真实渠道为收银台，模拟渠道为开发用页面） */
    String start(TalkStore.OrderRow order);

    /** 原路退款。返回 true 表示渠道确认退款成功 */
    boolean refund(TalkStore.OrderRow order, String refundNo, int amount);
}
