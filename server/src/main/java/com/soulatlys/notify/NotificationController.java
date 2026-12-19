package com.soulatlys.notify;

import com.soulatlys.auth.Viewer;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    public record Inbox(List<NotificationService.Item> items, long unread) {}

    private final NotificationService notifications;

    public NotificationController(NotificationService notifications) {
        this.notifications = notifications;
    }

    @GetMapping
    public Inbox list(Viewer viewer) {
        long userId = viewer.requireUser();
        return new Inbox(notifications.list(userId), notifications.unread(userId));
    }

    @GetMapping("/unread")
    public long unread(Viewer viewer) {
        return viewer.loggedIn() ? notifications.unread(viewer.userId()) : 0;
    }

    @PostMapping("/read")
    public ResponseEntity<Void> read(Viewer viewer) {
        notifications.readAll(viewer.requireUser());
        return ResponseEntity.noContent().build();
    }
}
