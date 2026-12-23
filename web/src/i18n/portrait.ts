import type { Locale } from "./config";

type Copy = {
  title: string;
  /** 「我的画像」页首的说明 */
  lead: string;
  seen: string;
  /** 推荐下一套的小标题，后面跟着测评自己的 adds 作为理由 */
  next: string;
  done: string;
  full: string;
  times: string;
  outdated: string;
  todo: string;
  todoHint: string;
  allDone: string;
  /** 登录了、一套都没做过 */
  empty: string;
  /** 没登录 */
  guest: string;
  count: string;
  /** 首页最后一档提示 */
  missing: string;
  later: string;
  /** 登录时没存成，在结果页补存 */
  keep: string;
  keepHint: string;
  /** 小行动 */
  when: string;
  stepNote: string;
};

export const portrait: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "我的画像",
    lead: "做过的测评都汇在这里。只根据你自己的作答，不和别人比，也不是诊断。",
    seen: "已经看过 {n} 个方面，共 {total} 个",
    next: "接下来可以做",
    done: "做过",
    full: "看完整结果",
    times: "做过 {n} 次，看记录",
    outdated: "题目更新过，以前的次数还在记录里。重做一次就能看到新的结果。",
    todo: "还没做过的",
    todoHint: "做完能多看到这些",
    allDone: "现有的测评都做过了。过几个月再做一次，可以看看有没有变化。",
    empty: "还没有内容。做完第一套，这里就会有第一块。",
    guest: "登录后，做过的测评会汇成你的画像。这次浏览里做完的结果，登录时会一起存进来。",
    count: "{n} 次",
    missing: "我的画像还可以多一块",
    later: "先不看",
    keep: "存进我的画像",
    keepHint: "这次的结果还没有存进账号。",
    when: "什么时候回来看看？",
    stepNote: "仅自己可见。只保存这段文字和测评的名字，不附带题目和答案。",
  },
  ja: {
    title: "わたしのまとめ",
    lead: "これまでのセルフチェックがここに集まります。あなたの回答だけをもとにしたもので、ほかの人との比較でも診断でもありません。",
    seen: "{total}つの面のうち{n}つを見ました",
    next: "次におすすめ",
    done: "回答済み",
    full: "結果をすべて見る",
    times: "{n}回回答・記録を見る",
    outdated: "設問が新しくなりました。以前の回数は記録に残っています。もう一度答えると新しい結果が見られます。",
    todo: "まだのセルフチェック",
    todoHint: "答えると、こんなことが見えてきます",
    allDone: "今あるセルフチェックはすべて回答済みです。数か月後にもう一度答えると、変化があるか見られます。",
    empty: "まだ何もありません。1つ答えると、ここに最初の結果が入ります。",
    guest: "ログインすると、答えたセルフチェックがここにまとまります。今回の閲覧中に出した結果は、ログイン時に一緒に保存されます。",
    count: "{n}回",
    missing: "まとめにもう1つ加えられます",
    later: "あとで",
    keep: "まとめに保存",
    keepHint: "今回の結果は、まだアカウントに保存されていません。",
    when: "いつふりかえりますか？",
    stepNote: "自分だけが見られます。この文章とセルフチェックの名前だけを保存し、設問や回答は含みません。",
  },
  en: {
    title: "My self-portrait",
    lead: "Your self-checks come together here. It's based only on your own answers. It doesn't compare you with others and it isn't a diagnosis.",
    seen: "{n} of {total} areas so far",
    next: "What to try next",
    done: "Done",
    full: "See full result",
    times: "Taken {n}×, see records",
    outdated: "The questions have changed. Your earlier totals are still in your records. Take it again to see a new result.",
    todo: "Not taken yet",
    todoHint: "What each one would show you",
    allDone: "You've taken every self-check we have. Try one again in a few months to see if anything has changed.",
    empty: "Nothing here yet. Your first self-check will add the first piece.",
    guest: "Sign in and your self-checks come together here. Results from this visit are saved to your account when you sign in.",
    count: "{n}×",
    missing: "Add another piece to your self-portrait",
    later: "Not now",
    keep: "Save to my self-portrait",
    keepHint: "This result isn't saved to your account yet.",
    when: "When would you like to check back?",
    stepNote: "Only you can see this. We save this text and the name of the self-check, not the questions or your answers.",
  },
  ko: {
    title: "나의 모습",
    lead: "지금까지 한 셀프 체크가 여기에 모여요. 내 답변만 바탕으로 하며, 다른 사람과 비교하거나 진단하지 않아요.",
    seen: "{total}가지 면 중 {n}가지를 봤어요",
    next: "다음으로 해 볼 만한 것",
    done: "완료",
    full: "전체 결과 보기",
    times: "{n}번 했어요 · 기록 보기",
    outdated: "문항이 바뀌었어요. 이전 횟수는 기록에 남아 있어요. 다시 하면 새 결과를 볼 수 있어요.",
    todo: "아직 안 해 본 것",
    todoHint: "하고 나면 이런 점이 보여요",
    allDone: "지금 있는 셀프 체크를 모두 했어요. 몇 달 뒤에 다시 하면 달라진 점이 있는지 볼 수 있어요.",
    empty: "아직 아무것도 없어요. 하나를 마치면 첫 조각이 생겨요.",
    guest: "로그인하면 셀프 체크가 여기에 모여요. 이번 방문에서 마친 결과는 로그인할 때 함께 저장돼요.",
    count: "{n}번",
    missing: "나의 모습에 한 조각을 더할 수 있어요",
    later: "나중에",
    keep: "나의 모습에 저장",
    keepHint: "이번 결과는 아직 계정에 저장되지 않았어요.",
    when: "언제 다시 볼까요?",
    stepNote: "나만 볼 수 있어요. 이 문구와 셀프 체크 이름만 저장하고, 문항과 답변은 포함하지 않아요.",
  },
};
