package com.soulatlys.quiz;

import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface QuizAttemptRepository extends JpaRepository<QuizAttempt, Long> {

    @org.springframework.data.jpa.repository.Lock(jakarta.persistence.LockModeType.PESSIMISTIC_WRITE)
    Optional<QuizAttempt> findLockedById(Long id);

    List<QuizAttempt> findByUserIdAndQuizSlugOrderByCreatedAtDescIdDesc(Long userId, String quizSlug);

    Optional<QuizAttempt> findFirstByUserIdAndQuizSlugOrderByCreatedAtDescIdDesc(Long userId, String quizSlug);
}
