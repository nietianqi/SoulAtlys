import type { Group, Office } from "@/lib/japan";
import type { Locale } from "./config";

type Copy = {
  /** 专题页上文章列表的标题 */
  list: string;
  groups: Record<Group, string>;
  say: string;
  step: string;
  quiz: string;
  next: string;
  care: string;
  careGo: string;
  office: string;
  /** {date} 是核对官方链接的日期 */
  checked: string;
  offices: Record<Office, readonly [name: string, about: string]>;
};

/** 官方页面的地址。2026-12-24 逐个打开核对过，有对应语言的页面就用对应语言 */
export const OFFICE_CHECKED = "2026-12-24";
export const officeUrl: Record<Office, Record<Locale, string>> = {
  LIFE: same("https://www.moj.go.jp/isa/consultation/center/index.html"),
  WORK: {
    ja: "https://www.check-roudou.mhlw.go.jp/soudan/foreigner.html",
    en: "https://www.check-roudou.mhlw.go.jp/soudan/foreigner_eng.html",
    "zh-Hans": "https://www.check-roudou.mhlw.go.jp/soudan/foreigner_chi.html",
    ko: "https://www.check-roudou.mhlw.go.jp/soudan/foreigner_kor.html",
  },
  DOCTOR: {
    ja: "https://www.jnto.go.jp/emergency/jpn/mi_guide.html",
    en: "https://www.jnto.go.jp/emergency/eng/mi_guide.html",
    "zh-Hans": "https://www.jnto.go.jp/emergency/chs/mi_guide.html",
    ko: "https://www.jnto.go.jp/emergency/kor/mi_guide.html",
  },
  SAFETY: same("https://www.jnto.go.jp/safety-tips/"),
  RIGHTS: same("https://www.moj.go.jp/JINKEN/jinken21.html"),
  LEARN: same("https://tsunagarujp.mext.go.jp/"),
};

function same(url: string): Record<Locale, string> {
  return { "zh-Hans": url, ja: url, en: url, ko: url };
}

