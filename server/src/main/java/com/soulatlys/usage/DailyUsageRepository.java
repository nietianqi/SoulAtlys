package com.soulatlys.usage;

import jakarta.persistence.LockModeType;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;

public interface DailyUsageRepository extends JpaRepository<DailyUsage, Long> {

    Optional<DailyUsage> findBySubjectKeyAndKindAndTokyoDate(String subjectKey, String kind, LocalDate tokyoDate);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    Optional<DailyUsage> findForUpdateBySubjectKeyAndKindAndTokyoDate(String subjectKey, String kind, LocalDate tokyoDate);

    List<DailyUsage> findBySubjectKeyAndTokyoDate(String subjectKey, LocalDate tokyoDate);
}
