package com.soulatlys.notify;

import com.soulatlys.auth.AppUser;
import com.soulatlys.auth.LoginCodeSender;
import com.soulatlys.common.Times;
import com.soulatlys.content.Lang;
import jakarta.annotation.PreDestroy;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ArrayBlockingQueue;
import java.util.concurrent.RejectedExecutionException;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/**
 * 真的会寄出的提醒邮件：用户自己约好的回顾、帖子的第一条回应（发帖时选了才寄）、预约的成功、临近、改期、取消和候补有位，
 * 以及给值班客服的危机提醒和久等提醒。邮件里只写时间，不写和谁谈、谈什么、记了什么、发了什么，内容要登录后看。
 * 事务提交后在单独的线程里寄，邮件服务慢或发不出去都不影响站内提醒，也不重试。
 */
@Component
public class ReminderMail {

    private static final Logger log = LoggerFactory.getLogger(ReminderMail.class);

    /** 一封信的标题和第一段；reason 说明为什么收到 */
    record Letter(String subject, String body, String reason) {}

    private final LoginCodeSender mail;
    private final String origin;
    private final ThreadPoolExecutor worker = new ThreadPoolExecutor(1, 1, 0, TimeUnit.SECONDS, new ArrayBlockingQueue<>(2000),
            Thread.ofPlatform().name("reminder-mail").daemon().factory());

    public ReminderMail(LoginCodeSender mail, @Value("${AUTH_WEB_ORIGIN:}") String origin) {
        this.mail = mail;
        this.origin = origin;
    }

