package com.soulatlys.auth;

import java.time.LocalDateTime;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

interface LoginCodeRepository extends JpaRepository<LoginCode, Long> {
    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<LoginCode> findFirstByEmailOrderByCreatedAtDescIdDesc(String email);

    long countByEmailAndCreatedAtAfter(String email, LocalDateTime since);
}

interface SessionTokenRepository extends JpaRepository<SessionToken, Long> {
    Optional<SessionToken> findByTokenHash(String tokenHash);

    @Modifying
    @Query("delete from SessionToken s where s.tokenHash = :hash")
    void deleteByHash(String hash);

    @Modifying
    @Query("delete from SessionToken s where s.userId = :userId")
    void deleteByUserId(long userId);

    @Modifying
    @Query("delete from SessionToken s where s.userId = :userId and s.tokenHash <> :keep")
    void deleteOthers(long userId, String keep);
}