export const japanArticles: Record<Locale, Copy> = {
  "zh-Hans": {
    list: "常见的烦恼",
    groups: { FEEL: "孤独和归属感", PEOPLE: "和人相处", WORK: "工作和语言", LOVE: "恋人和家人", DAILY: "手续和安心" },
    say: "可以直接说的日语",
    step: "今天的一小步",
    quiz: "看看自己的情况",
    next: "接着看",
    care: "如果难受已经影响到睡觉、吃饭，或者觉得撑不下去，请先找人说。",
    careGo: "查看求助方式",
    office: "公开窗口",
    checked: "{date} 核对过链接。受理时间和语言可能会变，以官方页面为准。",
    offices: {
      LIFE: ["外国人在留综合信息中心（出入国在留管理厅）", "用多种语言咨询在留手续和日常生活"],
      WORK: ["外国劳动者咨询窗口（厚生劳动省）", "用中文等语言咨询工资、解雇、工作条件"],
      DOCTOR: ["身体不适时的指南（日本政府观光局）", "按地区和语言查找医疗机构"],
      SAFETY: ["Safety tips（日本政府观光局）", "用多种语言查看地震、海啸等信息和应对方法"],
      RIGHTS: ["面向外国人的人权咨询（法务省）", "用多种语言咨询歧视等问题"],
      LEARN: ["つながるひろがる にほんごでのくらし（文部科学省）", "用生活场景的视频学日语，免费"],
    },
  },
  ja: {
    list: "よくある困りごと",
    groups: { FEEL: "さびしさと居場所", PEOPLE: "人づきあい", WORK: "仕事とことば", LOVE: "恋人と家族", DAILY: "手続きと安心" },
    say: "そのまま使える一言",
    step: "今日の小さな一歩",
    quiz: "自分の場合を見てみる",
    next: "あわせて読む",
    care: "眠れない、食べられない、もう無理だと感じるときは、先に誰かに話してください。",
    careGo: "相談先を見る",
    office: "公的な窓口",
    checked: "リンクは{date}に確認しました。受付時間や対応言語は変わることがあります。公式ページをご確認ください。",
    offices: {
      LIFE: ["外国人在留総合インフォメーションセンター（出入国在留管理庁）", "在留手続きや暮らしのことを、いろいろな言語で相談できます"],
      WORK: ["外国人労働者向けの相談機関（厚生労働省）", "賃金、解雇、労働条件などを、いろいろな言語で相談できます"],
      DOCTOR: ["具合が悪くなったときに役立つガイド（日本政府観光局）", "地域や対応言語から医療機関を探せます"],
      SAFETY: ["Safety tips（日本政府観光局）", "地震や津波などの情報と行動のしかたを、いろいろな言語で見られます"],
      RIGHTS: ["外国人のための人権相談（法務省）", "差別などの悩みを、いろいろな言語で相談できます"],
      LEARN: ["つながるひろがる にほんごでのくらし（文部科学省）", "生活の場面の動画で日本語を学べる、無料のサイトです"],
    },
  },
  en: {
    list: "Common worries",
    groups: { FEEL: "Loneliness and belonging", PEOPLE: "Getting along with people", WORK: "Work and language", LOVE: "Partners and family", DAILY: "Paperwork and safety" },
    say: "Japanese you can use as is",
    step: "One small step today",
    quiz: "Look at your own case",
    next: "Read next",
    care: "If it's affecting your sleep or meals, or you feel you can't go on, please talk to someone first.",
    careGo: "See where to get help",
    office: "Official services",
    checked: "Link checked on {date}. Hours and languages may change, so please follow the official page.",
    offices: {
      LIFE: ["Immigration Information Center (Immigration Services Agency)", "Ask about residence procedures and daily life in several languages"],
      WORK: ["Advice for foreign workers (Ministry of Health, Labour and Welfare)", "Ask about pay, dismissal and working conditions in several languages"],
      DOCTOR: ["Guide for when you are feeling ill (Japan National Tourism Organization)", "Search for medical institutions by area and language"],
      SAFETY: ["Safety tips (Japan National Tourism Organization)", "Earthquake and tsunami information, and what to do, in several languages"],
      RIGHTS: ["Human rights counselling for foreigners (Ministry of Justice)", "Talk about discrimination and similar problems in several languages"],
      LEARN: ["Tsunagaru Hirogaru Nihongo de no Kurashi (Ministry of Education)", "A free site for learning Japanese through videos of daily life"],
    },
  },
  ko: {
    list: "자주 겪는 어려움",
    groups: { FEEL: "외로움과 소속감", PEOPLE: "사람 사이", WORK: "일과 언어", LOVE: "연인과 가족", DAILY: "절차와 안전" },
    say: "그대로 쓸 수 있는 일본어",
    step: "오늘의 작은 한 걸음",
    quiz: "내 경우 살펴보기",
    next: "함께 읽기",
    care: "잠을 못 자거나 먹지 못하고, 더는 못 견디겠다고 느낀다면 먼저 누군가에게 이야기하세요.",
    careGo: "도움받을 곳 보기",
    office: "공공 창구",
    checked: "{date}에 링크를 확인했어요. 접수 시간과 언어는 바뀔 수 있으니 공식 페이지를 확인하세요.",
    offices: {
      LIFE: ["외국인 재류 종합 정보 센터(출입국재류관리청)", "체류 절차와 생활에 대해 여러 언어로 상담할 수 있어요"],
      WORK: ["외국인 노동자 상담 기관(후생노동성)", "임금, 해고, 근로 조건을 한국어 등 여러 언어로 상담할 수 있어요"],
      DOCTOR: ["몸이 좋지 않을 때 도움이 되는 가이드(일본정부관광국)", "지역과 언어로 의료기관을 찾을 수 있어요"],
      SAFETY: ["Safety tips(일본정부관광국)", "지진과 쓰나미 정보, 행동 요령을 여러 언어로 볼 수 있어요"],
      RIGHTS: ["외국인을 위한 인권 상담(법무성)", "차별 같은 고민을 여러 언어로 상담할 수 있어요"],
      LEARN: ["つながるひろがる にほんごでのくらし(문부과학성)", "생활 장면 영상으로 일본어를 배우는 무료 사이트예요"],
    },
  },
};
