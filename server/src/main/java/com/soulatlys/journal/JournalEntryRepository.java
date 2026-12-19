package com.soulatlys.journal;

import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Limit;
import org.springframework.data.jpa.repository.JpaRepository;

public interface JournalEntryRepository extends JpaRepository<JournalEntry, Long> {

    List<JournalEntry> findByUserIdOrderByCreatedAtDescIdDesc(Long userId, Limit limit);

    Optional<JournalEntry> findByUserIdAndClientKey(Long userId, String clientKey);
}
