import Image from "next/image";

export type ArtName =
  | "hero-moon"
  | "hero-lake"
  | "icon-tarot"
  | "icon-assess"
  | "icon-listen"
  | "icon-counsel"
  | "banner-cards"
  | "draw-stage"
  | "card-17";

type Props = {
  name: ArtName;
  width: number;
  height: number;
  alt?: string;
  className?: string;
  /** 素材带底色，默认按主题混合去底；整块场景图（湖面、牌面）可以关闭 */
  blend?: boolean;
  /** 一打开就看得到的大图，先于其他图片下载 */
  priority?: boolean;
};

/**
 * 同一位置放月白、夜空两张图，由 CSS 按当前主题显示其中一张，切换主题不需要重新渲染。
 * 服务端不知道用户选了哪个主题，所以不能提前预加载（会把两张都下载）。两张都写成 lazy：没显示的那张浏览器不会去取，切换主题时才取。
 */
export function ThemedArt({ name, width, height, alt = "", className = "", blend = true, priority }: Props) {
  const base = `${blend ? "art " : ""}${className}`;
  const first = priority ? ("high" as const) : undefined;
  return (
    <>
      <Image
        src={`/art/moon/${name}.webp`}
        width={width}
        height={height}
        alt={alt}
        fetchPriority={first}
        className={`theme-moon-only ${base}`}
      />
      <Image
        src={`/art/night/${name}.webp`}
        width={width}
        height={height}
        alt={alt}
        fetchPriority={first}
        className={`theme-night-only ${base}`}
      />
    </>
  );
}
