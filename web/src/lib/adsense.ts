/** AdSense 的发布商编号，用来验证网站归属（页头标记和 /ads.txt）和页尾的固定广告位。激励广告的单元在后端的 UNLOCK_AD_UNIT 里 */
export function adsenseClient(value = process.env.NEXT_PUBLIC_ADSENSE_CLIENT): string | null {
  if (!value) return null;
  if (!/^ca-pub-\d{10,20}$/.test(value)) throw new Error("NEXT_PUBLIC_ADSENSE_CLIENT 应写成 ca-pub-发布商编号");
  return value;
}

/** 页尾固定广告位用的展示广告单元编号。不填就没有固定广告位 */
export function displaySlot(value = process.env.NEXT_PUBLIC_ADSENSE_DISPLAY): string | null {
  if (!value) return null;
  if (!/^\d{6,20}$/.test(value)) throw new Error("NEXT_PUBLIC_ADSENSE_DISPLAY 应写成展示广告单元的数字编号");
  return value;
}

/** ads.txt 声明谁可以卖本站的广告。最后一段是谷歌固定的认证编号 */
export const adsTxt = (client: string) => `google.com, ${client.replace("ca-", "")}, DIRECT, f08c47fec0942fa0\n`;
