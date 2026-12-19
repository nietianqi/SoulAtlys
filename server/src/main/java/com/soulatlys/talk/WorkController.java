package com.soulatlys.talk;

import com.soulatlys.auth.Viewer;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 服务者工作台（PRD F11）。独立入口，个人页不能切换为服务者身份。 */
@RestController
@RequestMapping("/api/work")
public class WorkController {

    public record PublishRequest(@NotNull List<String> starts) {}

    private final WorkService work;

    public WorkController(WorkService work) {
        this.work = work;
    }

    @GetMapping("/me")
    public WorkService.Me me(Viewer viewer) {
        return work.me(viewer);
    }

    @GetMapping("/bookings")
    public List<WorkService.WorkBooking> bookings(Viewer viewer) {
        return work.bookings(viewer);
    }

    @GetMapping("/slots")
    public List<WorkService.WorkSlot> slots(Viewer viewer) {
        return work.slots(viewer);
    }

    @PostMapping("/slots")
    public ProviderService.Published publish(Viewer viewer, @Valid @RequestBody PublishRequest req) {
        return work.publish(viewer, req.starts());
    }

    @DeleteMapping("/slots/{id}")
    public ResponseEntity<Void> remove(Viewer viewer, @PathVariable long id) {
        work.removeSlot(viewer, id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/settlements")
    public WorkService.Settlements settlements(Viewer viewer) {
        return work.settlements(viewer);
    }
}
