/** 星体走到自己星座数起的第几宫时，这一周可以留意什么。宫位写生活里的事，不写会发生什么 */
export type HouseText = { area: string; sun: string; mercury: string; venus: string; mars: string; moon: string; step: string };

export type SkyText = {
  /** 月亮在白羊座到双鱼座时，适合怎么过 */
  moonIn: string[];
  /** 第 1 宫到第 12 宫 */
  houses: HouseText[];
};
