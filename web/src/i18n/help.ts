import type { Region } from "@/lib/help";
import type { Locale } from "./config";

type Copy = {
  region: string;
  regions: Record<Region, string>;
  lead: string;
  emergency: Record<"medical" | "police" | "all", string>;
  /** 不在列表里的国家和地区 */
  local: string;
  hotlines: string;
  always: string;
  site: string;
  /** 名称，和谁在什么时候能打 */
  lines: Record<string, readonly [name: string, note: string]>;
  finder: readonly [name: string, note: string];
  note: string;
};

export const help: Record<Locale, Copy> = {
  "zh-Hans": {
    region: "你现在在哪里",
    regions: { JP: "日本", CN: "中国大陆", TW: "台湾", HK: "香港", KR: "韩国", US: "美国", CA: "加拿大", GB: "英国", AU: "澳大利亚", OTHER: "其他国家和地区" },
    lead: "如果你或身边的人有生命危险，请马上打：",
    emergency: { medical: "急救", police: "警察", all: "急救、警察" },
    local: "112 在欧洲多数国家能用。其他地方请打当地的急救和报警电话，不知道号码就请身边的人帮忙打。",
    hotlines: "想找人说说，可以打这些电话",
    always: "24 小时",
    site: "官网",
    lines: {
      jpYorisoi: ["よりそいホットライン（贴心热线）", "什么烦恼都可以说，免费。听到语音后按 2 转外语，外语每天 10 点到 22 点，中文有没有人接看当天排班。在福岛县请打 0120-279-226。"],
      jpSos: ["#いのちSOS", "想死、想消失、活得很累的时候可以打，免费，用日语。接听时间看官网。"],
      jpTell: ["TELL Lifeline", "用英语倾诉，免费。接听时间看官网。"],
      jpDv: ["DV 相談ナビ", "被伴侣打骂、控制时，转接到附近的公立咨询处。要付电话费，接听时间各地不同。"],
      cn12356: ["全国统一心理援助热线", "由卫生健康部门开设，各省都已开通。接听时间各地不同。"],
      tw1925: ["1925 安心专线", "卫生福利部的心理咨询专线，免费。"],
      hk18111: ["情绪通 18111", "精神健康支援热线。"],
      kr109: ["自杀预防咨询电话 109", "保健福祉部的电话，用韩语。"],
      kr1577: ["精神健康危机咨询电话", "转接到所在地区的精神健康专业人员，用韩语。"],
      kr1366: ["女性紧急电话 1366", "遇到家暴、性暴力时，可以找这里求助和安排保护。"],
      us988: ["988 自杀与危机热线", "电话、短信和网上聊天都可以，用英语或西班牙语。"],
      usDv: ["全国家庭暴力热线", "被伴侣打骂、控制时可以打，网站上也能聊天。"],
      ca988: ["9-8-8 自杀危机热线", "电话和短信都可以，用英语或法语。"],
      gbSamaritans: ["Samaritans", "什么心事都可以说，免费，用英语。"],
      gbDv: ["全国家庭暴力热线", "由 Refuge 开设，给遭受家暴的女性，免费。"],
      auLifeline: ["Lifeline", "遇到危机或很难受时可以打，也能发短信、网上聊天。"],
      auRespect: ["1800RESPECT", "遇到家暴、性暴力时可以打，能请翻译。"],
    },
    finder: ["Find A Helpline", "按国家查找当地的热线（英文网站）"],
    note: "心屿不是急救服务，也不属于上面任何一家机构。号码核对于 {date}，打不通时请换一个，有危险就直接打急救电话。",
  },
  ja: {
    region: "いまいる場所",
    regions: { JP: "日本", CN: "中国本土", TW: "台湾", HK: "香港", KR: "韓国", US: "アメリカ", CA: "カナダ", GB: "イギリス", AU: "オーストラリア", OTHER: "その他の国・地域" },
    lead: "あなたや身近な人の命が危ないときは、すぐに電話してください：",
    emergency: { medical: "救急", police: "警察", all: "救急・警察" },
    local: "112はヨーロッパの多くの国で使えます。それ以外の場所では、その国の救急や警察の番号にかけてください。わからないときは、近くの人に頼みましょう。",
    hotlines: "話を聞いてほしいときの電話",
    always: "24時間",
    site: "公式サイト",
    lines: {
      jpYorisoi: ["よりそいホットライン", "どんな悩みでも相談できます。無料。福島県からは 0120-279-226。ガイダンスで2を押すと外国語でも話せます（10時〜22時）。"],
      jpSos: ["#いのちSOS", "「死にたい」「消えたい」「生きることに疲れた」と感じるときに。無料。受付時間は公式サイトで確認できます。"],
      jpTell: ["TELL Lifeline", "英語で話せる無料の電話です。受付時間は公式サイトで確認できます。"],
      jpDv: ["DV相談ナビ", "配偶者や交際相手からの暴力に悩んでいるときに。近くの相談支援センターにつながります。通話料がかかり、受付時間は窓口によって違います。"],
      cn12356: ["全国統一心理援助ホットライン", "中国の保健当局が設けた電話で、中国語で話せます。受付時間は地域によって違います。"],
      tw1925: ["1925 安心専線", "台湾の衛生福利部の相談電話です。無料。中国語で話せます。"],
      hk18111: ["情緒通 18111", "香港のメンタルヘルス支援ホットラインです。"],
      kr109: ["自殺予防相談電話 109", "韓国の保健福祉部の電話です。韓国語で話せます。"],
      kr1577: ["精神健康危機相談電話", "住んでいる地域の専門職につながります。韓国語で話せます。"],
      kr1366: ["女性緊急電話 1366", "DVや性暴力で、助けや保護が必要なときに。"],
      us988: ["988 自殺・危機ライフライン", "電話、テキスト、チャットで相談できます。英語またはスペイン語。"],
      usDv: ["全米DVホットライン", "パートナーからの暴力や支配に悩んでいるときに。サイトでチャットもできます。"],
      ca988: ["9-8-8 自殺危機ヘルプライン", "電話とテキストで相談できます。英語またはフランス語。"],
      gbSamaritans: ["Samaritans", "どんな悩みでも話せます。無料。英語。"],
      gbDv: ["全国DVヘルプライン", "Refugeが運営する、DVに悩む女性のための無料の電話です。"],
      auLifeline: ["Lifeline", "つらいとき、危機にあるときに。テキストやチャットも使えます。"],
      auRespect: ["1800RESPECT", "DVや性暴力に悩んでいるときに。通訳も頼めます。"],
    },
    finder: ["Find A Helpline", "国ごとに相談窓口を探せるサイト（英語）"],
    note: "ソウルアトリスは救急サービスではなく、上の窓口とも関係はありません。番号は{date}に確認しました。つながらないときは別の窓口へ、危険があるときは救急や警察へ電話してください。",
  },
  en: {
    region: "Where you are now",
    regions: { JP: "Japan", CN: "Mainland China", TW: "Taiwan", HK: "Hong Kong", KR: "South Korea", US: "United States", CA: "Canada", GB: "United Kingdom", AU: "Australia", OTHER: "Somewhere else" },
    lead: "If your life or someone else's is in danger, call now:",
    emergency: { medical: "Ambulance", police: "Police", all: "Ambulance and police" },
    local: "112 works in most of Europe. Anywhere else, call the local ambulance or police number. If you don't know it, ask someone nearby to call.",
    hotlines: "Numbers to call when you need to talk",
    always: "24 hours",
    site: "Website",
    lines: {
      jpYorisoi: ["Yorisoi Hotline", "For any kind of worry. Free. Press 2 after the recording for other languages, 10 am to 10 pm every day; which languages are on depends on the day. From Fukushima, call 0120-279-226."],
      jpSos: ["#Inochi SOS", "For when you want to die, disappear, or feel worn out by living. Free, in Japanese. See the website for today's hours."],
      jpTell: ["TELL Lifeline", "Free support in English. See the website for today's hours."],
      jpDv: ["DV Navi", "If a partner hurts or controls you, this connects you to the nearest public support center. Call charges apply, and hours differ by center."],
      cn12356: ["National mental health hotline", "Run by China's health authorities, in Chinese. Hours differ by area."],
      tw1925: ["1925 Care Hotline", "Run by Taiwan's Ministry of Health and Welfare. Free, in Mandarin."],
      hk18111: ["18111 Mental Health Support Hotline", "Hong Kong's mental health support line."],
      kr109: ["109 Suicide Prevention Line", "Run by Korea's Ministry of Health and Welfare, in Korean."],
      kr1577: ["Mental Health Crisis Line", "Connects you to mental health staff in your area, in Korean."],
      kr1366: ["Women's Emergency Hotline 1366", "For help and shelter after domestic or sexual violence."],
      us988: ["988 Suicide & Crisis Lifeline", "Call, text or chat online, in English or Spanish."],
      usDv: ["National Domestic Violence Hotline", "If a partner hurts or controls you. You can also chat on the website."],
      ca988: ["9-8-8 Suicide Crisis Helpline", "Call or text, in English or French."],
      gbSamaritans: ["Samaritans", "Talk about anything that's troubling you. Free."],
      gbDv: ["National Domestic Abuse Helpline", "Run by Refuge for women facing domestic abuse. Free."],
      auLifeline: ["Lifeline", "For a crisis or a very hard moment. You can also text or chat."],
      auRespect: ["1800RESPECT", "For domestic, family and sexual violence. Interpreters are available."],
    },
    finder: ["Find A Helpline", "Search for helplines in your country"],
    note: "SoulAtlys is not an emergency service and isn't connected to any of these organizations. Numbers were checked on {date}. If one doesn't answer, try another; if there's danger, call emergency services.",
  },
  ko: {
    region: "지금 있는 곳",
    regions: { JP: "일본", CN: "중국 본토", TW: "대만", HK: "홍콩", KR: "한국", US: "미국", CA: "캐나다", GB: "영국", AU: "호주", OTHER: "그 밖의 나라와 지역" },
    lead: "나나 주변 사람의 생명이 위험하다면 지금 바로 전화하세요:",
    emergency: { medical: "구급", police: "경찰", all: "구급·경찰" },
    local: "112는 유럽 대부분의 나라에서 쓸 수 있어요. 다른 곳에서는 그 나라의 구급이나 경찰 번호로 전화하세요. 번호를 모르면 가까운 사람에게 부탁하세요.",
    hotlines: "이야기할 곳이 필요할 때 걸 수 있는 전화",
    always: "24시간",
    site: "공식 사이트",
    lines: {
      jpYorisoi: ["요리소이 핫라인", "어떤 고민이든 이야기할 수 있어요. 무료예요. 안내가 나오면 2번을 눌러 외국어로 연결해요(매일 10시~22시). 한국어가 되는지는 그날 일정에 따라 달라요. 후쿠시마현에서는 0120-279-226."],
      jpSos: ["#이노치 SOS", "죽고 싶거나 사라지고 싶을 때, 사는 게 지쳤을 때 걸 수 있어요. 무료이고 일본어로 받아요. 시간은 공식 사이트에서 확인하세요."],
      jpTell: ["TELL Lifeline", "영어로 이야기할 수 있는 무료 전화예요. 시간은 공식 사이트에서 확인하세요."],
      jpDv: ["DV 상담 내비", "배우자나 연인의 폭력으로 힘들 때 가까운 공공 상담소로 연결해 줘요. 통화료가 들고, 시간은 상담소마다 달라요."],
      cn12356: ["전국 통합 심리 지원 전화", "중국 보건 당국이 운영하고 중국어로 받아요. 시간은 지역마다 달라요."],
      tw1925: ["1925 안심 전화", "대만 위생복리부의 상담 전화예요. 무료이고 중국어로 받아요."],
      hk18111: ["정서통 18111", "홍콩의 정신건강 지원 전화예요."],
      kr109: ["자살예방 상담전화 109", "보건복지부가 운영하는 상담전화예요."],
      kr1577: ["정신건강 위기상담전화", "사는 지역의 정신건강 전문요원과 연결해 줘요."],
      kr1366: ["여성긴급전화 1366", "가정폭력이나 성폭력으로 구조, 보호, 상담이 필요할 때 걸 수 있어요."],
      us988: ["988 자살·위기 상담전화", "전화, 문자, 온라인 채팅이 모두 돼요. 영어나 스페인어로 받아요."],
      usDv: ["전미 가정폭력 상담전화", "연인이나 배우자가 때리거나 통제할 때 걸 수 있어요. 사이트에서 채팅도 돼요."],
      ca988: ["9-8-8 자살위기 상담전화", "전화와 문자가 모두 돼요. 영어나 프랑스어로 받아요."],
      gbSamaritans: ["Samaritans", "어떤 고민이든 이야기할 수 있어요. 무료이고 영어로 받아요."],
      gbDv: ["전국 가정폭력 상담전화", "Refuge가 운영하는, 가정폭력을 겪는 여성을 위한 무료 전화예요."],
      auLifeline: ["Lifeline", "위기이거나 많이 힘들 때 걸 수 있어요. 문자와 채팅도 돼요."],
      auRespect: ["1800RESPECT", "가정폭력이나 성폭력을 겪을 때 걸 수 있어요. 통역도 부탁할 수 있어요."],
    },
    finder: ["Find A Helpline", "나라별로 상담전화를 찾을 수 있는 사이트(영어)"],
    note: "소울아틀리스는 응급 서비스가 아니고, 위 기관들과도 관계가 없어요. 번호는 {date}에 확인했어요. 연결이 안 되면 다른 곳에 걸어 보고, 위험하면 바로 구급이나 경찰에 전화하세요.",
  },
};
