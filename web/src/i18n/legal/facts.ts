import type { Locale } from "../config";

/** 四种语言写法一样时直接填一个字符串，不一样时按语言分别填 */
export type Fact = string | Record<Locale, string>;

export type FactKey = "operator" | "address" | "email" | "effective" | "court" | "hosting";

/**
 * 服务条款和隐私政策里代码查不到、要由运营者确定的信息。
 * 留空时页面上用醒目的「待填」代替，不要猜着填。仓库是公开的，不要填个人邮箱。
 */
export const facts: Record<FactKey, Fact> = {
  /** 运营主体：公司名或个人姓名 */
  operator: "",
  /** 运营主体所在地 */
  address: "",
  /** 对外联系邮箱，要能收信 */
  email: "support@soulatlys.com",
  /** 生效日期，例如 2027-01-15 */
  effective: "",
  /** 争议的管辖法院 */
  court: "",
  /** 服务器和数据库所在地、托管商、数据库备份保存多久 */
  hosting: "",
};

/** 页首的「草稿」提示。上面都填好、专业人士审阅完之后改成 false */
export const draft = true;
