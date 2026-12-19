import { charCount, fitFontSize, isSameName } from "@/lib/divination";
import type { LenormandCard } from "@/lib/types";

const stars: [number, number, number][] = [
  [26, 34, 1.1],
  [128, 44, 1.4],
  [36, 128, 0.9],
  [122, 120, 1.2],
  [100, 26, 0.8],
];

/**
 * 雷诺曼牌面。正式插画到位前用编号、牌名和金色边框表示，和塔罗牌面同一套配色。
 * faceDown 时显示牌背。
 */
export function LenormandCardFace({
  card,
  width = 140,
  faceDown = false,
}: {
  card?: Pick<LenormandCard, "number" | "name" | "nameEn">;
  width?: number;
  faceDown?: boolean;
}) {
  const height = Math.round(width * 1.5);
  const label = faceDown || !card ? undefined : `${card.number} ${card.name}`;
  // 牌名放在约 124 宽的区域里：中文两字最大，长的英文、日文名字缩小
  const nameSize = card ? fitFontSize(card.name, 124, charCount(card.name) > 2 ? 22 : 26, 11, 0.15) : 0;
  const showEn = card ? !isSameName(card.name, card.nameEn) : false;

  return (
    <svg
      role={label ? "img" : undefined}
      aria-label={label}
      aria-hidden={label ? undefined : true}
      viewBox="0 0 160 240"
      width={width}
      height={height}
      className="drop-shadow-[0_16px_36px_rgba(40,50,120,0.28)] night:drop-shadow-[0_16px_36px_rgba(0,0,0,0.6)]"
    >
      <defs>
        <linearGradient id="ln-gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3b4" />
          <stop offset="0.5" stopColor="#c89d55" />
          <stop offset="1" stopColor="#f2d9a0" />
        </linearGradient>
        <linearGradient id="ln-field-moon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d2768" />
          <stop offset="0.65" stopColor="#5767c2" />
          <stop offset="1" stopColor="#b9c2ef" />
        </linearGradient>
        <linearGradient id="ln-field-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050507" />
          <stop offset="0.7" stopColor="#15151d" />
          <stop offset="1" stopColor="#2a2a33" />
        </linearGradient>
        <pattern id="ln-back" width="16" height="16" patternUnits="userSpaceOnUse">
          <path d="M8 2l1.6 4.4L14 8l-4.4 1.6L8 14l-1.6-4.4L2 8l4.4-1.6z" fill="#f3dfaa" fillOpacity="0.35" />
        </pattern>
      </defs>

      <rect x="3" y="3" width="154" height="234" rx="13" className="fill-[#f4f2fb] night:fill-[#0b0b0e]" stroke="url(#ln-gold)" strokeWidth="3" />
      <rect x="11" y="11" width="138" height="218" rx="8" className="fill-[url(#ln-field-moon)] night:fill-[url(#ln-field-night)]" stroke="url(#ln-gold)" strokeWidth="1.2" />

      {faceDown || !card ? (
        <>
          <rect x="11" y="11" width="138" height="218" rx="8" fill="url(#ln-back)" />
          <circle cx="80" cy="120" r="30" fill="none" stroke="url(#ln-gold)" strokeWidth="1.6" />
          <circle cx="80" cy="120" r="22" fill="none" stroke="url(#ln-gold)" strokeWidth="0.8" strokeOpacity="0.7" />
          <path d="M80 100l4 16 16 4-16 4-4 16-4-16-16-4 16-4z" fill="url(#ln-gold)" />
        </>
      ) : (
        <>
          {stars.map(([x, y, r]) => (
            <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff6dd" />
          ))}
          <circle cx="80" cy="96" r="34" fill="none" stroke="url(#ln-gold)" strokeWidth="1.6" />
          <circle cx="80" cy="96" r="27" fill="none" stroke="url(#ln-gold)" strokeWidth="0.7" strokeOpacity="0.7" />
          <text x="80" y="108" textAnchor="middle" fontSize="34" fontFamily="Georgia, serif" fill="url(#ln-gold)">
            {card.number}
          </text>
          <text
            x="80"
            y={showEn ? 166 : 174}
            textAnchor="middle"
            fontSize={nameSize}
            fontWeight="700"
            letterSpacing={Math.round(nameSize * 0.15)}
            fill="#fff6dd"
            style={{ fontFamily: "var(--font-serif)" }}
          >
            {card.name}
          </text>
          {showEn && (
            <text x="80" y="186" textAnchor="middle" fontSize="9" letterSpacing="2.5" fill="#fff6dd" fillOpacity="0.75" fontFamily="Georgia, serif">
              {card.nameEn.toUpperCase()}
            </text>
          )}
          <path d="M11 204c24-9 44-3 69-9s44-2 69 6v20a8 8 0 0 1-8 8H19a8 8 0 0 1-8-8z" className="fill-white/25 night:fill-white/5" />
        </>
      )}
    </svg>
  );
}
