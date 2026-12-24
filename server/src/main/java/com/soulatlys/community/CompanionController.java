package com.soulatlys.community;

import com.soulatlys.auth.Viewer;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** 暖心陪伴者本人用的接口；审核在运营后台 */
@RestController
@RequestMapping("/api/community/companion")
public class CompanionController {

    private final CompanionService companions;

    public CompanionController(CompanionService companions) {
        this.companions = companions;
    }

    /** 没有申请过返回 204 */
    @GetMapping
    public ResponseEntity<CompanionService.Me> me(Viewer viewer) {
        var me = companions.me(viewer.requireUser());
        return me == null ? ResponseEntity.noContent().build() : ResponseEntity.ok(me);
    }

    @PostMapping
    public CompanionService.Me apply(Viewer viewer, @RequestBody CompanionService.Application a) {
        return companions.apply(viewer.requireUser(), a);
    }

    @PutMapping
    public CompanionService.Me prefs(Viewer viewer, @RequestBody CompanionService.Prefs p) {
        return companions.prefs(viewer.requireUser(), p);
    }

    @DeleteMapping
    public ResponseEntity<Void> leave(Viewer viewer) {
        companions.leave(viewer.requireUser());
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/posts")
    public CompanionService.Desk desk(Viewer viewer) {
        return companions.desk(viewer.requireUser());
    }

    @PutMapping("/posts/{id}")
    public ResponseEntity<Void> claim(Viewer viewer, @PathVariable long id) {
        companions.claim(viewer.requireUser(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/posts/{id}")
    public ResponseEntity<Void> release(Viewer viewer, @PathVariable long id) {
        companions.release(viewer.requireUser(), id);
        return ResponseEntity.noContent().build();
    }
}
