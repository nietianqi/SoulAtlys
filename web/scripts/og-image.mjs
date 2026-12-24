// 生成分享卡片的图片 public/og.png（1200×630，四种语言共用，所以只写品牌名）。
// 用法：node scripts/og-image.mjs。文字用本机字体，换电脑重新生成时看一眼效果。
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(here, "..", "..");
const require = createRequire(createRequire(import.meta.url).resolve("next/package.json"));
const sharp = require("sharp");

const width = 1200;
const height = 630;
// 效果图中间那台手机里的三张牌
const crop = { left: 540, top: 440, width: 446, height: 384 };
const art = { width: 700, height: Math.round((700 * crop.height) / crop.width) };

// 四边淡出，和底色接上
const fade = Buffer.from(`<svg width="${art.width}" height="${art.height}">
  <defs>
    <linearGradient id="x"><stop offset="0" stop-color="#000"/><stop offset=".16" stop-color="#fff"/></linearGradient>
    <linearGradient id="y" x2="0" y2="1"><stop offset="0" stop-color="#000"/><stop offset=".08" stop-color="#fff"/><stop offset=".84" stop-color="#fff"/><stop offset="1" stop-color="#000"/></linearGradient>
    <mask id="mx"><rect width="100%" height="100%" fill="url(#x)"/></mask>
    <mask id="my"><rect width="100%" height="100%" fill="url(#y)"/></mask>
  </defs>
  <g mask="url(#mx)"><rect width="100%" height="100%" fill="#fff" mask="url(#my)"/></g>
</svg>`);
const cards = await sharp(path.join(root, "SoulAtlys_SkyBlack.png")).extract(crop).resize(art.width, art.height, { kernel: "lanczos3" })
  .ensureAlpha().composite([{ input: fade, blend: "dest-in" }]).png().toBuffer();

const star = "M0-46C3-8 8-3 46 0 8 3 3 8 0 46-3 8-8 3-46 0-8-3-3-8 0-46Z";
const text = Buffer.from(`<svg width="${width}" height="${height}">
  <path d="${star}" transform="translate(118 262)" fill="#f3dfaa"/>
  <text x="72" y="392" font-family="Georgia, 'Noto Serif', serif" font-size="96" fill="#f6f1e4">SoulAtlys</text>
</svg>`);

await sharp({ create: { width, height, channels: 3, background: "#04050a" } })
  .composite([{ input: cards, left: width - art.width, top: Math.round((height - art.height) / 2) }, { input: text, left: 0, top: 0 }])
  .png({ palette: true, quality: 90 })
  .toFile(path.join(here, "..", "public", "og.png"));
