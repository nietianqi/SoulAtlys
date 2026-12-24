// 月相的名称和画法。不依赖天文库，浏览器里也能用。角度是月亮比太阳多走了多少度：0 新月，90 上弦，180 满月，270 下弦。

/** 八个月相里的第几个：0 新月，1 蛾眉月，2 上弦，3 盈凸月，4 满月，5 亏凸月，6 下弦，7 残月。月亮一天走约 12 度，前后半天内算正好 */
export function phaseIndex(angle: number): number {
  const quarter = Math.round(angle / 90);
  if (Math.abs(angle - quarter * 90) <= 6.1) return (quarter % 4) * 2;
  return Math.floor(angle / 90) * 2 + 1;
}

/** 被照亮的比例，0～100 */
export const litPercent = (angle: number) => Math.round((50 * (1 - Math.cos((angle * Math.PI) / 180))));

/** 亮面的 SVG 路径，圆心在原点，半径 r。按北半球看到的样子：变圆时右边亮，变缺时左边亮 */
export function litPath(angle: number, r: number): string {
  const waxing = angle < 180;
  const a = waxing ? angle : 360 - angle;
  const rx = Math.abs(Math.cos((a * Math.PI) / 180)) * r;
  const limb = waxing ? 1 : 0;
  const edge = (a < 90 ? 0 : 1) ^ (waxing ? 0 : 1);
  return `M0 ${-r}A${r} ${r} 0 0 ${limb} 0 ${r}A${rx.toFixed(3)} ${r} 0 0 ${edge} 0 ${-r}Z`;
}
