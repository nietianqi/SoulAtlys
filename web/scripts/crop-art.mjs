// 从效果图裁出插画素材（开发期临时素材）。
// 效果图约 1.2 倍分辨率，正式版请让设计导出 3 倍透明底素材后替换 public/art 下的同名文件。
// 用法：node scripts/crop-art.mjs
import { createRequire } from "node:module";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const require = createRequire(createRequire(import.meta.url).resolve("next/package.json"));
const sharp = require("sharp");

const sources = {
  moon: path.join(root, "SoulAtlys_MoonWhite.png"),
  night: path.join(root, "SoulAtlys_SkyBlack.png"),
};

// [名称, x, y, 宽, 高]，坐标基于 1536×1024 的效果图
const crops = [
  ["hero-moon", 270, 112, 168, 156],
  ["hero-lake", 22, 282, 471, 100],
  ["icon-tarot", 38, 470, 108, 108],
  ["icon-assess", 150, 470, 108, 108],
  ["icon-listen", 264, 470, 110, 108],
  ["icon-counsel", 378, 470, 110, 108],
  ["banner-cards", 240, 642, 232, 152],
  ["draw-stage", 540, 444, 456, 384],
  ["card-17", 1153, 147, 251, 400],
];

for (const [theme, file] of Object.entries(sources)) {
  const out = path.join(here, "..", "public", "art", theme);
  mkdirSync(out, { recursive: true });
  for (const [name, left, top, width, height] of crops) {
    await sharp(file)
      .extract({ left, top, width, height })
      .webp({ quality: 90 })
      .toFile(path.join(out, `${name}.webp`));
  }
  console.log(`${theme}: ${crops.length} files`);
}
