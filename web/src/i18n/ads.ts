import type { Locale } from "./config";

/** 广告与隐私说明。label 是固定广告位上的标记，谷歌只允许写“广告”；parts 每一项是标题加若干段；links 的顺序和页面里的网址一致 */
type Copy = { title: string; label: string; parts: [string, ...string[]][]; links: [string, string, string] };

export const ads: Record<Locale, Copy> = {
  "zh-Hans": {
    title: "广告与隐私",
    label: "广告",
    parts: [
      ["什么时候有广告", "点了「看广告」会播放一段广告，看完解锁你选的那一项。广告可以随时关掉，关掉就不解锁。", "塔罗图鉴、星座运势和十二星座这三类页面，正文后面可能有一块标着「广告」的固定位置。其他页面没有。", "不想看广告来解锁，也可以选择付费。免费的内容不需要先看广告。"],
      ["广告由谁提供", "广告由 Google 提供。没有合适的广告时，会改放本站自己的介绍。"],
      ["广告方会得到什么", "包括 Google 在内的第三方广告供应商会使用 Cookie。Google 的广告 Cookie 让它和合作伙伴可以根据你以前访问本站或其他网站的情况投放广告。", "我们只向 Google 请求非个性化广告，这类广告不按你的浏览记录挑选。它仍会用 Cookie 控制同一条广告出现的次数、统计效果和防止作弊。", "点了「看广告」，或者打开有固定广告的页面后，Google 会收到你的 IP 地址、浏览器和设备信息，以及你正在看的页面地址。从地址可以看出你打开的是哪一套测评，或者在看哪个星座。", "广告程序加载后，你在塔罗图鉴、牌和牌阵的说明、星座、天象、知识库之间翻看时，它还在，也会收到这些页面的地址。打开其他页面时，网页会整个重新载入，它就不在了。"],
      ["我们不会给出去的", "抽到的牌、写下的问题、测评的答案和结果、邮箱和昵称，都不会发给广告方。"],
      ["怎么拒绝", "不点「看广告」，也不打开上面那三类页面，就不会加载 Google 的广告程序。你也可以在下面的页面关闭个性化广告，或在浏览器里清除和拦截 Cookie。"],
    ],
    links: ["Google 怎样使用合作网站的数据", "Google 广告设置", "关闭其他供应商的个性化广告（英文）"],
  },
  en: {
    title: "Ads and privacy",
    label: "Advertisements",
    parts: [
      ["When ads appear", "Tapping “Watch an ad” plays an ad, and finishing it unlocks the item you chose. You can close it at any time; closing it early does not unlock anything.", "Three kinds of pages may each show one ad after the main text, labelled “Advertisements”: the tarot guide, horoscopes and zodiac signs. No other page does.", "If you would rather not watch an ad to unlock something, you can pay instead. Free content never requires you to watch an ad first."],
      ["Who provides them", "Ads come from Google. When no suitable ad is available, we show a short introduction to our own features instead."],
      ["What ad providers receive", "Third-party vendors, including Google, use cookies to serve ads. Google’s advertising cookies let Google and its partners serve ads based on your earlier visits to this site or other sites.", "We ask Google only for non-personalized ads, which are not chosen from your browsing history. They still use cookies to limit repeats, measure results and prevent fraud.", "Once you tap “Watch an ad” or open a page with an ad on it, Google receives your IP address, browser and device information, and the address of the page you are on. The address can show which self-check you opened or which zodiac sign you are reading.", "Once loaded, the ad code stays while you move between the tarot guide, the card and spread explanations, the zodiac pages, the moon and planet pages, and the library, and Google also receives the addresses of those pages. When you open any other page, the whole page reloads and the ad code is gone."],
      ["What we never share", "Your cards, the questions you write, your answers and results, your email and your display name are never sent to advertisers."],
      ["How to opt out", "If you do not tap “Watch an ad” or open those pages, Google’s ad code is not loaded. You can also turn off personalized ads on the pages below, or clear and block cookies in your browser."],
    ],
    links: ["How Google uses data from partner sites", "Google ad settings", "Opt out of other vendors’ personalized ads"],
  },
  ja: {
    title: "広告とプライバシー",
    label: "広告",
    parts: [
      ["広告が出るとき", "「広告を見る」を押すと広告を再生し、最後まで見ると、選んだ項目が使えるようになります。広告はいつでも閉じられますが、途中で閉じると使えるようにはなりません。", "タロット図鑑、星座占い、12星座の3種類のページでは、本文のあとに「広告」と記した枠が出ることがあります。ほかのページにはありません。", "広告を見て開くのが嫌なときは、お支払いも選べます。無料の内容を読むために広告を見る必要はありません。"],
      ["広告の提供元", "広告はGoogleが配信します。合う広告がないときは、代わりに当サイトの機能を紹介します。"],
      ["広告側に伝わるもの", "Googleを含む第三者の広告配信事業者は、Cookieを使って広告を配信します。Googleは広告Cookieにより、当サイトや他のサイトへの過去のアクセスにもとづく広告を、Googleとそのパートナーが配信できるようにしています。", "当サイトがGoogleに求めるのは、パーソナライズされていない広告だけです。閲覧履歴では選ばれませんが、表示回数の調整、効果の集計、不正防止のためにCookieを使います。", "「広告を見る」を押したとき、または広告枠のあるページを開いたとき、GoogleはIPアドレス、ブラウザと端末の情報、開いているページのアドレスを受け取ります。アドレスから、どのテストを開いたか、どの星座を見ているかがわかることがあります。", "読み込んだあと、タロット図鑑、カードとスプレッドの説明、星座、月と惑星の動き、ライブラリの間を移動しているうちは広告プログラムが残り、それらのページのアドレスもGoogleに伝わります。ほかのページを開くときはページ全体を読み込み直すので、広告プログラムは残りません。"],
      ["渡さないもの", "引いたカード、書いた質問、テストの回答と結果、メールアドレス、表示名を広告側に送ることはありません。"],
      ["断る方法", "「広告を見る」を押さず、上の3種類のページも開かなければ、Googleの広告プログラムは読み込まれません。下のページでパーソナライズ広告をオフにしたり、ブラウザでCookieを削除、ブロックしたりすることもできます。"],
    ],
    links: ["Googleによるパートナーサイトのデータの使い方", "Googleの広告設定", "他社のパーソナライズ広告を無効にする（英語）"],
  },
  ko: {
    title: "광고와 개인정보",
    label: "광고",
    parts: [
      ["광고가 나오는 때", "‘광고 보기’를 누르면 광고가 재생되고, 끝까지 보면 고른 항목이 열려요. 광고는 언제든 닫을 수 있고, 중간에 닫으면 열리지 않아요.", "타로 도감, 별자리 운세, 12별자리 세 종류의 페이지에는 본문 뒤에 ‘광고’라고 표시된 자리가 나올 수 있어요. 다른 페이지에는 없어요.", "광고를 보고 여는 게 싫다면 결제를 고를 수도 있어요. 무료 콘텐츠는 광고를 먼저 볼 필요가 없어요."],
      ["광고를 제공하는 곳", "광고는 Google이 제공해요. 맞는 광고가 없으면 대신 저희 기능을 소개해요."],
      ["광고 쪽이 받는 정보", "Google을 포함한 제3자 광고 업체는 쿠키를 사용해 광고를 게재해요. Google과 파트너는 Google 광고 쿠키로 이 사이트나 다른 사이트를 방문한 기록을 바탕으로 광고를 게재할 수 있어요.", "저희는 Google에 개인 맞춤이 아닌 광고만 요청해요. 방문 기록으로 고르지는 않지만, 반복 횟수 조절, 효과 집계, 부정 방지를 위해 쿠키를 써요.", "‘광고 보기’를 누르거나 광고 자리가 있는 페이지를 열면 Google은 IP 주소, 브라우저와 기기 정보, 보고 있는 페이지 주소를 받아요. 주소를 보면 어떤 검사를 열었는지, 어떤 별자리를 보고 있는지 알 수 있어요.", "불러온 뒤에는 타로 도감, 카드와 스프레드 설명, 별자리, 달과 행성의 움직임, 라이브러리 사이를 오가는 동안 광고 프로그램이 남아 있고, 이 페이지들의 주소도 Google에 전달돼요. 다른 페이지를 열 때는 페이지 전체를 새로 불러오기 때문에 광고 프로그램이 남지 않아요."],
      ["보내지 않는 정보", "뽑은 카드, 적은 질문, 검사 답변과 결과, 이메일, 표시 이름은 광고 쪽에 보내지 않아요."],
      ["거부하는 방법", "‘광고 보기’를 누르지 않고 위의 세 종류 페이지도 열지 않으면 Google 광고 프로그램을 불러오지 않아요. 아래 페이지에서 개인 맞춤 광고를 끄거나, 브라우저에서 쿠키를 지우고 차단할 수도 있어요."],
    ],
    links: ["Google이 파트너 사이트의 데이터를 사용하는 방법", "Google 광고 설정", "다른 업체의 개인 맞춤 광고 끄기(영어)"],
  },
};
