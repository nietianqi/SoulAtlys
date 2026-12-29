// 检查搜索引擎实际看到的网页：先 pnpm build，再 pnpm seo。
// 不带参数时自己启动刚构建好的网站；也可以检查线上：pnpm seo https://soulatlys.com（只读，不改任何东西）。
// 不需要后端（检查测评开放和下线时用一个假的），看的是第一次返回的网页，和不运行脚本的爬虫看到的一样。
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const remote = process.argv[2]?.replace(/\/+$/, "");
const port = 3917;
const base = remote ?? `http://127.0.0.1:${port}`;
const LOCALES = ["zh-Hans", "ja", "en", "ko"];

/** 正文太少、已经知道要改的页面。只提醒，不算失败；改好以后从这里删掉 */
const THIN = [];
const MIN_TEXT = 60;

const problems = [];
const notes = [];
const bad = (where, what) => problems.push(`${where}：${what}`);

async function get(url, headers = {}) {
  for (let left = 3; ; left--) {
    try {
      const res = await fetch(url, { redirect: "manual", headers, signal: AbortSignal.timeout(15_000) });
      return { status: res.status, headers: res.headers, body: await res.text() };
    } catch (error) {
      if (left <= 1) throw error;
    }
  }
}

/** 同时最多跑 8 个，别把网站压垮 */
async function each(items, work) {
  const queue = [...items];
  await Promise.all(Array.from({ length: 8 }, async () => { for (let item; (item = queue.shift()) !== undefined; ) await work(item); }));
}

const decode = (s) => s.replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
  .replace(/&quot;/g, '"').replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&");

