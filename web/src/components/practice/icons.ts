import type { IconName } from "@/components/icons";
import type { PracticePath } from "@/lib/practice";

/** 每个练习用自己的图标，在目录里一眼能分开 */
export const PRACTICE_ICONS: Record<PracticePath, IconName> = {
  "/practice/breathing": "wind",
  "/practice/muscle-relaxation": "body",
  "/practice/grounding": "eye",
  "/practice/cognitive-shuffle": "moon",
  "/practice/thought-record": "pen",
  "/practice/worry-time": "clock",
};
