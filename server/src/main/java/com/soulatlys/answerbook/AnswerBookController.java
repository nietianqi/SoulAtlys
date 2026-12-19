package com.soulatlys.answerbook;

import com.soulatlys.answerbook.AnswerBookService.Opened;
import com.soulatlys.answerbook.AnswerBookService.State;
import com.soulatlys.auth.Viewer;
import com.soulatlys.content.Lang;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/answer-book")
public class AnswerBookController {

    private final AnswerBookService book;

    public AnswerBookController(AnswerBookService book) {
        this.book = book;
    }

    @GetMapping("/today")
    public State today(Viewer viewer, Lang lang) {
        return book.today(viewer, lang);
    }

    @PostMapping("/open")
    public Opened open(Viewer viewer, Lang lang) {
        return book.open(viewer, lang);
    }
}
