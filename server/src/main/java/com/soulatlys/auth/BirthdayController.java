package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.common.Times;
import java.time.LocalDate;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 生命灵数的“记住生日”（PRD F04、F13）。生日默认只在设备上计算；用户勾选后才存进账户，
 * 本人可在“我的”里随时删除。保存的生日不用于服务匹配、推荐或广告。
 */
@RestController
@RequestMapping("/api/me/birthday")
public class BirthdayController {

    public record Birthday(LocalDate birthday) {}

    private final AppUserRepository users;
    private final Times times;

    public BirthdayController(AppUserRepository users, Times times) {
        this.users = users;
        this.times = times;
    }

    @GetMapping
    @Transactional(readOnly = true)
    public Birthday get(Viewer viewer) {
        return new Birthday(user(viewer).getBirthDate());
    }

    @PutMapping
    @Transactional
    public Birthday save(Viewer viewer, @RequestBody Birthday req) {
        LocalDate day = req == null ? null : req.birthday();
        if (day == null || day.isBefore(LocalDate.of(1900, 1, 1)) || day.isAfter(times.today())) {
            throw ApiException.badRequest("BIRTHDAY_INVALID", "生日日期无效，请重新填写");
        }
        user(viewer).setBirthDate(day);
        return new Birthday(day);
    }

    @DeleteMapping
    @Transactional
    public ResponseEntity<Void> delete(Viewer viewer) {
        user(viewer).setBirthDate(null);
        return ResponseEntity.noContent().build();
    }

    private AppUser user(Viewer viewer) {
        return users.findById(viewer.requireUser()).orElseThrow(ApiException::unauthorized);
    }
}
