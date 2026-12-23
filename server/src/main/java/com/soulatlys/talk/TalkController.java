package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** 倾诉与咨询（PRD F09、F10）。浏览免登录，预约需登录。 */
@RestController
@RequestMapping("/api/talk")
public class TalkController {

    public record PayRequest(@NotNull String method) {}

    public record RescheduleRequest(long slotId) {}

    public record ShareRequest(@NotNull @Size(max = 200) String text, @NotNull Long version) {}

    public record FitRequest(@NotNull String fit) {}

    public record MessageRequest(@NotNull @Size(max = 1000) String body) {}

    public record WaitlistRequest(@NotNull String kind, @NotNull String lang, String direction, String mode, Long exclude, @NotNull LocalDate fromDate,
                                  @NotNull LocalDate toDate) {}

    public record WaitForRequest(@NotNull Long providerId, @NotNull String lang, @NotNull String mode) {}

    /** 几天后回来看看；askIn 为空表示不约 */
    public record AskRequest(Integer askIn, Boolean mail) {}

    public record AnswerRequest(@NotNull FollowUpService.Outcome outcome, Integer askIn, Boolean mail) {}

    private final PaymentSync sync;
    private final ProviderService providers;
    private final BookingService bookings;
    private final RoomService rooms;
    private final WaitlistService waitlist;
    private final PeopleService people;
    private final FollowUpService followUps;

    public TalkController(ProviderService providers, BookingService bookings, RoomService rooms, WaitlistService waitlist,
                          PeopleService people, FollowUpService followUps, PaymentSync sync) {
        this.sync = sync;
        this.providers = providers;
        this.bookings = bookings;
        this.rooms = rooms;
        this.waitlist = waitlist;
        this.people = people;
        this.followUps = followUps;
    }

    @GetMapping("/open")
    public BookingService.Open open() { return bookings.open(); }

    public record Check(BookingService.BookingDto booking, String next) {}

    /** 先验所有权，再查本次付款。返回按钮不代表取消或支付成功。 */
    @PostMapping("/bookings/{code}/check")
    public Check check(Viewer viewer, @PathVariable String code) {
        var before = bookings.get(viewer, code);
        if (before.order() == null || !"CONFIRMING".equals(before.order().status()) || before.order().escalated())
            return new Check(before, null);
        var look = sync.check(before.order().orderNo());
        var after = bookings.get(viewer, code);
        boolean resume = bookings.open().sales() && look.state() == PaymentChannel.State.OPEN && "CONFIRMING".equals(after.status())
                && after.order() != null && !after.order().escalated() && before.order().orderNo().equals(after.order().orderNo())
                && java.time.Instant.parse(after.serverNow()).plus(PaymentSync.CLOSE_BEFORE).isBefore(java.time.Instant.parse(after.lockUntil()));
        return new Check(after, resume ? look.next() : null);
    }

    @GetMapping("/people")
    public List<PeopleService.Person> people(Viewer viewer) {
        return people.mine(viewer);
    }

    /** 约好回来看看的日子到了的一场，首页用 */
    @GetMapping("/followups/due")
    public ResponseEntity<FollowUpService.Due> due(Viewer viewer) {
        var d = followUps.due(viewer);
        return d == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(d);
    }

    @PutMapping("/bookings/{code}/followup")
    public BookingService.BookingDto ask(Viewer viewer, @PathVariable String code, @RequestBody AskRequest req) {
        followUps.ask(viewer, code, req.askIn(), Boolean.TRUE.equals(req.mail()));
        return bookings.get(viewer, code);
    }

    @PostMapping("/bookings/{code}/outcome")
    public BookingService.BookingDto answer(Viewer viewer, @PathVariable String code, @Valid @RequestBody AnswerRequest req) {
        followUps.answer(viewer, code, req.outcome(), req.askIn(), Boolean.TRUE.equals(req.mail()));
        return bookings.get(viewer, code);
    }

    @GetMapping("/providers")
    public List<ProviderService.ProviderCard> search(@RequestParam String kind, @RequestParam(required = false) String lang,
                                                     @RequestParam(required = false) String direction,
                                                     @RequestParam(required = false) String from, @RequestParam(required = false) String to) {
        return providers.search(kind, lang, direction, from, to);
    }

    @GetMapping("/matches")
    public ProviderService.Matches matches(@RequestParam String kind, @RequestParam String lang,
            @RequestParam(required = false) String direction, @RequestParam(required = false) String mode,
            @RequestParam(required = false) String from, @RequestParam(required = false) String to,
            @RequestParam(required = false) Long exclude) {
        return providers.matches(kind, lang, direction, from, to, mode, exclude);
    }

