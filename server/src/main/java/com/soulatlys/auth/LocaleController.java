package com.soulatlys.auth;

import com.soulatlys.common.ApiException;
import com.soulatlys.content.Lang;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * 账号里的常用语言，决定通知邮件用哪种语言。只在用户自己切换语言、或带着选过的语言登录时更新；
 * 打开别人分享的 /ja/… 链接不算。
 */
@RestController
@RequestMapping("/api/me/locale")
public class LocaleController {

    public record Choice(String locale) {}

    private final AppUserRepository users;

    public LocaleController(AppUserRepository users) {
        this.users = users;
    }

    @PutMapping
    @Transactional
    public ResponseEntity<Void> save(Viewer viewer, @RequestBody Choice req) {
        var user = users.findById(viewer.requireUser()).orElseThrow(ApiException::unauthorized);
        var lang = Lang.fromTag(req.locale()).orElseThrow(() -> ApiException.badRequest("LOCALE_INVALID", "不支持这种语言"));
        user.setLocale(lang.tag());
        return ResponseEntity.noContent().build();
    }
}
