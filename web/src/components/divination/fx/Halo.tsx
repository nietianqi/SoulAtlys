import fx from "./fx.module.css";

const steps = Array.from({ length: 12 }, (_, i) => i * 30);

/** 牌、签、星座背后的星盘光环。默认转半圈后停住；给了 casting 就由它控制转和停，停下后不再占用显卡 */
export function Halo({ casting, className = "" }: { casting?: boolean; className?: string }) {
  return (
    <span aria-hidden="true" className={`${fx.halo} ${casting === undefined ? fx.settle : casting ? fx.casting : `${fx.casting} ${fx.paused}`} ${className}`}>
      <span className={fx.glow} />
      <svg viewBox="-100 -100 200 200">
        <circle r="97" strokeOpacity=".8" />
        <circle r="90" strokeWidth="5" strokeDasharray="1 6.854" strokeOpacity=".7" />
        <circle r="83" strokeWidth=".6" />
        {steps.map((a) => (
          <path key={a} transform={`rotate(${a})`} d="M0-97l2.4 7L0-83l-2.4-7z" fill="currentColor" stroke="none" />
        ))}
      </svg>
      <svg viewBox="-100 -100 200 200" strokeWidth=".8" strokeOpacity=".65">
        <path d="M0-76L65.8 38H-65.8z" />
        <path d="M0 76L65.8-38H-65.8z" />
        <circle r="76" />
        <circle r="38" strokeDasharray="2 3" />
      </svg>
    </span>
  );
}