function read(html) {
  const tags = (name) => [...html.matchAll(new RegExp(`<${name}\\b((?:[^>"]|"[^"]*")*)>`, "gi"))].map(([, raw]) =>
    Object.fromEntries([...raw.matchAll(/([\w:-]+)(?:="([^"]*)")?/g)].map(([, k, v]) => [k.toLowerCase(), decode(v ?? "")])));
  const metas = tags("meta");
  const links = tags("link");
  const meta = (key) => metas.find((m) => m.name === key || m.property === key)?.content ?? "";
  const main = /<main\b[^>]*>([\s\S]*)<\/main>/i.exec(html)?.[1] ?? "";
  const strip = (s) => decode(s.replace(/<(script|style|template)\b[\s\S]*?<\/\1>/gi, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
  return {
    lang: tags("html")[0]?.lang,
    title: decode(/<title>([^<]*)<\/title>/i.exec(html)?.[1] ?? ""),
    description: meta("description"),
    // 有的响应会带多个 robots 标记，有一个写了 noindex 就算不收录
    noindex: metas.some((m) => m.name === "robots" && /noindex/i.test(m.content ?? "")),
    canonical: links.filter((l) => l.rel === "canonical").map((l) => l.href),
    alternates: Object.fromEntries(links.filter((l) => l.rel === "alternate" && l.hreflang).map((l) => [l.hreflang, l.href])),
    og: { title: meta("og:title"), url: meta("og:url"), image: meta("og:image") },
    h1: [...html.matchAll(/<h1\b[^>]*>([\s\S]*?)<\/h1>/gi)].map(([, s]) => strip(s)),
    text: strip(main),
    hrefs: tags("a").map((a) => a.href).filter((h) => h?.startsWith("/")).map((h) => h.split(/[?#]/)[0] || "/"),
    noAlt: tags("img").filter((i) => i.alt === undefined).length,
    json: [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/gi)].map(([, s]) => s),
  };
}

async function check() {
  // robots.txt 和站点地图
  const robots = await get(`${base}/robots.txt`);
  const mapUrl = /^sitemap:\s*(\S+)/im.exec(robots.body)?.[1];
  if (robots.status !== 200 || !mapUrl) bad("/robots.txt", `状态 ${robots.status}，${mapUrl ? "有" : "没有"}站点地图地址`);
  const shut = blocked(robots.body);
  if (shut.length) bad("/robots.txt", `对 ${shut.join("、")} 拦住了整个网站。构建时要有 NEXT_PUBLIC_SITE_URL`);
  // 存得太久的话，改了以后搜索引擎很久都看不到新的（2026 年 12 月线上就卡在旧版）
  const kept = Math.max(0, ...[...(robots.headers.get("cache-control") ?? "").matchAll(/max-?age=(\d+)/g)].map(([, n]) => +n));
  if (kept > 86400) bad("/robots.txt", `允许别人存 ${Math.round(kept / 86400)} 天。已经改好的话，到 Cloudflare 清除这个网址的缓存`);
  const site = mapUrl ? new URL(mapUrl).origin : (remote ?? "");
  const xml = (await get(`${base}/sitemap.xml`)).body;
  const entries = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map(([, s]) => ({
    url: /<loc>([^<]+)/.exec(s)?.[1] ?? "",
    alternates: Object.fromEntries([...s.matchAll(/hreflang="([^"]+)"\s+href="([^"]+)"/g)].map(([, l, h]) => [l, h])),
  }));
  const listed = new Map(entries.map((e) => [e.url, e]));
  if (!entries.length) bad("/sitemap.xml", "是空的");
  if (listed.size !== entries.length) bad("/sitemap.xml", "有重复的网址");

  // 清单里的每一页
  const pages = new Map();
  await each(entries, async ({ url, alternates }) => {
    if (!url.startsWith(`${site}/`)) return bad(url, "不是正式域名");
    const at = url.slice(site.length);
    const res = await get(base + at);
    if (res.status !== 200) return bad(at, `状态 ${res.status}`);
    const p = read(res.body);
    pages.set(at, p);
    const locale = at.split("/")[1];
    const route = at.slice(locale.length + 1);
    if (p.lang !== locale) bad(at, `html lang 是 ${p.lang}`);
    if (p.noindex || /noindex/i.test(res.headers.get("x-robots-tag") ?? "")) bad(at, "在站点地图里，却写了 noindex");
    if (p.canonical.length !== 1 || p.canonical[0] !== url) bad(at, `canonical 应该是自己，现在是 ${p.canonical.join("、") || "空"}`);
    if (JSON.stringify(sort(p.alternates)) !== JSON.stringify(sort(alternates))) bad(at, "网页里的语言对照和站点地图不一致");
    if (alternates[locale] !== url) bad(at, "语言对照里没有自己");
    for (const [l, href] of Object.entries(alternates)) {
      if (l === "x-default") continue;
      if (!listed.has(href)) bad(at, `语言对照指向没有发布的 ${href}`);
      else if (listed.get(href).alternates[locale] !== url) bad(at, `${href} 没有指回来`);
    }
    if (!p.description) bad(at, "没有说明");
    if (p.h1.filter(Boolean).length !== 1) bad(at, `应该有一个主标题，现在是 ${JSON.stringify(p.h1)}`);
    if (!p.og.title || p.og.url !== url || !p.og.image) bad(at, "分享卡片的信息不全");
    if (p.noAlt) bad(at, `有 ${p.noAlt} 张图片没有 alt`);
    if (!p.json.length) bad(at, "没有结构化数据");
    for (const text of p.json) {
      try {
        const data = JSON.parse(text);
        for (const { item } of data.itemListElement ?? []) if (!listed.has(item)) bad(at, `面包屑指向没有发布的 ${item}`);
      } catch {
        bad(at, "结构化数据不是合法的 JSON");
      }
    }
    if (p.text.length < MIN_TEXT) (THIN.includes(route) ? notes : problems).push(`${at}：正文只有 ${p.text.length} 个字，搜索引擎看不到内容`);
    const missing = LOCALES.filter((l) => l !== locale && alternates[l] && !p.hrefs.includes(alternates[l].slice(site.length)));
    if (missing.length) bad(at, `页面上没有到 ${missing.join("、")} 的链接`);
  });
  for (const field of ["title", "description"]) {
    const seen = new Map();
    for (const [at, p] of pages) {
      if (seen.has(p[field])) bad(at, `${field === "title" ? "标题" : "说明"}和 ${seen.get(p[field])} 一样`);
      seen.set(p[field], at);
    }
  }

  // 从首页点链接能不能走到每一页；顺便找死链
  for (const locale of LOCALES) {
    const reached = new Set([`/${locale}`]);
    for (const at of reached) for (const href of pages.get(at)?.hrefs ?? []) if (pages.has(href) && href.split("/")[1] === locale) reached.add(href);
    for (const at of pages.keys()) if (at.split("/")[1] === locale && !reached.has(at)) bad(at, "从首页点不到");
  }
  const inside = new Set([...pages.values()].flatMap((p) => p.hrefs).filter((h) => !pages.has(h)));
  await each(inside, async (href) => {
    const { status } = await get(base + href);
    if (status >= 400) bad(href, `站内链接打不开，状态 ${status}`);
  });

  // 没有列进清单的页面都不能收录
  const hidden = routes(path.join(web, "src/app/[locale]")).filter((r) => !pages.has(`/ja${r}`));
  await each(hidden, async (route) => {
    const at = `/ja${route}`;
    const res = await get(base + at);
    if (res.status >= 300) return; // 跳走或者不存在，本来就不会收录
    if (!read(res.body).noindex) bad(at, "没有列进公开清单，却允许收录");
  });
  // 只发布了部分语言的页面：其他语言照常能打开，但不能收录
  const paths = new Set([...pages.keys()].map((at) => at.replace(/^\/[^/]+/, "")));
  const waiting = [...paths].flatMap((route) => LOCALES.map((l) => `/${l}${route}`)).filter((at) => !pages.has(at));
  await each(waiting, async (at) => {
    const res = await get(base + at);
    if (res.status !== 200) bad(at, `这种语言还没发布，但应该能打开，现在是 ${res.status}`);
    else if (!read(res.body).noindex) bad(at, "这种语言还没发布，却允许收录");
  });

  // 练习可以公开阅读，个人登录入口保留在索引之外。直接访问指定语言不能被偏好覆盖。
  for (const lang of LOCALES) {
    const at = `/${lang}/practice/thought-record`;
    const alternate = lang === "ja" ? "ko" : "ja";
    const headers = { cookie: `sa.locale=${alternate}`, "accept-language": alternate };
    const record = await get(base + at, headers);
    const examples = record.body.match(/<details\b[^>]*>[\s\S]*?<\/details>/gi) ?? [];
    if (record.status !== 200 || !pages.has(at) || read(record.body).lang !== lang) bad(at, "指定语言的公开练习不能被偏好覆盖");
    if (examples.filter((html) => (html.match(/<dd\b/gi) ?? []).length === 7).length < 2) bad(at, "首屏 HTML 缺少两份完整的七步示例");
    const hub = `/${lang}/practice`;
    const linked = new Set(pages.get(hub)?.hrefs.filter(href => href.startsWith(hub + "/")));
    const exercises = [...pages.keys()].filter(href => href.startsWith(hub + "/"));
    if (exercises.length !== 6 || exercises.some(href => !linked.has(href))) bad(hub, "六个练习都要能从原始 HTML 直接进入");
    const worry = `${hub}/worry-time`;
    const sheet = await get(base + worry);
    if (!pages.has(worry) || !/<details\b[^>]*>[\s\S]*?<h3\b[^>]*>[\s\S]*?<h3\b[^>]*>[\s\S]*?<\/details>/i.test(sheet.body)) {
      bad(worry, "担忧清单缺少两份可直接阅读的示例");
    }
    // 词表收在可以展开的分类里，词和解释仍要全部写在第一次返回的网页里
    const list = `/${lang}/feelings`;
    const groups = (await get(base + list)).body.match(/<details\b[^>]*>[\s\S]*?<\/details>/gi) ?? [];
    if (!pages.has(list) || groups.length !== 9 || groups.some((html) => (html.match(/<button\b[^>]*aria-pressed/gi) ?? []).length !== 10)) bad(list, "九类、每类十个情绪词要直接写在网页里");
    const login = `/${lang}/login`;
    const res = await get(base + login, headers);
    if (res.status !== 200 || !read(res.body).noindex || pages.has(login)) bad(login, "登录页应可打开且不收录");
  }

  for (const path of ["/", "/login", "/practice/breathing"]) {
    const res = await get(base + path + "?from=test", { cookie: "sa.locale=ko", "accept-language": "ja" });
    const expected = `/ko${path === "/" ? "" : path}?from=test`;
    if (res.status !== 307 || res.headers.get("location") !== expected || !/no-store/.test(res.headers.get("cache-control") ?? "")) {
      bad(path, "语言偏好应优先，保留查询参数且不能缓存");
    }
  }

  // 根路径按浏览器语言跳转；不存在的网址是 404
  for (const [accept, to] of [["", "/en"], ["ja,en;q=0.8", "/ja"], ["ko-KR", "/ko"], ["zh-CN", "/zh-Hans"]]) {
    const res = await get(`${base}/`, { "accept-language": accept });
    if (res.status !== 307 || res.headers.get("location") !== to) bad("/", `浏览器语言“${accept}”应该跳到 ${to}，现在是 ${res.status} ${res.headers.get("location") ?? ""}`);
  }
  // 没写语言的网址按浏览器语言补上；语言写法不对的固定换成正确的
  for (const [from, accept, status, to] of [["/tarot/daily?x=1", "ko-KR", 307, "/ko/tarot/daily?x=1"], ["/library", "fr", 307, "/en/library"], ["/zh-CN/zodiac", "ja", 308, "/zh-Hans/zodiac"], ["/jp", "ko", 308, "/ja"]]) {
    const res = await get(base + from, { "accept-language": accept });
    if (res.status !== status || res.headers.get("location") !== to) bad(from, `浏览器语言“${accept}”应该 ${status} 跳到 ${to}，现在是 ${res.status} ${res.headers.get("location") ?? ""}`);
    if (status === 307 && !/no-store/.test(res.headers.get("cache-control") ?? "")) bad(from, "按语言跳转的结果不能缓存，否则下一个人会跳到别人的语言");
  }
  for (const at of ["/no-such-page", "/no-such-page.html", "/wp-login.php", "/ja/no-such-page", "/ja/love/no-such-topic", "/ja/zodiac/no-such-sign", "/ja/tarot/cards/no-such-card", "/ja/tarot/spreads/no-such-spread", "/ja/japan/no-such-article", "/ja/quiz/no-such-quiz", "/ja/quiz/attachment/results/no-such-result", "/fr"]) {
    const res = await get(base + at);
    // 流式输出的页面开始发送后改不了状态码，Next.js 会改为写上 noindex，效果一样
    if (res.status !== 404 && !read(res.body).noindex) bad(at, `不存在的网址既不是 404 也没有 noindex，现在是 ${res.status}`);
    // 路径本身就对不上的由 global-not-found 显示，文字在网页里；其余的由 [locale]/not-found 在浏览器里显示，这里看不出来
    if (/^\/(?:ja\/)?[\w.-]+$/.test(at) && !res.body.includes("missing-page")) bad(at, "找不到页面时显示的不是自己的页面（components/shell/Missing.tsx）");
  }
  return `站点地图 ${entries.length} 条，其他页面 ${hidden.length} 个，还没发布的语言版本 ${waiting.length} 个，站内链接 ${inside.size} 个`;
}

/**
 * 在后台开放、下线一套测评之后，下一个来的就要看到新的，哪怕正好是搜索引擎。
 * 后端是下面那个假的：先不回应（和没有后端一样），再开放，再下线。第一种语言的第一套测评出过问题，见 quizPublic.ts，所以一定要查它，另外再查一页。
 */
async function checkSwitch() {
  const pages = [["zh-Hans", "intimacy"], ["ja", "boundaries"]];
  const agent = { "user-agent": "Mozilla/5.0 Chrome/130 Mobile (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" };
  for (const [state, open] of [["open", true], ["closed", false], ["open", true]]) {
    backend.state = state;
    const denied = await fetch(`${base}/refresh/quizzes`, { method: "POST" });
    if (denied.status !== 403) bad("/refresh/quizzes", `没有登录应该是 403，现在是 ${denied.status}`);
    const done = await fetch(`${base}/refresh/quizzes`, { method: "POST", headers: { authorization: "Bearer editor" } });
    if (done.status !== 204) bad("/refresh/quizzes", `编辑应该能更新，现在是 ${done.status}`);
    for (const [locale, slug] of pages) {
      const at = `/${locale}/quiz/${slug}`;
      const p = read((await get(base + at, agent)).body);
      if (open === p.noindex) bad(at, open ? "刚开放，第一个来的搜索引擎看到的还是 noindex" : "刚下线，第一个来的搜索引擎还能收录");
      // 搜索标题是另写的（i18n/quizSearch.ts），后端给的名字在正文的大标题里
      if (open && !p.h1.some((h) => h.includes(`${slug} の見出し`))) bad(at, `刚开放，大标题却是“${p.h1.join(" / ")}”`);
      if (open && /[{}]/.test(p.title + p.description)) bad(at, `标题或说明里还有没填的数字：“${p.title}”`);
    }
    const map = (await get(`${base}/sitemap.xml`)).body;
    for (const [locale, slug] of pages) if (map.includes(`/${locale}/quiz/${slug}<`) !== open) bad("/sitemap.xml", `/${locale}/quiz/${slug} ${open ? "刚开放，却没有" : "刚下线，却还在"}`);
  }
}

/** 假的后端，只在检查本机的网站时用。平时不回应，checkSwitch 里才开放和下线测评 */
function fakeBackend() {
  const quiz = (slug, open) => ({
    slug, title: `${slug} の見出し`, direction: "", area: "LOVE", topic: "", questionCount: 1, minutes: 1, version: "v1", glyph: "一", open, kind: "CHOICE", reviewed: open,
    intro: "これは検査用の紹介文です。", reviewer: { name: "検査", qualification: "検査", reviewedOn: "2026-01-01" },
    questions: [{ id: "q1", prompt: "検査", options: [{ label: "はい" }] }], lastAttemptAt: null, dimensions: [], source: null,
  });
  const it = { state: "down" };
  it.server = createServer((req, res) => {
    const open = it.state === "open";
    const slug = /^\/api\/quizzes\/([a-z-]+)$/.exec(req.url)?.[1];
    const body = it.state === "down" ? null
      : req.url === "/api/ops/me" ? { editor: req.headers.authorization === "Bearer editor" }
      : req.url === "/api/quizzes" ? ["intimacy", "boundaries"].map((s) => quiz(s, open))
      : slug && open ? quiz(slug, open) : undefined;
    res.writeHead(body === null ? 503 : body ? 200 : 404, { "content-type": "application/json" }).end(JSON.stringify(body ?? {}));
  });
  return it;
}

/** robots.txt 里被整站拦住的搜索引擎。Cloudflare 会另外拦一些训练 AI 的爬虫，那些不算 */
function blocked(robots) {
  const engines = ["*", "googlebot", "bingbot", "yeti", "baiduspider", "360spider", "sogou web spider"];
  const found = new Set();
  let agents = [];
  let rules = false;
  for (const line of robots.split(/\r?\n/)) {
    const [, key, value] = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line) ?? [];
    if (!key) continue;
    if (/user-agent/i.test(key)) {
      if (rules) agents = [];
      rules = false;
      agents.push(value.trim().toLowerCase());
    } else {
      rules = true;
      if (/^disallow$/i.test(key) && value.trim() === "/") for (const a of agents) if (engines.includes(a)) found.add(a);
    }
  }
  return [...found];
}

const sort = (o) => Object.fromEntries(Object.entries(o).sort(([a], [b]) => (a < b ? -1 : 1)));

/** 语言目录下的所有页面；[id] 这样的位置随便填一个 */
function routes(dir, at = "") {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.isDirectory()) return routes(path.join(dir, e.name), /^\(.*\)$/.test(e.name) ? at : `${at}/${/^\[/.test(e.name) ? "1" : e.name}`);
    return e.name === "page.tsx" ? [at] : [];
  });
}

/** 构建好的网页，每个文件的大小和修改时间 */
function built() {
  const dir = path.join(web, ".next/server/app");
  if (!existsSync(dir)) throw new Error("先运行 pnpm build");
  return new Map(readdirSync(dir, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => {
    const file = path.join(e.parentPath, e.name);
    const { size, mtimeMs } = statSync(file);
    return [path.relative(dir, file), { size, mtimeMs }];
  }));
}

let server;
let before;
const backend = fakeBackend();
if (!remote) {
  before = built();
  // 清单是构建时最后写的。比它还新的网页，是网站运行时写回去的，里面可能是别的后端的内容，查出来的结果不算数
  const done = statSync(path.join(web, ".next/prerender-manifest.json")).mtimeMs + 5000;
  const late = [...before].filter(([, f]) => f.mtimeMs > done);
  if (late.length) throw new Error(`构建之后有 ${late.length} 个网页文件被改写过，例如 ${late[0][0]}。先重新运行 pnpm build`);
  await new Promise((ready) => backend.server.listen(0, "127.0.0.1", ready));
  const env = { ...process.env, KEEP_BUILD: "1", API_ORIGIN: `http://127.0.0.1:${backend.server.address().port}` };
  server = spawn(process.execPath, [path.join(web, "node_modules/next/dist/bin/next"), "start", "-p", String(port), "-H", "127.0.0.1"], { cwd: web, env, stdio: ["ignore", "ignore", "inherit"] });
  for (let i = 0; ; i++) {
    if (server.exitCode !== null) throw new Error("网站没有启动，先运行 pnpm build");
    if (await fetch(`${base}/robots.txt`).then((r) => r.ok, () => false)) break;
    if (i > 60) { server.kill(); throw new Error("网站 30 秒内没有启动"); }
    await new Promise((r) => setTimeout(r, 500));
  }
}
try {
  const summary = await check();
  if (!remote) {
    await checkSwitch();
    // 假的后端给的内容不能留在构建结果里，不然下一次检查和部署都会带上它
    const touched = [...built()].filter(([name, f]) => f.size !== before.get(name)?.size || f.mtimeMs !== before.get(name).mtimeMs);
    if (touched.length) bad(".next", `检查改写了 ${touched.length} 个构建好的文件，例如 ${touched[0][0]}。看看 next.config.ts 里的 KEEP_BUILD`);
  }
  for (const n of notes.sort()) console.log(`提醒  ${n}`);
  for (const p of problems.sort()) console.log(`问题  ${p}`);
  console.log(`${summary}；问题 ${problems.length} 个，提醒 ${notes.length} 个`);
  process.exitCode = problems.length ? 1 : 0;
} finally {
  server?.kill();
  backend.server.close();
  backend.server.closeAllConnections();
}
