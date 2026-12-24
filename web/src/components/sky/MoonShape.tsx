import { litPath } from "@/lib/moon";

/** 按实际角度画出来的月相 */
export function MoonShape({ angle, size, className }: { angle: number; size: number; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="-52 -52 104 104" width={size} height={size} className={className}>
      <circle r={50} fill="var(--hero-from)" stroke="#d9b878" strokeOpacity={0.6} strokeWidth={1.5} />
      <path d={litPath(angle, 49)} fill="#f3dfaa" />
    </svg>
  );
}
