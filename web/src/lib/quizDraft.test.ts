import { test } from "node:test";
import assert from "node:assert/strict";
import { beginQuiz, restoreQuiz } from "./quizDraft.ts";
import type { QuizDetail } from "./types";

const quiz = { slug:"test", version:"1", questions:[{id:"q",options:[{label:"A"},{label:"B"}]}] } as QuizDetail;
const base = beginQuiz(quiz, 7, "ba4c6b36-fc0b-430f-92a2-55bb06d5ac68");
const raw = JSON.stringify({...base,answers:[0],flags:[true],index:1});

test("restore review and flags across same-version translations only",()=>{
  const translated = {...quiz, questions:[{...quiz.questions[0],prompt:"한국어"}]};
  assert.deepEqual(restoreQuiz(raw,translated,7),JSON.parse(raw));
  assert.equal(restoreQuiz(raw,quiz,null),null);
  assert.equal(restoreQuiz(raw,quiz,9),null);
  assert.equal(restoreQuiz(raw,{...quiz,version:"2"},7),null);
  assert.equal(restoreQuiz(raw,{...quiz,slug:"other"},7),null);
});
test("reject corrupt drafts, missing answers and impossible choices",()=>{
  assert.equal(restoreQuiz("{",quiz,7),null);
  for(const changes of [{ids:["different"]},{index:1},{index:-1},{flags:[0]},{attemptKey:null},{answers:[null]},
    {answers:[1.1]}, {answers:[-1]}, {answers:[2]}, {answers:[0,0]}]){
    assert.equal(restoreQuiz(JSON.stringify({...base,...changes}),quiz,7),null);
  }
});
