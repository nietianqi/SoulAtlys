import type { Locale } from "../../i18n/config.ts";

/** 说明页上补写的三段：什么时候用、怎么连起来读、可以怎么问 */
export type SpreadText = [when: string, read: string, example: string];

export const spreadText: Record<Locale, Record<string, SpreadText>> = {
  "zh-Hans": {
    NOW: [
      "事情很多、说不清哪里不对的时候用它。只有三张，几分钟就能看完，也适合第一次用牌阵。",
      "先比较前两张：事情的样子和你的感受一致吗？不一致的地方，往往就是最想处理的地方。第三张不是预告，只用来想一件今天做得到的小事。",
      "“最近工作和家里都有点乱，我现在最该先照顾哪一头？”",
    ],
    TIME: [
      "想知道一件事是怎么走到今天的，或者觉得同样的情况总在重演时用它。",
      "从左到右讲成一个故事，看看哪张牌的语气变了。最后一张说的是照现在这样走下去的方向，不喜欢的话，回到中间那张，想想现在能改什么。",
      "“我和这位朋友的联系，是怎么一步步变少的？”",
    ],
    WEEK: [
      "周日晚上或者周一早上抽最合适。七张牌各对应一天，只当提醒，不用照着安排。",
      "先整体看一遍：哪种牌组最多，这周的重点大概就在那里。再挑一两天做记号，不必七天都盯着。周末回来对照，看看哪天的感受和牌对得上。",
      "“这一周我想把精力留给什么？”",
    ],
    YEAR: [
      "换工作、搬家、过生日或者新年，想给接下来一段时间找个方向时用它。从抽牌的那个月算起，正好十二个月。",
      "不要一口气把十二张都记住。先看大牌落在哪几个月，那几个月留一点空。之后每个月初只回来看当月那一张，写一句想法就够。",
      "“接下来一年，每个月我可以多想一想什么？”",
    ],
    LOVE: [
      "交往中或者关系有点说不清，想先弄明白自己怎么想时用它。单身时也可以拿来看和某个人的相处。",
      "第一张只说你自己，第二张说两个人之间的样子，这两张要分开看。牌不能替对方说话，所以第三张问的是你这边能先做的事。",
      "“最近我们话变少了，我真正在意的是什么？”",
    ],
    CRUSH: [
      "喜欢上一个人，一条消息能想半天的时候用它。它把期待、发生过的事和自己猜的分开摆。",
      "重点看第二张和第三张。先写下对方真的说过、做过的一件事，再写下自己猜的一件事。最后一张只想一个很轻、被拒绝也没关系的尝试。",
      "“对方回得很慢，哪些是事实，哪些是我猜的？”",
    ],
    REPAIR: [
      "吵完架，或者冷了一阵，想和好又不知道怎么开口时用它。恋人、朋友、家人都可以。",
      "先看第一张和第二张：争的是一件事，需要的可能是另一件。第三张说明为什么一直没谈成。第四张决定语气，第五张决定时间。如果对方让你害怕，先保护自己，不用急着和好。",
      "“上次那场争执，我想怎么开口，对方才听得进去？”",
    ],
    CHOICE: [
      "两个选项都有道理、想来想去定不下来时用它。抽之前先写清楚 A 是什么、B 是什么。",
      "不要数哪边好牌多。把两张“代价”并排放，问自己更愿意承担哪一个。第一张说的是现在的你，如果它看起来很累，也可以先休息，过几天再选。",
      "“A 留在现在的公司，B 接受新的邀请，各要付出什么？”",
    ],
    CAREER: [
      "想换工作、准备考试、在一个岗位上待久了的时候用它。",
      "先把第二张“优势”写成一件你真的做成过的事，再看第三张的困难能不能用它解决。机会那张不一定是新工作，也可能是眼前的一个人或一次学习。最后只定一件这周能做的事。",
      "“我想转行，手里已经有什么能用上？”",
    ],
    MONEY: [
      "月底总觉得钱不知道去哪了，或者和家人聊钱容易吵起来时用它。它只看习惯，不预测收入，也不谈该买什么。",
      "看第一张时，找一笔最近的花费对照。第二张提醒容易漏掉的地方，例如自动续费或者不好意思拒绝的聚会。第三张只改一个小习惯，试一个月。",
      "“我为什么总在累的时候乱花钱？”",
    ],
    SELF: [
      "觉得自己变了，或者很久没有好好想过自己的事时用它。适合一个人安静的时候慢慢看。",
      "一对一对地看：外在和内在差多少，担心和需要是不是同一件事，长处能不能帮到想成长的地方。看到不喜欢的牌，先问“什么时候的我是这样”，不必认成全部的自己。",
      "“最近的我，和一年前比有什么不同？”",
    ],
    CELTIC: [
      "一件事牵扯很多，想从头到尾理一遍时用它。十张牌比较花时间，第一次用牌阵的话，建议先从三张的开始。",
      "分成三步：先看中间两张，弄清事情的核心和阻力；再看周围四张，理出来龙去脉；最后看右边一列，从自己、周围一直看到整体。最后一张是总结，不是判决，读完用一句话写下这件事现在的样子。",
      "“关于要不要回国这件事，我到底卡在哪里？”",
    ],
  },
  ja: {
    NOW: [
      "やることが多くて、何が気になっているのか自分でもわからないとき。3枚だけなので数分で読め、はじめてのスプレッドにも向いています。",
      "まず1枚目と2枚目を見くらべます。今の様子と気持ちは同じ方向を向いていますか。ずれているところが、いちばん手をつけたいところかもしれません。3枚目は予告ではなく、今日できる小さなことを考えるためのカードです。",
      "「仕事も家のことも落ち着かない。今、先に手をかけたいのはどちら？」",
    ],
    TIME: [
      "ひとつのことがどうやって今の形になったのか知りたいとき、同じようなことをくり返していると感じたときに。",
      "左から右へ、ひとつの話としてつなげます。どこで調子が変わったかに注目してください。最後の1枚は、今のまま進んだときの向きです。気が進まなければ真ん中に戻り、今変えられることを探します。",
      "「この友だちと連絡が減ったのは、どんな流れだった？」",
    ],
    WEEK: [
      "日曜の夜か月曜の朝に引くのがおすすめです。7枚が1日ずつに対応します。目印として使い、予定をカードに合わせる必要はありません。",
      "まず全体をながめ、いちばん多いスートを見ます。今週の中心はそのあたりです。次に、気になる日を1日か2日だけ選びます。週末に見返して、気持ちとカードが重なった日を探すと、読み方が身につきます。",
      "「今週は、何に力を残しておきたい？」",
    ],
    YEAR: [
      "転職、引っ越し、誕生日、お正月など、これからの方向を考えたいときに。引いた月から数えて12か月分です。",
      "一度に12枚を覚えようとしないでください。大アルカナが出た月を確かめ、その月は予定に余白をつくります。あとは毎月のはじめに、その月の1枚だけを見返して、ひとこと書けば十分です。",
      "「これからの1年、月ごとにゆっくり考えたいことは？」",
    ],
    LOVE: [
      "交際中のとき、関係があいまいなとき、まず自分の気持ちをはっきりさせたいときに。",
      "1枚目は自分のこと、2枚目はふたりの間のことです。分けて読みます。相手の本心をカードが代わりに話すことはないので、3枚目では、自分から先にできることを考えます。",
      "「最近会話が減った。私が本当に気にしているのは何？」",
    ],
    CRUSH: [
      "好きな人ができて、返信ひとつで一日中考えてしまうときに。期待、実際にあったこと、自分の想像を別々に並べます。",
      "大切なのは2枚目と3枚目です。相手が実際に言ったこと、したことを1つ書き、次に自分が想像していることを1つ書きます。最後の1枚では、断られても気まずくならない軽い誘い方を1つだけ考えます。",
      "「返信が遅いのは事実。そこから私が想像しているのは何？」",
    ],
    REPAIR: [
      "けんかのあとや、しばらく話していないとき。仲直りしたいのに切り出し方がわからない場面に。恋人だけでなく、友だちや家族にも使えます。",
      "1枚目と2枚目を見くらべると、言い争っていることと、本当に必要なことが違う場合があります。3枚目は話が進まなかった理由、4枚目は話し方、5枚目は動く時期を考える手がかりです。相手を怖いと感じるなら、仲直りより自分を守ることを先にしてください。",
      "「この前の言い合い、どう切り出せば聞いてもらえそう？」",
    ],
    CHOICE: [
      "どちらにも理由があって決められないときに。引く前に、Aは何、Bは何と書いておきます。",
      "良いカードの数で決めないでください。2枚の「引き換え」を並べて、引き受けてもいいと思えるのはどちらかを考えます。1枚目は今の自分です。疲れて見えるなら、休んでから選んでもかまいません。",
      "「Aは今の会社に残る、Bは誘いを受ける。それぞれ何と引き換え？」",
    ],
    CAREER: [
      "転職や資格を考えているとき、同じ仕事が長くなって迷っているときに。",
      "まず2枚目の「強み」を、実際にうまくいった仕事1つに置きかえます。それが3枚目の難しさに使えるか考えてみてください。「きっかけ」は新しい職場とは限らず、身近な人や勉強の機会かもしれません。最後に、今週できることを1つだけ決めます。",
      "「職種を変えたい。今すでに持っていて使えるものは？」",
    ],
    MONEY: [
      "月末になると何に使ったかわからないとき、お金の話で家族とぶつかりやすいときに。見るのは習慣だけです。収入の予測や、何を買うべきかの話はしません。",
      "1枚目は、最近の買い物を1つ思い出しながら読みます。2枚目は、自動更新の料金や断りにくい集まりなど、見落としやすいところの合図です。3枚目では、変える習慣を1つだけ選び、ひと月試します。",
      "「疲れた日に買いすぎてしまうのはなぜ？」",
    ],
    SELF: [
      "自分が変わった気がするとき、しばらく自分のことを考えていなかったときに。ひとりで静かに過ごせる時間に向いています。",
      "2枚ずつ組にして読みます。外側と内側はどれくらい違うか。心配と必要なものは同じことか。強みは、育てたいことの助けになるか。好きになれないカードが出たら、「どんなときの自分だろう」と考えます。それが自分のすべてではありません。",
      "「今の私は、1年前とどこが違う？」",
    ],
    CELTIC: [
      "いろいろなことが絡み合った問題を、はじめから整理したいときに。10枚あるので時間がかかります。はじめてなら、3枚のスプレッドから試すのがおすすめです。",
      "3つに分けて読みます。まず中央の2枚で、問題の中心と、さえぎっているものを確かめます。次にまわりの4枚で、いきさつと望みを整理します。最後に右の列を、自分、まわり、全体の順に見ます。10枚目は判決ではなくまとめです。読み終えたら、今の状況を一文で書いてみてください。",
      "「帰国するかどうか、私はどこで止まっている？」",
    ],
  },
  en: {
    NOW: [
      "Use it when there's a lot going on and you can't say what's wrong. Three cards take a few minutes, so it's also a good first spread.",
      "Compare the first two cards. Do the situation and your feelings point the same way? Where they differ is often what needs attention. The third isn't a forecast; use it to think of one small thing you can do today.",
      "“Work and home both feel messy. Which one should I look after first?”",
    ],
    TIME: [
      "For seeing how something got to where it is, or when the same thing seems to keep happening.",
      "Read left to right as one story and notice where the tone changes. The last card shows the direction if nothing changes. If you don't like it, go back to the middle card and look for what you can change now.",
      "“How did this friend and I slowly stop talking?”",
    ],
    WEEK: [
      "Best drawn on Sunday evening or Monday morning. Each of the seven cards goes with one day. Treat them as reminders, not a timetable.",
      "Look at the whole row first. The suit that appears most hints at the focus of the week. Then mark one or two days instead of watching all seven. Come back at the weekend and see which day matched how you felt.",
      "“What do I want to save my energy for this week?”",
    ],
    YEAR: [
      "For a new job, a move, a birthday or New Year, when you'd like a direction. It covers twelve months from the month you draw.",
      "Don't try to remember all twelve. See which months have major cards and leave some room there. After that, look only at the current month's card on the first of each month and write one line.",
      "“What could I think about, month by month, over the next year?”",
    ],
    LOVE: [
      "For when you're together, or not sure what you are, and want to know your own mind first.",
      "The first card is only about you; the second is about what's between you. Keep them apart. Cards can't speak for the other person, so the third asks what you could do first.",
      "“We've been talking less. What is it that I actually mind?”",
    ],
    CRUSH: [
      "For when you like someone and one message keeps you thinking all day. It puts hopes, events and guesses in separate places.",
      "Cards two and three matter most. Write down one thing they really said or did, then one thing you're guessing. For the last card, think of one light invitation that would be fine to refuse.",
      "“They reply slowly. Which part is fact, and which part am I filling in?”",
    ],
    REPAIR: [
      "For after a fight or a long silence, when you want to make up but don't know how to begin. It works for partners, friends and family.",
      "Compare the first two cards: what you're arguing about and what you need may be different things. The third shows why the talk keeps stalling, the fourth is about tone, and the fifth about timing. If you're afraid of the other person, protect yourself first. Making up can wait.",
      "“How could I bring up our last argument so they can hear it?”",
    ],
    CHOICE: [
      "For when both options make sense and you keep going round in circles. Before drawing, write down what A is and what B is.",
      "Don't count the nice cards on each side. Put the two costs next to each other and ask which one you'd be willing to carry. The first card is you as you are now. If it looks tired, rest and choose in a few days.",
      "“A is staying where I am, B is taking the offer. What does each one cost?”",
    ],
    CAREER: [
      "For thinking about a new job or an exam, or when you've been in one role for a long time.",
      "Turn the strength card into one thing you've actually done well, then see if it helps with the difficulty. The opening may not be a new job. It could be a person nearby or something to learn. Finish by choosing one thing for this week.",
      "“I want to change fields. What do I already have that I can use?”",
    ],
    MONEY: [
      "For when you can't say where the month's money went, or talking about it leads to arguments. It looks at habits only: no income forecasts, nothing about what to buy.",
      "Read the first card with one recent purchase in mind. The second points to what's easy to miss, such as renewals or invitations you find hard to refuse. For the third, change one small habit and try it for a month.",
      "“Why do I spend too much when I'm tired?”",
    ],
    SELF: [
      "For when you feel you've changed, or haven't thought about yourself in a while. Best read slowly, on your own.",
      "Read in pairs. How far apart are the outside and the inside? Are the worry and the need the same thing? Can the strength help with the growth? If you dislike a card, ask when you're like that. It isn't the whole of you.",
      "“How am I different from a year ago?”",
    ],
    CELTIC: [
      "For one matter with many threads that you want to sort from the beginning. Ten cards take time, so if spreads are new to you, start with three.",
      "Read it in three parts. The two in the middle give the heart of the matter and what crosses it. The four around them show how it came about and what you want. The column on the right goes from you, to those around you, to the whole. The tenth card is a summary, not a verdict. End by describing the matter in one sentence.",
      "“About moving back home: where exactly am I stuck?”",
    ],
  },
  ko: {
    NOW: [
      "할 일이 많고 무엇이 문제인지 나도 잘 모를 때 써요. 세 장이라 몇 분이면 읽을 수 있어서 처음 쓰는 배열로도 좋아요.",
      "먼저 앞의 두 장을 견줘 보세요. 지금 상황과 내 마음이 같은 쪽을 보고 있나요? 어긋난 곳이 가장 손보고 싶은 곳일 때가 많아요. 세 번째는 예고가 아니라 오늘 할 수 있는 작은 일을 떠올리기 위한 카드예요.",
      "“일도 집도 어수선한데, 지금 먼저 챙길 건 어느 쪽일까?”",
    ],
    TIME: [
      "어떤 일이 어떻게 지금 모습이 됐는지 알고 싶을 때, 비슷한 일이 되풀이된다고 느낄 때 써요.",
      "왼쪽에서 오른쪽으로 한 편의 이야기처럼 이어 보고, 어디서 분위기가 바뀌는지 살펴보세요. 마지막 장은 이대로 갈 때의 방향이에요. 마음에 들지 않으면 가운데로 돌아가 지금 바꿀 수 있는 걸 찾으세요.",
      "“이 친구와 연락이 어떻게 조금씩 줄어들었을까?”",
    ],
    WEEK: [
      "일요일 밤이나 월요일 아침에 뽑는 걸 추천해요. 일곱 장이 하루에 한 장씩이에요. 메모처럼 쓰고, 일정을 카드에 맞출 필요는 없어요.",
      "먼저 전체를 보고 가장 많이 나온 슈트를 찾으세요. 이번 주의 중심이 그 근처에 있어요. 그다음 하루나 이틀만 표시해 두세요. 주말에 돌아와 어느 날의 기분이 카드와 맞았는지 보면 읽는 힘이 늘어요.",
      "“이번 주에 어디에 힘을 남겨 두고 싶을까?”",
    ],
    YEAR: [
      "이직, 이사, 생일, 새해처럼 앞으로의 방향을 생각하고 싶을 때 써요. 뽑은 달부터 열두 달이에요.",
      "열두 장을 한꺼번에 외우려 하지 마세요. 메이저 카드가 나온 달을 확인하고 그달에는 여유를 두세요. 그 뒤로는 매달 첫날 그달의 한 장만 보고 한 줄 적으면 충분해요.",
      "“앞으로 1년, 달마다 천천히 생각해 볼 것은 뭘까?”",
    ],
    LOVE: [
      "사귀는 중이거나 사이가 애매할 때, 먼저 내 마음부터 알고 싶을 때 써요.",
      "첫 장은 나, 둘째 장은 두 사람 사이의 모습이에요. 나눠서 읽으세요. 카드가 상대의 속마음을 대신 말해 주지는 않으니, 셋째 장에서는 내가 먼저 할 수 있는 일을 생각해요.",
      "“요즘 대화가 줄었어. 내가 정말 신경 쓰는 건 뭘까?”",
    ],
    CRUSH: [
      "좋아하는 사람이 생겨 답장 하나로 하루 종일 생각하게 될 때 써요. 기대, 있었던 일, 내 짐작을 따로 놓아요.",
      "중요한 건 둘째와 셋째 장이에요. 상대가 실제로 말하거나 한 일을 하나 적고, 내가 짐작한 것을 하나 적으세요. 마지막 장에서는 거절해도 어색하지 않을 가벼운 제안을 하나만 떠올려 보세요.",
      "“답이 늦는 건 사실이고, 거기서 내가 짐작한 건 뭘까?”",
    ],
    REPAIR: [
      "다툰 뒤나 한동안 말을 안 했을 때, 화해하고 싶은데 어떻게 꺼낼지 모를 때 써요. 연인뿐 아니라 친구, 가족에게도 쓸 수 있어요.",
      "첫 장과 둘째 장을 견줘 보면, 다투는 일과 정말 필요한 것이 다를 때가 있어요. 셋째는 이야기가 안 풀린 이유, 넷째는 말투, 다섯째는 때를 생각하는 실마리예요. 상대가 무섭다면 화해보다 나를 지키는 게 먼저예요.",
      "“지난번 다툼, 어떻게 꺼내야 들어 줄까?”",
    ],
    CHOICE: [
      "양쪽 다 이유가 있어 정하지 못할 때 써요. 뽑기 전에 A가 무엇이고 B가 무엇인지 적어 두세요.",
      "좋은 카드가 몇 장인지로 정하지 마세요. 두 장의 ‘대가’를 나란히 놓고 어느 쪽을 감당할 수 있는지 생각하세요. 첫 장은 지금의 나예요. 지쳐 보인다면 쉬고 나서 골라도 돼요.",
      "“A는 지금 회사에 남기, B는 제안 받기. 각각 무엇을 치러야 할까?”",
    ],
    CAREER: [
      "이직이나 시험을 생각할 때, 한자리에 오래 있어 고민될 때 써요.",
      "먼저 ‘강점’을 실제로 잘해 낸 일 하나로 바꿔 보세요. 그것이 ‘어려움’에 쓸 수 있는지 생각해 보세요. ‘기회’는 새 직장이 아니라 가까운 사람이나 배움일 수도 있어요. 끝으로 이번 주에 할 일 하나만 정하세요.",
      "“직무를 바꾸고 싶어. 이미 가진 것 중 쓸 수 있는 건 뭘까?”",
    ],
    MONEY: [
      "월말마다 돈이 어디로 갔는지 모르겠을 때, 돈 이야기로 가족과 부딪힐 때 써요. 습관만 봐요. 수입을 예측하거나 무엇을 살지 말하지 않아요.",
      "첫 장은 최근에 산 것 하나를 떠올리며 읽으세요. 둘째는 자동 결제나 거절하기 어려운 모임처럼 놓치기 쉬운 곳을 알려 줘요. 셋째에서는 바꿀 습관 하나만 골라 한 달 해 보세요.",
      "“피곤한 날이면 왜 자꾸 많이 사게 될까?”",
    ],
    SELF: [
      "내가 달라진 것 같을 때, 한동안 나에 대해 생각하지 못했을 때 써요. 혼자 조용한 시간에 천천히 보기 좋아요.",
      "둘씩 짝지어 읽으세요. 겉모습과 속마음은 얼마나 다른지, 걱정과 필요가 같은 일인지, 힘이 자라는 데 도움이 되는지 보세요. 마음에 안 드는 카드가 나오면 ‘언제의 나일까’라고 물어보세요. 그게 나의 전부는 아니에요.",
      "“지금의 나는 1년 전과 어디가 다를까?”",
    ],
    CELTIC: [
      "여러 가지가 얽힌 일을 처음부터 정리하고 싶을 때 써요. 열 장이라 시간이 걸려요. 처음이라면 세 장짜리부터 해 보세요.",
      "세 부분으로 나눠 읽어요. 가운데 두 장에서 일의 중심과 가로막는 것을 확인하고, 둘레 네 장에서 지나온 과정과 바라는 것을 정리해요. 끝으로 오른쪽 줄을 나, 주변, 전체 순서로 봐요. 열째 장은 판결이 아니라 요약이에요. 다 읽었으면 지금 상황을 한 문장으로 적어 보세요.",
      "“한국으로 돌아갈지, 나는 어디에서 멈춰 있을까?”",
    ],
  },
};
