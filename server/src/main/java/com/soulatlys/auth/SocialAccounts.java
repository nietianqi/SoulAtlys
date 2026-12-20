package com.soulatlys.auth;

import com.soulatlys.auth.IdentityProvider.Profile;
import com.soulatlys.common.*;
import com.soulatlys.content.Lang;
import java.util.Optional;
import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SocialAccounts {
    private final JdbcClient db;
    private final AppUserRepository users;
    private final AuthService auth;
    private final Times times;

    public SocialAccounts(JdbcClient db,AppUserRepository users,AuthService auth,Times times) {
        this.db=db; this.users=users; this.auth=auth; this.times=times;
    }

    private Optional<Long> owner(Profile profile) {
        return db.sql("select user_id from login_identity where provider=:p and subject_hash=:s")
            .param("p",profile.provider().name()).param("s",Hashes.sha256Hex(profile.subject())).query(Long.class).optional();
    }

    private AppUser locked(long id) {
        db.sql("select id from app_user where id=:id and status='ACTIVE' for update").param("id",id)
            .query(Long.class).optional().orElseThrow(IdentityProvider::failed);
        return users.findById(id).filter(AppUser::isActive).orElseThrow(IdentityProvider::failed);
    }

    private void bind(Profile profile,AppUser user) {
        db.sql("insert into login_identity(provider,subject_hash,user_id,linked_at) values(:p,:s,:u,:t)")
            .param("p",profile.provider().name()).param("s",Hashes.sha256Hex(profile.subject()))
            .param("u",user.getId()).param("t",times.nowUtc()).update();
    }

    // An existing email is never sufficient to attach a new provider.
    @Transactional
    public Optional<AuthService.Session> login(Profile profile,Lang lang,String clientId) {
        var id=owner(profile);
        if(id.isPresent()) return Optional.of(auth.issue(locked(id.get()),clientId));
        if(profile.email().isBlank()) throw ApiException.badRequest("EMAIL_REQUIRED","需要已验证的邮箱");
        String email=AuthService.normalize(profile.email());
        if(users.findByEmail(email).isPresent()) return Optional.empty();
        AppUser user=users.saveAndFlush(new AppUser(email,"Soul-"+java.util.UUID.randomUUID().toString().substring(0,8),
            lang.tag(),times.nowUtc()));
        bind(profile,user);
        return Optional.of(auth.issue(user,clientId));
    }

    @Transactional(noRollbackFor=ApiException.class)
    public AuthService.Session confirm(Profile profile,String code,String clientId) {
        String email=AuthService.normalize(profile.email());
        var match=users.findByEmail(email).orElseThrow(IdentityProvider::failed);
        var user=locked(match.getId());
        auth.checkCode(email,code);
        if(owner(profile).isPresent() || db.sql("select count(*) from login_identity where user_id=:u and provider=:p")
            .param("u",user.getId()).param("p",profile.provider().name()).query(Integer.class).single()>0)
            throw ApiException.conflict("ALREADY_LINKED","该渠道已经绑定");
        bind(profile,user);
        return auth.issue(user,clientId);
    }
}
