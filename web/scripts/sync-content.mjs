// 把要由网页直接输出的公开内容从后端复制过来：pnpm sync。内容以后端的 content 目录为准，改了那边就跑一次。
// 忘了跑时 src/lib/tarotCards.test.ts 会失败。测评不复制：没有复核的测评不能公开，只能从接口拿。
import { copyFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const at = (path) => fileURLToPath(new URL(path, import.meta.url));
for (const locale of ["zh-Hans", "ja", "en", "ko"]) {
  mkdirSync(at(`../src/content/shared/${locale}`), { recursive: true });
  for (const name of ["tarot", "spreads", "lenormand", "lots", "match", "numerology"]) {
    copyFileSync(at(`../../server/src/main/resources/content/${locale}/${name}.json`), at(`../src/content/shared/${locale}/${name}.json`));
  }
}