    @GetMapping("/providers/{id}")
    public ProviderService.ProviderDetail provider(@PathVariable long id, Lang lang) {
        return providers.detail(id, lang);
    }

    @PostMapping("/bookings")
    public BookingService.BookingDto lock(Viewer viewer, @RequestBody BookingService.LockRequest req) {
        return bookings.lock(viewer, req);
    }

    @GetMapping("/bookings")
    public List<BookingService.BookingDto> mine(Viewer viewer) {
        return bookings.mine(viewer);
    }

    @GetMapping("/bookings/upcoming")
    public ResponseEntity<BookingService.BookingDto> upcoming(Viewer viewer) {
        var b = bookings.upcoming(viewer);
        return b == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(b);
    }

    @GetMapping("/bookings/{code}")
    public BookingService.BookingDto get(Viewer viewer, @PathVariable String code) {
        return bookings.get(viewer, code);
    }

    @PostMapping("/bookings/{code}/pay")
    public BookingService.PayResult pay(Viewer viewer, Lang lang, @PathVariable String code, @Valid @RequestBody PayRequest req) {
        return bookings.pay(viewer, code, req.method(), lang);
    }

    @GetMapping("/bookings/{code}/change")
    public BookingService.ChangeOptions change(Viewer viewer, @PathVariable String code) {
        return bookings.changeOptions(viewer, code);
    }

    @PostMapping("/bookings/{code}/cancel")
    public BookingService.BookingDto cancel(Viewer viewer, @PathVariable String code) {
        return bookings.cancel(viewer, code);
    }

    @PostMapping("/bookings/{code}/reschedule")
    public BookingService.BookingDto reschedule(Viewer viewer, @PathVariable String code, @RequestBody RescheduleRequest req) {
        return bookings.reschedule(viewer, code, req.slotId());
    }

    @PutMapping("/bookings/{code}/fit")
    public BookingService.BookingDto fit(Viewer viewer, @PathVariable String code, @Valid @RequestBody FitRequest req) {
        return bookings.feedback(viewer, code, req.fit());
    }

    @PutMapping("/bookings/{code}/share")
    public BookingService.BookingDto share(Viewer viewer, @PathVariable String code, @Valid @RequestBody ShareRequest req) {
        return bookings.share(viewer, code, req.text(), req.version());
    }

    @DeleteMapping("/bookings/{code}/share")
    public BookingService.BookingDto revoke(Viewer viewer, @PathVariable String code, @RequestParam long version) {
        return bookings.revokeShare(viewer, code, version);
    }

    @GetMapping("/rooms/{code}")
    public RoomService.RoomView room(Viewer viewer, @PathVariable String code) {
        return rooms.view(viewer, code);
    }

    @PostMapping("/rooms/{code}/heartbeat")
    public RoomService.RoomView heartbeat(Viewer viewer, @PathVariable String code) {
        return rooms.heartbeat(viewer, code);
    }

    @PostMapping("/rooms/{code}/leave")
    public ResponseEntity<Void> leave(Viewer viewer, @PathVariable String code) {
        rooms.leave(viewer, code);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/rooms/{code}/messages")
    public RoomService.Sent send(Viewer viewer, @PathVariable String code, @Valid @RequestBody MessageRequest req) {
        return rooms.send(viewer, code, req.body());
    }

    @PostMapping("/rooms/{code}/referral")
    public ResponseEntity<Void> referral(Viewer viewer, @PathVariable String code) {
        rooms.referral(viewer, code);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/waitlist")
    public List<WaitlistService.Entry> waitlist(Viewer viewer) {
        return waitlist.mine(viewer);
    }

    @PostMapping("/waitlist")
    public WaitlistService.Entry joinWaitlist(Viewer viewer, @Valid @RequestBody WaitlistRequest req) {
        return waitlist.join(viewer, req.kind(), req.lang(), req.direction(), req.mode(), req.exclude(), req.fromDate(), req.toDate());
    }

    /** 只等这一位的空档 */
    @PostMapping("/waitlist/provider")
    public WaitlistService.Entry waitFor(Viewer viewer, @Valid @RequestBody WaitForRequest req) {
        return waitlist.joinFor(viewer, req.providerId(), req.lang(), req.mode());
    }

    @DeleteMapping("/waitlist/{id}")
    public ResponseEntity<Void> leaveWaitlist(Viewer viewer, @PathVariable long id) {
        waitlist.cancel(viewer, id);
        return ResponseEntity.noContent().build();
    }
}
