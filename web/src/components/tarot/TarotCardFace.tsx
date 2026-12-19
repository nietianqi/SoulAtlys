import { ThemedArt } from "@/components/art/ThemedArt";
import type { TarotCard } from "@/lib/types";

// 每张大阿尔卡那的中心符号（简化线稿，正式插画到位前的替代）。有插画的牌（目前只有 XVII 星星）直接用插画。
const symbols: Record<number, string> = {
  0: "M92 52a10 10 0 1 1 0 20 10 10 0 0 1 0-20ZM56 120c10-14 26-12 30-26s14-14 26-14",
  1: "M56 92h48M80 52v64M66 66l28 28M94 66 66 94",
  2: "M64 56h32v64H64zM80 56v64M70 76a10 10 0 0 0 20 0",
  3: "M80 56c14 0 24 10 24 24S94 104 80 104 56 94 56 80M80 104v16M70 112h20",
  4: "M58 70h44v44H58zM58 70l22-16 22 16",
  5: "M80 52v68M66 66h28M70 80h20M60 120h40",
  6: "M80 112C62 98 52 88 52 76a14 14 0 0 1 28-6 14 14 0 0 1 28 6c0 12-10 22-28 36Z",
  7: "M56 104h48l-8-30H64zM64 120a6 6 0 1 0 0-12M96 120a6 6 0 1 0 0-12",
  8: "M60 84c0-14 10-24 20-24s20 10 20 24-10 24-20 24-20-10-20-24ZM80 60V48M68 52l12-8 12 8",
  9: "M98 52v72M64 74h24l-4 26H68zM76 100v8",
  10: "M80 50a30 30 0 1 1 0 60 30 30 0 0 1 0-60ZM80 50v60M50 80h60M59 59l42 42M101 59l-42 42",
  11: "M80 50v70M60 64h40M60 64l-8 22h16zM100 64l-8 22h16z",
  12: "M80 52v30M66 60h28M80 82l-14 34M80 82l14 34",
  13: "M60 112h40M80 112V70M70 82h20M80 70c-8-10-8-18 0-22 8 4 8 12 0 22Z",
  14: "M62 58h18v20H62zM80 98h18v20H80zM80 68c10 0 10 30 0 30",
  15: "M60 60c8 10 32 10 40 0M66 76h28M80 76v40M64 116h32",
  16: "M68 56h24v64H68zM68 56l12-10 12 10M74 76h12M74 92h12M100 52l-12 14",
  17: "M80 46l6 26 26 8-26 8-6 26-6-26-26-8 26-8z",
  18: "M92 54a28 28 0 1 0 0 52 22 22 0 1 1 0-52Z",
  19: "M80 62a18 18 0 1 1 0 36 18 18 0 0 1 0-36ZM80 46v8M80 106v8M46 80h8M106 80h8M56 56l6 6M98 98l6 6M56 104l6-6M98 62l6-6",
  20: "M60 70h40M64 70c0-14 32-14 32 0M80 70v40M66 110h28M100 54l10-6",
  21: "M80 48c20 0 32 14 32 32s-12 32-32 32-32-14-32-32 12-32 32-32Zm0 18a14 14 0 1 0 0 28 14 14 0 0 0 0-28Z",
};

export function TarotCardFace({ card, width = 220 }: { card: Pick<TarotCard, "number" | "roman" | "name" | "nameEn">; width?: number }) {
  const height = Math.round(width * 1.6);
  const label = `${card.roman} ${card.name}`;

  if (card.number === 17) {
    return (
      <div role="img" aria-label={label} className="overflow-hidden rounded-[18px] shadow-[0_18px_50px_rgba(40,50,120,0.28)]" style={{ width, height }}>
        <ThemedArt name="card-17" width={width} height={height} blend={false} className="size-full object-cover" priority />
      </div>
    );
  }

  return (
    <svg role="img" aria-label={label} viewBox="0 0 160 256" width={width} height={height} className="drop-shadow-[0_18px_40px_rgba(40,50,120,0.3)]">
      <defs>
        <linearGradient id="gold" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f6e3b4" />
          <stop offset="0.5" stopColor="#c89d55" />
          <stop offset="1" stopColor="#f2d9a0" />
        </linearGradient>
        <linearGradient id="field-moon" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1d2768" />
          <stop offset="0.6" stopColor="#5767c2" />
          <stop offset="1" stopColor="#b9c2ef" />
        </linearGradient>
        <linearGradient id="field-night" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#050507" />
          <stop offset="0.7" stopColor="#15151d" />
          <stop offset="1" stopColor="#2a2a33" />
        </linearGradient>
      </defs>
      <rect x="3" y="3" width="154" height="250" rx="14" className="fill-[#f4f2fb] night:fill-[#0b0b0e]" stroke="url(#gold)" strokeWidth="3" />
      <rect x="12" y="12" width="136" height="232" rx="9" className="fill-[url(#field-moon)] night:fill-[url(#field-night)]" stroke="url(#gold)" strokeWidth="1.2" />
      {[
        [30, 40, 1.2],
        [126, 52, 1.6],
        [42, 150, 1],
        [120, 140, 1.3],
        [104, 30, 0.9],
        [30, 112, 1.1],
      ].map(([x, y, r]) => (
        <circle key={`${x}-${y}`} cx={x} cy={y} r={r} fill="#fff6dd" />
      ))}
      <g fill="none" stroke="url(#gold)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" transform="translate(0 18)">
        <path d={symbols[card.number] ?? symbols[17]} />
      </g>
      <path d="M12 200c24-10 44-4 68-10s44-2 68 6v48H12z" className="fill-white/25 night:fill-white/5" />
      <path d="M34 214h92M50 224h60M62 233h36" stroke="#fff6dd" strokeOpacity="0.5" strokeWidth="1.2" />
      <rect x="54" y="6" width="52" height="20" rx="10" className="fill-[#f4f2fb] night:fill-[#0b0b0e]" stroke="url(#gold)" strokeWidth="1.5" />
      <text x="80" y="20.5" textAnchor="middle" fontSize="11" fontFamily="Georgia, serif" className="fill-[#3a3f73] night:fill-[#e9cf98]">
        {card.roman}
      </text>
    </svg>
  );
}
