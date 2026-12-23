package com.soulatlys.usage;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

public interface DailyUsageRepository extends JpaRepository<DailyUsage, Long> {

    Optional<DailyUsage> findBySubjectKeyAndKindAndTokyoDate(String subjectKey, String kind, LocalDate tokyoDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DailyUsage> findForUpdateBySubjectKeyAndKindAndTokyoDate(String subjectKey, String kind, LocalDate tokyoDate);

    /** 还没有当天的记录时建一条空的。同一个人的两个请求同时到时，后到的等前一个完成，不会重复插入 */
    @Modifying
    @Query(value = "insert into daily_usage (subject_key, kind, tokyo_date, used) values (:subject, :kind, :date, 0)"
            + " on duplicate key update used = used", nativeQuery = true)
    void createIfAbsent(String subject, String kind, LocalDate date);

    List<DailyUsage> findBySubjectKeyAndTokyoDate(String subjectKey, LocalDate tokyoDate);
}
