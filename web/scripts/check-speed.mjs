// 检查网页有没有变重、变慢：先 pnpm build，再 pnpm speed。超过上限就算失败，在 CI 里每次都跑。
// 只看打开页面时要下载什么、服务器多久给出网页，不需要后端，也不收集任何人的数据。真机和公网速度要另外量。
import { spawn } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gzipSync } from "node:zlib";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(web, ".next");
const port = 3919;
const base = `http://127.0.0.1:${port}`;

/** 压缩后的 KB。比现在的数字略宽一点；要调高之前，先看看是不是多引入了东西 */
const LIMIT = { js: 168, html: 20, text: 56, css: 24 };
/** 个别页面的网页可以大一点：雷诺曼的 36 张牌、塔罗的 100 个问题、知识库的整份目录都写在网页里，这正是它们要给人看的内容。
 *  雷诺曼 2026-12-28 从 22 调到 23：牌堆直接写进网页，不用等接口，打开时下面的说明不会往下跳。
 *  情绪词表的 90 个词和解释也都写在网页里，2026-12-29 量到 21.8。
 *  知识库同一天从 22 调到 23：目录多了两页。没有后端时这一页约 22 KB，后端开着只有 15 KB。CI 没有后端，在本机量之前先停掉后端 */
const HTML_LIMIT = { "/lenormand": 23, "/tarot/questions": 22, "/library": 23, "/feelings": 23 };
/** 服务器在本机给出网页的时间（毫秒），20 次里第 19 慢的 */
const LIMIT_MS = 200;

const PAGES = ["", "/explore", "/community", "/talk", "/me", "/login", "/practice", "/practice/breathing", "/practice/thought-record", "/practice/worry-time", "/tarot/guide", "/tarot/cards/lovers", "/zodiac", "/zodiac/aries", "/outlook", "/library", "/sky", "/quiz/boundaries", "/tarot/daily", "/astro-dice", "/lenormand", "/match", "/chart", "/wheel", "/numerology", "/love", "/love/silence", "/tarot/questions", "/comfort", "/someone-to-talk-to", "/feelings", "/feeling-down"];
const problems = [];
const kb = (body) => gzipSync(body).length / 1024;
const show = (n) => n.toFixed(0).padStart(4);

async function check() {
  const files = readdirSync(path.join(out, "static"), { recursive: true, encoding: "utf8" }).filter((f) => f.endsWith(".js"));
  const heavy = files.filter((f) => /WebGLRenderer/.test(readFileSync(path.join(out, "static", f), "utf8")));
  if (heavy.length) problems.push(`又打包进了 three.js（约 170 KB）：${heavy.join("、")}。星空用 2D 画布就够`);

  let texts;
  console.log("页面                    脚本   网页  样式（压缩后 KB）  第 95% 响应（毫秒）");
  for (const page of PAGES) {
    const url = `${base}/ja${page}`;
    const times = [];
    let html = "";
    for (let i = 0; i < 20; i++) {
      const start = performance.now();
      const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
      times.push(performance.now() - start);
      html = await res.text();
      // 没开放的页面不用看
      if (res.status !== 200) { if (res.status >= 500) problems.push(`${page || "/"}：状态 ${res.status}`); html = ""; break; }
    }
    if (!html) continue;
    const p95 = times.sort((a, b) => a - b)[18];
    const of = (tag, attr, ext) => new Set([...html.matchAll(new RegExp(`<${tag}\\b[^>]*\\b${attr}="(/_next/static/[^"?]+\\.${ext})[^>]*>`, "g"))].filter((m) => !/noModule/i.test(m[0])).map((m) => m[1]));
    const size = (list) => [...list].reduce((n, f) => n + kb(readFileSync(path.join(out, f.slice("/_next/".length)))), 0);
    const now = { js: size(of("script", "src", "js")), html: kb(html), css: size(of("link", "href", "css")) };
    console.log(`${(page || "/").padEnd(22)}${show(now.js)}   ${show(now.html)}  ${show(now.css)}                ${show(p95)}`);
    for (const [what, name] of [["js", "脚本"], ["html", "网页"], ["css", "样式"]]) {
      const limit = (what === "html" && HTML_LIMIT[page]) || LIMIT[what];
      if (now[what] > limit) problems.push(`${page || "/"}：${name} ${now[what].toFixed(1)} KB，上限 ${limit} KB`);
    }
    if (p95 > LIMIT_MS) problems.push(`${page || "/"}：响应 ${p95.toFixed(0)} 毫秒，上限 ${LIMIT_MS} 毫秒`);
    if (now.js === 0) problems.push(`${page || "/"}：没有找到脚本，检查的办法可能失效了`);

    // 月白和夜空两套图不能都提前下载
    const early = [...html.matchAll(/<link\b[^>]*rel="preload"[^>]*as="image"[^>]*>/g)].map((m) => m[0]);
    if (early.length > 1) problems.push(`${page || "/"}：提前下载了 ${early.length} 张图。随主题变的图用 ThemedArt，不要写 preload`);
    const eager = [...html.matchAll(/<img\b[^>]*>/g)].map((m) => m[0]).filter((img) => /theme-(moon|night)-only/.test(img) && !/loading="lazy"/.test(img));
    if (eager.length) problems.push(`${page || "/"}：有 ${eager.length} 张随主题变的图没有按需加载，两套会一起下载`);
    texts ??= /src="(\/texts\/)ja\.[^"]+"/.exec(html)?.[1];
  }

  if (!texts) problems.push("网页里没有引入 /texts/ 的文字文件");
  for (const locale of ["zh-Hans", "ja", "en", "ko"]) {
    const src = /src="(\/texts\/[^"]+)"/.exec(await (await fetch(`${base}/${locale}`)).text())?.[1];
    if (!src) continue;
    const res = await fetch(base + src);
    const size = kb(await res.text());
    console.log(`文字 ${locale.padEnd(17)}${show(size)}`);
    if (size > LIMIT.text) problems.push(`${locale} 的文字文件 ${size.toFixed(0)} KB，上限 ${LIMIT.text} KB。很少有人看的内容不要放进 dict.ts`);
    if (!/immutable/.test(res.headers.get("cache-control") ?? "")) problems.push(`${locale} 的文字文件没有长期缓存`);
  }
}

if (!existsSync(path.join(out, "BUILD_ID"))) throw new Error("先运行 pnpm build");
const server = spawn(process.execPath, [path.join(web, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: web, env: { ...process.env, KEEP_BUILD: "1" }, stdio: ["ignore", "ignore", "inherit"] });
try {
  for (let i = 0; ; i++) {
    if (server.exitCode !== null) throw new Error("网站没有启动，先运行 pnpm build");
    if (await fetch(`${base}/robots.txt`).then((r) => r.ok, () => false)) break;
    if (i > 60) throw new Error("网站 30 秒内没有启动");
    await new Promise((r) => setTimeout(r, 500));
  }
  await check();
  for (const p of problems) console.log(`问题  ${p}`);
  console.log(`问题 ${problems.length} 个`);
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server.kill();
}
