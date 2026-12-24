import { afterEach, beforeEach, mock, test } from "node:test";
import assert from "node:assert/strict";
import { forget, keep, peek, ruleOf, take } from "./reuse.ts";

beforeEach(() => mock.timers.enable({ apis: ["Date"], now: 1_000_000 }));
afterEach(() => { forget(true); mock.timers.reset(); });

/** 数请求了几次，结果由测试决定什么时候回来 */
function server() {
  const calls: { done: (v: unknown) => void; signal: AbortSignal }[] = [];
  return { calls, get: (signal: AbortSignal) => new Promise<unknown>((done) => calls.push({ done, signal })) };
}

test("two places asking at once share one request", async () => {
  const s = server();
  const a = take("k", "/orders", s.get), b = take("k", "/orders", s.get);
  assert.equal(s.calls.length, 1);
  s.calls[0].done(1);
  assert.deepEqual(await Promise.all([a.promise, b.promise]), [1, 1]);
  // 不在清单里的不留，下次重新取
  assert.equal(peek("k"), null);
  take("k", "/orders", s.get);
  assert.equal(s.calls.length, 2);
});

test("a listed result is reused, then shown while it refreshes, then dropped", async () => {
  const s = server();
  const first = take("p", "/community/posts?tab=new", s.get);
  s.calls[0].done("old");
  await first.promise;
  assert.equal(await take("p", "/community/posts?tab=new", s.get).promise, "old");
  assert.equal(s.calls.length, 1);
  mock.timers.tick(21_000);
  assert.equal(peek("p")?.data, "old");
  take("p", "/community/posts?tab=new", s.get);
  assert.equal(s.calls.length, 2);
  mock.timers.tick(300_000);
  assert.equal(peek("p"), null);
});

test("asking again skips the kept result", () => {
  const s = server();
  keep("q", "/quizzes", []);
  take("q", "/quizzes", s.get);
  assert.equal(s.calls.length, 0);
  take("q", "/quizzes", s.get, true);
  assert.equal(s.calls.length, 1);
});

test("submitting something drops the viewer's own data but not fixed content", async () => {
  const s = server();
  keep("mine", "/portrait", 1);
  keep("fixed", "/tarot/guide", 2);
  const late = take("birthday", "/me/birthday", s.get);
  forget();
  assert.equal(peek("mine"), null);
  assert.equal(peek("fixed")?.data, 2);
  // 提交前发出的请求回来得晚，只给当时在等的人，不留下来；之后来要的重新取
  const next = take("birthday", "/me/birthday", s.get);
  assert.equal(s.calls.length, 2);
  s.calls[0].done("before");
  assert.equal(await late.promise, "before");
  assert.equal(peek("birthday"), null);
  s.calls[1].done("after");
  assert.equal(await next.promise, "after");
  assert.equal(peek("birthday")?.data, "after");
  forget(true);
  assert.equal(peek("fixed"), null);
});

test("leaving stops a request nobody else needs", () => {
  const s = server();
  const a = take("o", "/orders", s.get), b = take("o", "/orders", s.get);
  a.leave(); a.leave();
  assert.equal(s.calls[0].signal.aborted, false);
  b.leave();
  assert.equal(s.calls[0].signal.aborted, true);
  // 可以复用的让它取完，回来时就有
  take("g", "/tarot/guide", s.get).leave();
  assert.equal(s.calls[1].signal.aborted, false);
});

test("money, bookings, private writing and staff desks are never kept", () => {
  for (const path of ["/unlocks/orders", "/unlocks/offer?item=REPORT", "/talk/bookings", "/talk/bookings/AB12", "/talk/rooms/AB12", "/entries", "/entries/3", "/quizzes/boundaries/report",
    "/quizzes/boundaries/attempts", "/privacy", "/privacy/permits", "/readings/keep", "/matters/3", "/ops/quizzes", "/ops/community", "/work/bookings", "/notifications", "/tarot/draws/9", "/pairs/xyz"])
    assert.equal(ruleOf(path), undefined, path);
});