    /** 返回 false 表示这类通知不寄邮件，或者邮件还没配置 */
    boolean send(AppUser user, String kind, Map<String, String> params, String link) {
        var lang = Lang.fromTag(user.getLocale()).orElse(Lang.DEFAULT);
        var letter = letter(lang, kind, params);
        if (letter == null || !user.isActive() || !mail.ready()) return false;
        String email = user.getEmail(), subject = letter.subject(), text = text(letter, lang, link);
        Runnable job = () -> {
            try {
                worker.execute(() -> {
                    try {
                        mail.deliver(email, subject, text);
                    } catch (RuntimeException e) {
                        // 原因已经由 LoginCodeSender 记过，这里不写收件人
                        log.warn("提醒邮件没有寄出，站内提醒不受影响");
                    }
                });
            } catch (RejectedExecutionException e) {
                log.warn("等待寄出的提醒邮件太多，这一封没有寄");
            }
        };
        if (!TransactionSynchronizationManager.isSynchronizationActive()) job.run();
        else TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                job.run();
            }
        });
        return true;
    }

    String text(Letter letter, Lang lang, String link) {
        String url = origin.isBlank() || link == null ? "" : "\n\n" + origin + "/" + lang.tag() + link;
        return letter.body() + url + "\n\n" + letter.reason();
    }

    /** 不寄邮件的种类返回 null */
    static Letter letter(Lang lang, String kind, Map<String, String> params) {
        String at = params.containsKey("at") ? when(lang, params.get("at")) : "";
        return switch (lang) {
            case ZH_HANS -> {
                String booked = "这封邮件只写时间，其他内容登录后才能看到。";
                String own = "没有进展也没关系，不想看可以不理会。这封邮件是你自己约的，需要登录后才能看到内容。";
                yield switch (kind) {
                    case "PLAN_DAY" -> new Letter("心屿 · 今天的一小步", "七天计划里，下一件小事已经可以做了，几分钟就够。", own);
                    case "PLAN_RETEST" -> new Letter("心屿 · 你约好再测一次的日子", "你做完七天计划时，约好今天再测一次。想比较的话，现在可以做。", own);
                    case "MATTER_FOLLOWUP", "REVIEW_REMINDER" -> new Letter("心屿 · 你约好回来看看的一件事", "你之前记下了一件事，约好今天回来看看。后来怎么样了？", own);
                    case "TALK_FOLLOWUP" -> new Letter("心屿 · 你约好回来看看的一件事", "你约好今天回来看看。那件事后来怎么样了？", own);
                    case "BOOKING_CONFIRMED" -> new Letter("心屿 · 预约成功", "你的预约已经确认：" + at + "。\n开始前 10 分钟可以进入。改期或取消也在下面的页面办理。", booked);
                    case "BOOKING_REMINDER" -> new Letter("心屿 · 预约提醒", "你的预约在 " + at + " 开始，提前 10 分钟可以进入。", booked);
                    case "BOOKING_RESCHEDULED" -> new Letter("心屿 · 预约已改期", "你的预约已经改到 " + at + "。", booked);
                    case "BOOKING_CANCELLED" -> new Letter("心屿 · 预约已取消", "原定 " + at + " 的预约已经取消，款项会原路退回。", booked);
                    case "WAITLIST_OPEN" -> new Letter("心屿 · 你在等的空档有了", "有新的时段可以约：" + at + "。\n先到先得，我们没有替你预约。", booked);
                    case "WORK_BOOKING_CONFIRMED" -> new Letter("心屿 · 新预约", at + " 有一个新预约，请在工作台查看。", booked);
                    case "WORK_BOOKING_REMINDER" -> new Letter("心屿 · 会谈提醒", "你有一场会谈在 " + at + " 开始，请提前 10 分钟进入会谈室。", booked);
                    case "WORK_BOOKING_RESCHEDULED" -> new Letter("心屿 · 预约已改期", "一个预约改到了 " + at + "，请在工作台查看。", booked);
                    case "WORK_BOOKING_CANCELLED" -> new Letter("心屿 · 预约已取消", "原定 " + at + " 的一个预约已经取消。", booked);
                    case "FINANCE_ALERT" -> new Letter("SoulAtlys · Finance", "财务有待核对的订单，请到运营后台处理。", "SoulAtlys · FINANCE");
                    case "OPS_SAFETY_ALERT" -> new Letter("心屿 · 请尽快处理一条危机提醒", "一场会谈里出现了危机信号，请现在到运营后台处理。", "你的账号是值班客服，所以收到这封邮件。");
                    case "COMMUNITY_REPLY" -> new Letter("心屿 · 有人回应你了", "你在社区写下的话，有人回应了。", "你选了收到第一条回应时发邮件，之后的回应只在站内提醒。邮件里不写帖子和回应的内容。");
                    case "OPS_COMMUNITY_ALERT" -> new Letter("心屿 · 请尽快处理一条危机提醒", "社区里有内容出现了危机信号，请现在到运营后台处理。", "你的账号是值班客服，所以收到这封邮件。");
                    case "PROVIDER_APPROVED" -> new Letter("心屿 · 入驻申请已通过", "你的入驻申请已经通过。现在可以到工作台发布可约的时段。", "你提交过入驻申请，所以收到这封邮件。");
                    case "PROVIDER_RETURNED" -> new Letter("心屿 · 入驻申请需要补充", "你的入驻申请需要补充资料。请到工作台查看原因，修改后可以再次提交。", "你提交过入驻申请，所以收到这封邮件。");
                    case "OPS_NO_REPLY" -> new Letter("心屿 · 社区里有人等了 12 小时", "有内容超过 12 小时还没有人回应，请到运营后台看看。", "你的账号是值班客服，所以收到这封邮件。");
                    default -> null;
                };
            }
            case EN -> {
                String booked = "This email only shows the time. Sign in to see anything else.";
                String own = "No progress is fine, and you can ignore this. We sent it because you set this reminder. Sign in to see what you wrote.";
                yield switch (kind) {
                    case "PLAN_DAY" -> new Letter("SoulAtlys: today's small step", "The next small thing in your seven-day plan is ready. A few minutes is enough.", own);
                    case "PLAN_RETEST" -> new Letter("SoulAtlys: the day you planned to retake it", "When you finished your seven-day plan, you asked to take the assessment again today. It is ready if you want to compare.", own);
                    case "MATTER_FOLLOWUP", "REVIEW_REMINDER" -> new Letter("SoulAtlys: you asked us to check in", "You wrote something down and asked us to check in today. How did it go?", own);
                    case "TALK_FOLLOWUP" -> new Letter("SoulAtlys: you asked us to check in", "You asked us to check in today. How have things been since?",
                            "No progress is fine, and you can ignore this. We sent it because you set this reminder.");
                    case "BOOKING_CONFIRMED" -> new Letter("SoulAtlys: booking confirmed", "Your booking is confirmed for " + at + ".\nYou can enter 10 minutes early. Use the page below to reschedule or cancel.", booked);
                    case "BOOKING_REMINDER" -> new Letter("SoulAtlys: booking reminder", "Your booking starts at " + at + ". You can enter 10 minutes early.", booked);
                    case "BOOKING_RESCHEDULED" -> new Letter("SoulAtlys: booking moved", "Your booking has moved to " + at + ".", booked);
                    case "BOOKING_CANCELLED" -> new Letter("SoulAtlys: booking cancelled", "Your booking for " + at + " is cancelled. The payment will be refunded to the original method.", booked);
                    case "WAITLIST_OPEN" -> new Letter("SoulAtlys: a time has opened up", "A new time is available: " + at + ".\nIt goes to whoever books first. We have not booked it for you.", booked);
                    case "WORK_BOOKING_CONFIRMED" -> new Letter("SoulAtlys: new booking", "You have a new booking at " + at + ". See your workspace for details.", booked);
                    case "WORK_BOOKING_REMINDER" -> new Letter("SoulAtlys: session reminder", "You have a session at " + at + ". Please enter the room 10 minutes early.", booked);
                    case "WORK_BOOKING_RESCHEDULED" -> new Letter("SoulAtlys: booking moved", "A booking has moved to " + at + ". See your workspace for details.", booked);
                    case "WORK_BOOKING_CANCELLED" -> new Letter("SoulAtlys: booking cancelled", "A booking for " + at + " has been cancelled.", booked);
                    case "FINANCE_ALERT" -> new Letter("SoulAtlys · Finance", "Please review flagged payments in Operations.", "SoulAtlys · FINANCE");
                    case "OPS_SAFETY_ALERT" -> new Letter("SoulAtlys: a crisis alert needs you now", "A session has raised a crisis signal. Please open the operations page now.", "You received this because your account is on support duty.");
                    case "COMMUNITY_REPLY" -> new Letter("SoulAtlys: someone replied to you", "Someone has replied to what you wrote in the community.",
                            "You asked for an email when the first reply arrives. Later replies only show up on the site. We never put your post or the reply in an email.");
                    case "OPS_COMMUNITY_ALERT" -> new Letter("SoulAtlys: a crisis alert needs you now", "Something written in the community has raised a crisis signal. Please open the operations page now.", "You received this because your account is on support duty.");
                    case "PROVIDER_APPROVED" -> new Letter("SoulAtlys: your application is approved", "Your provider application has been approved. You can now publish your available times in your workspace.", "You received this because you applied to become a provider.");
                    case "PROVIDER_RETURNED" -> new Letter("SoulAtlys: your application needs changes", "Your provider application needs a few changes. See the reason in your workspace, then edit and submit it again.", "You received this because you applied to become a provider.");
                    case "OPS_NO_REPLY" -> new Letter("SoulAtlys: someone has waited 12 hours for a reply", "Something in the community has gone more than 12 hours without a reply. Please take a look from the operations page.", "You received this because your account is on support duty.");
                    default -> null;
                };
            }
            case JA -> {
                String booked = "このメールには日時だけを記載しています。そのほかの内容はログイン後にご覧ください。";
                String own = "変わりがなくても大丈夫です。気が向かなければそのままで構いません。ご自身で設定したお知らせで、内容はログイン後に見られます。";
                yield switch (kind) {
                    case "PLAN_DAY" -> new Letter("SoulAtlys 今日の小さな一歩", "7日間のプランで、次の小さなことができるようになりました。数分で大丈夫です。", own);
                    case "PLAN_RETEST" -> new Letter("SoulAtlys もう一度受けるお約束の日", "7日間のプランを終えたとき、今日もう一度受けるお約束をしました。比べてみたいときは、今受けられます。", own);
                    case "MATTER_FOLLOWUP", "REVIEW_REMINDER" -> new Letter("SoulAtlys お約束のふりかえり", "以前書きとめたことを、今日ふりかえるお約束でした。その後いかがですか。", own);
                    case "TALK_FOLLOWUP" -> new Letter("SoulAtlys お約束のふりかえり", "今日ふりかえるお約束でした。あのことは、その後いかがですか。", own);
                    case "BOOKING_CONFIRMED" -> new Letter("SoulAtlys ご予約を確定しました", "ご予約は " + at + " です。\n開始10分前から入室できます。変更やキャンセルも下のページで行えます。", booked);
                    case "BOOKING_REMINDER" -> new Letter("SoulAtlys ご予約のお知らせ", "ご予約は " + at + " に始まります。10分前から入室できます。", booked);
                    case "BOOKING_RESCHEDULED" -> new Letter("SoulAtlys ご予約を変更しました", "ご予約を " + at + " に変更しました。", booked);
                    case "BOOKING_CANCELLED" -> new Letter("SoulAtlys ご予約をキャンセルしました", at + " のご予約をキャンセルしました。お支払い分は元の方法で返金します。", booked);
                    case "WAITLIST_OPEN" -> new Letter("SoulAtlys お待ちの空きが出ました", "新しい時間が予約できます：" + at + "。\n先着順です。自動では予約されません。", booked);
                    case "WORK_BOOKING_CONFIRMED" -> new Letter("SoulAtlys 新しい予約", at + " に新しい予約が入りました。ワークスペースでご確認ください。", booked);
                    case "WORK_BOOKING_REMINDER" -> new Letter("SoulAtlys セッションのお知らせ", at + " にセッションが始まります。10分前に入室してください。", booked);
                    case "WORK_BOOKING_RESCHEDULED" -> new Letter("SoulAtlys 予約の変更", "予約が " + at + " に変更されました。ワークスペースでご確認ください。", booked);
                    case "WORK_BOOKING_CANCELLED" -> new Letter("SoulAtlys 予約のキャンセル", at + " の予約が1件キャンセルされました。", booked);
                    case "FINANCE_ALERT" -> new Letter("SoulAtlys · Finance", "管理画面で要確認の決済をご確認ください。", "SoulAtlys · FINANCE");
                    case "OPS_SAFETY_ALERT" -> new Letter("SoulAtlys 至急ご対応ください：危機のお知らせ", "セッション中に危機のサインがありました。今すぐ運営管理をご確認ください。", "当番のサポート担当アカウントにお送りしています。");
                    case "COMMUNITY_REPLY" -> new Letter("SoulAtlys 返信が届きました", "コミュニティに書かれたことに、返信が届きました。", "最初の返信をメールで受け取る設定になっているため、お送りしました。2件目からはサイト内でのみお知らせします。投稿や返信の内容はメールに書きません。");
                    case "OPS_COMMUNITY_ALERT" -> new Letter("SoulAtlys 至急ご対応ください：危機のお知らせ", "コミュニティの書き込みに危機のサインがありました。今すぐ運営管理をご確認ください。", "当番のサポート担当アカウントにお送りしています。");
                    case "PROVIDER_APPROVED" -> new Letter("SoulAtlys 登録申請が承認されました", "提供者の登録申請が承認されました。ワークスペースで予約可能な時間を公開できます。", "提供者の登録を申請された方にお送りしています。");
                    case "PROVIDER_RETURNED" -> new Letter("SoulAtlys 登録申請の補足をお願いします", "登録申請に補足が必要です。ワークスペースで理由を確認し、修正のうえ再度送信してください。", "提供者の登録を申請された方にお送りしています。");
                    case "OPS_NO_REPLY" -> new Letter("SoulAtlys 12時間以上返信のない投稿があります", "コミュニティに、12時間以上返信のついていない投稿があります。運営管理をご確認ください。", "当番のサポート担当アカウントにお送りしています。");
                    default -> null;
                };
            }
            case KO -> {
                String booked = "이 메일에는 시간만 적혀 있어요. 다른 내용은 로그인 후 볼 수 있습니다.";
                String own = "달라진 게 없어도 괜찮아요. 내키지 않으면 넘기셔도 됩니다. 직접 설정한 알림이며, 내용은 로그인 후 볼 수 있어요.";
                yield switch (kind) {
                    case "PLAN_DAY" -> new Letter("SoulAtlys 오늘의 작은 한 걸음", "7일 계획의 다음 작은 일을 할 수 있어요. 몇 분이면 충분해요.", own);
                    case "PLAN_RETEST" -> new Letter("SoulAtlys 다시 해 보기로 한 날이에요", "7일 계획을 마칠 때 오늘 다시 해 보기로 했어요. 비교해 보고 싶다면 지금 할 수 있어요.", own);
                    case "MATTER_FOLLOWUP", "REVIEW_REMINDER" -> new Letter("SoulAtlys 다시 보기로 한 일이 있어요", "전에 적어 둔 일을 오늘 다시 보기로 하셨어요. 그 뒤로 어떠셨나요?", own);
                    case "TALK_FOLLOWUP" -> new Letter("SoulAtlys 다시 보기로 한 일이 있어요", "오늘 다시 보기로 하셨어요. 그 일은 그 뒤로 어떠셨나요?", own);
                    case "BOOKING_CONFIRMED" -> new Letter("SoulAtlys 예약이 확정되었어요", "예약 시간은 " + at + "입니다.\n시작 10분 전부터 들어갈 수 있어요. 변경이나 취소도 아래 페이지에서 할 수 있습니다.", booked);
                    case "BOOKING_REMINDER" -> new Letter("SoulAtlys 예약 알림", "예약이 " + at + "에 시작해요. 10분 전부터 들어갈 수 있습니다.", booked);
                    case "BOOKING_RESCHEDULED" -> new Letter("SoulAtlys 예약이 변경되었어요", "예약이 " + at + "(으)로 변경되었습니다.", booked);
                    case "BOOKING_CANCELLED" -> new Letter("SoulAtlys 예약이 취소되었어요", at + " 예약이 취소되었습니다. 결제 금액은 원래 수단으로 환불됩니다.", booked);
                    case "WAITLIST_OPEN" -> new Letter("SoulAtlys 기다리던 시간이 생겼어요", "새로 예약할 수 있는 시간: " + at + "\n선착순이며, 자동으로 예약되지는 않습니다.", booked);
                    case "WORK_BOOKING_CONFIRMED" -> new Letter("SoulAtlys 새 예약", at + "에 새 예약이 있습니다. 워크스페이스에서 확인해 주세요.", booked);
                    case "WORK_BOOKING_REMINDER" -> new Letter("SoulAtlys 상담 알림", at + "에 상담이 시작됩니다. 10분 전에 입장해 주세요.", booked);
                    case "WORK_BOOKING_RESCHEDULED" -> new Letter("SoulAtlys 예약 변경", "예약이 " + at + "(으)로 변경되었습니다. 워크스페이스에서 확인해 주세요.", booked);
                    case "WORK_BOOKING_CANCELLED" -> new Letter("SoulAtlys 예약 취소", at + " 예약 한 건이 취소되었습니다.", booked);
                    case "FINANCE_ALERT" -> new Letter("SoulAtlys · Finance", "운영 화면에서 확인이 필요한 결제를 검토해 주세요.", "SoulAtlys · FINANCE");
                    case "OPS_SAFETY_ALERT" -> new Letter("SoulAtlys 긴급: 위기 신호를 확인해 주세요", "상담 중 위기 신호가 있었습니다. 지금 운영 관리 화면을 확인해 주세요.", "담당 고객지원 계정이라서 보내드립니다.");
                    case "COMMUNITY_REPLY" -> new Letter("SoulAtlys 답글이 달렸어요", "커뮤니티에 남긴 글에 누군가 답글을 남겼어요.", "첫 답글을 메일로 받겠다고 선택하셔서 보내드려요. 그다음 답글부터는 사이트 안에서만 알려 드립니다. 글과 답글의 내용은 메일에 적지 않아요.");
                    case "OPS_COMMUNITY_ALERT" -> new Letter("SoulAtlys 긴급: 위기 신호를 확인해 주세요", "커뮤니티 글에서 위기 신호가 확인되었습니다. 지금 운영 관리 화면을 확인해 주세요.", "담당 고객지원 계정이라서 보내드립니다.");
                    case "PROVIDER_APPROVED" -> new Letter("SoulAtlys 제공자 신청이 승인되었습니다", "제공자 신청이 승인되었습니다. 이제 워크스페이스에서 예약 가능한 시간을 공개할 수 있습니다.", "제공자로 신청하셔서 보내드리는 메일입니다.");
                    case "PROVIDER_RETURNED" -> new Letter("SoulAtlys 신청 내용을 보완해 주세요", "제공자 신청에 보완이 필요합니다. 워크스페이스에서 사유를 확인하고 수정한 뒤 다시 제출해 주세요.", "제공자로 신청하셔서 보내드리는 메일입니다.");
                    case "OPS_NO_REPLY" -> new Letter("SoulAtlys 12시간 넘게 답글이 없는 글이 있어요", "커뮤니티에 12시간 넘게 답글이 없는 글이 있습니다. 운영 관리 화면에서 확인해 주세요.", "담당 고객지원 계정이라서 보내드립니다.");
                    default -> null;
                };
            }
        };
    }

    /** 东京时间，写法跟着语言走 */
    private static String when(Lang lang, String iso) {
        var at = Times.parseUtc(iso).atOffset(ZoneOffset.UTC).atZoneSameInstant(Times.TOKYO);
        return switch (lang) {
            case ZH_HANS -> at.format(DateTimeFormatter.ofPattern("M月d日（E）HH:mm", Locale.SIMPLIFIED_CHINESE)) + "（东京时间）";
            case EN -> at.format(DateTimeFormatter.ofPattern("EEE, MMM d, HH:mm", Locale.ENGLISH)) + " (Tokyo time)";
            case JA -> at.format(DateTimeFormatter.ofPattern("M月d日(E) HH:mm", Locale.JAPANESE)) + "（日本時間）";
            case KO -> at.format(DateTimeFormatter.ofPattern("M월 d일 (E) HH:mm", Locale.KOREAN)) + " (도쿄 시간)";
        };
    }

    @PreDestroy
    void close() {
        worker.shutdown();
    }
}
