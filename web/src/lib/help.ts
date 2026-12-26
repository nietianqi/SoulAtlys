// 求助号码，按国家和地区列。不依赖 React，可以在 Node 里直接测试。文字在 i18n/help.ts。
// 写错号码会害人：每一条都要对照 source 里的官方页面，改了号码就更新 HELP_CHECKED。没有核对过的不要写进来。
import type { Locale } from "../i18n/config.ts";

/** 最近一次逐条核对的日期 */
export const HELP_CHECKED = "2026-12-26";

export const REGIONS = ["JP", "CN", "TW", "HK", "KR", "US", "CA", "GB", "AU", "OTHER"] as const;
export type Region = (typeof REGIONS)[number];

type Emergency = { tel: string; for: "medical" | "police" | "all" };
export type HelpLine = {
  id: string;
  /** 页面上显示的号码，拨号时去掉空格和横线 */
  tel: string;
  /** 可以点开的官方网站 */
  site?: string;
  /** 核对号码用的页面，不显示 */
  source: string;
  /** 热线自己或主管部门写明全天有人接，而且没有别的官方说法相反，才写 */
  always?: boolean;
};

export const HELP: Record<Region, { emergency: readonly Emergency[]; lines: readonly HelpLine[] }> = {
  JP: {
    emergency: [{ tel: "119", for: "medical" }, { tel: "110", for: "police" }],
    lines: [
      { id: "jpYorisoi", tel: "0120-279-338", site: "https://www.since2011.net/yorisoi/", source: "https://www.mhlw.go.jp/mamorouyokokoro/soudan/tel/", always: true },
      // 厚生劳动省的页面写 24 小时，但热线自己的官网写着接听时间缩短了，以官网为准
      { id: "jpSos", tel: "0120-061-338", site: "https://www.lifelink.or.jp/inochisos/", source: "https://www.lifelink.or.jp/inochisos/" },
      { id: "jpTell", tel: "0800-300-8355", site: "https://telljp.com/lifeline/", source: "https://telljp.com/lifeline/" },
      { id: "jpDv", tel: "#8008", site: "https://www.gender.go.jp/policy/no_violence/dv_navi/index.html", source: "https://www.gender.go.jp/policy/no_violence/dv_navi/index.html" },
    ],
  },
  CN: {
    emergency: [{ tel: "120", for: "medical" }, { tel: "110", for: "police" }],
    lines: [{ id: "cn12356", tel: "12356", source: "https://www.news.cn/politics/20250508/b45e439c15bb4732858ad5c7640e9ba9/c.html" }],
  },
  TW: {
    emergency: [{ tel: "119", for: "medical" }, { tel: "110", for: "police" }],
    lines: [{ id: "tw1925", tel: "1925", source: "https://findahelpline.com/countries/tw", always: true }],
  },
  HK: {
    emergency: [{ tel: "999", for: "all" }],
    lines: [{ id: "hk18111", tel: "18111", site: "https://www.shallwetalk.hk/zh/", source: "https://www.shallwetalk.hk/zh/" }],
  },
  KR: {
    emergency: [{ tel: "119", for: "medical" }, { tel: "112", for: "police" }],
    lines: [
      { id: "kr109", tel: "109", site: "https://www.129.go.kr/109", source: "https://www.129.go.kr/109", always: true },
      { id: "kr1577", tel: "1577-0199", source: "https://www.129.go.kr/109", always: true },
      { id: "kr1366", tel: "1366", site: "https://www.women1366.kr/", source: "https://www.women1366.kr/" },
    ],
  },
  US: {
    emergency: [{ tel: "911", for: "all" }],
    lines: [
      { id: "us988", tel: "988", site: "https://988lifeline.org/", source: "https://www.nimh.nih.gov/health/find-help", always: true },
      { id: "usDv", tel: "1-800-799-7233", site: "https://www.thehotline.org/", source: "https://www.thehotline.org/" },
    ],
  },
  CA: {
    emergency: [{ tel: "911", for: "all" }],
    lines: [{ id: "ca988", tel: "9-8-8", site: "https://988.ca/", source: "https://988.ca/" }],
  },
  GB: {
    emergency: [{ tel: "999", for: "all" }],
    lines: [
      { id: "gbSamaritans", tel: "116 123", site: "https://www.samaritans.org/how-we-can-help/contact-samaritan/", source: "https://www.samaritans.org/how-we-can-help/contact-samaritan/", always: true },
      { id: "gbDv", tel: "0808 2000 247", site: "https://www.nationaldahelpline.org.uk/", source: "https://www.gov.uk/guidance/domestic-abuse-how-to-get-help", always: true },
    ],
  },
  AU: {
    emergency: [{ tel: "000", for: "all" }],
    lines: [
      { id: "auLifeline", tel: "13 11 14", site: "https://www.lifeline.org.au/", source: "https://www.lifeline.org.au/", always: true },
      { id: "auRespect", tel: "1800 737 732", site: "https://1800respect.org.au/", source: "https://1800respect.org.au/", always: true },
    ],
  },
  // 欧洲多数国家通用 112，其他地方写明要打当地的号码
  OTHER: { emergency: [{ tel: "112", for: "all" }], lines: [] },
};

/** 按国家找各地热线的网站，每个地区最后都放 */
export const FINDER = "https://findahelpline.com/";

/** tel: 链接。# 要转义，不然会被当成页内跳转 */
export const dial = (tel: string) => `tel:${tel.replace(/[\s-]/g, "").replace("#", "%23")}`;

const HOME: Record<Locale, Region> = { "zh-Hans": "CN", ja: "JP", ko: "KR", en: "OTHER" };
const ZONES: readonly [Region, RegExp][] = [
  ["JP", /^(Asia\/Tokyo|Japan)$/],
  ["CN", /^(Asia\/(Shanghai|Urumqi|Chongqing|Chungking|Harbin|Kashgar)|PRC)$/],
  ["TW", /^(Asia\/Taipei|ROC)$/],
  ["HK", /^(Asia\/Hong_Kong|Hongkong)$/],
  ["KR", /^(Asia\/Seoul|ROK)$/],
  ["GB", /^(Europe\/(London|Belfast)|GB)$/],
  ["AU", /^Australia\//],
  ["CA", /^(Canada\/.+|America\/(Toronto|Montreal|Vancouver|Edmonton|Calgary|Winnipeg|Regina|Halifax|St_Johns|Moncton|Whitehorse|Yellowknife|Iqaluit|Glace_Bay|Goose_Bay))$/],
  ["US", /^(US\/.+|Pacific\/Honolulu|America\/(New_York|Detroit|Chicago|Denver|Boise|Phoenix|Los_Angeles|Anchorage|Juneau|Sitka|Nome|Yakutat|Adak|Menominee|Louisville|Indianapolis|Indiana\/.+|Kentucky\/.+|North_Dakota\/.+))$/],
];

/**
 * 先猜一个国家或地区：看设备的时区，在别处生活的人才能看到当地的号码。只在浏览器里算，不查也不发送位置。
 * 读不到时区时（包括在服务器上渲染）按界面语言。时区不在列表里就给通用的那一份，不拿界面语言去猜。
 */
export function guessRegion(timeZone: string | undefined, locale: Locale): Region {
  if (!timeZone || /^(UTC|Etc\/)/.test(timeZone)) return HOME[locale];
  return ZONES.find(([, zone]) => zone.test(timeZone))?.[0] ?? "OTHER";
}
