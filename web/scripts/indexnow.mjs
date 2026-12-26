// 上线以后，通知支持 IndexNow 的搜索引擎（必应、Naver、Yandex 等）哪些网址新增或改过，不用等它们自己来抓。Google 和百度不支持。
//   pnpm indexnow                      只看会提交哪些网址，不发送
//   pnpm indexnow practice zodiac      只要这几个路径和它们下面的页面，四种语言都算。前面不加斜杠，Git Bash 会改写斜杠开头的参数
//   pnpm indexnow practice --send      真的发送
// 网址从线上的站点地图里取，所以要先部署、再运行，不收录的页面不会被提交。只提交这次新增或改过的，没有变化的不要反复提交。
// public/ 里那个 32 位的 .txt 是 IndexNow 的验证文件：搜索引擎靠它确认是本站提交的，本来就要公开，不是需要保密的密钥。
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const args = process.argv.slice(2);
const send = args.includes("--send");
const only = args.filter((a) => a !== "--send").map((a) => `/${a.replace(/^\/+|\/+$/g, "")}`);
const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "https://soulatlys.com").replace(/\/+$/, "");
const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../public");
const key = readdirSync(folder).find((f) => /^[0-9a-f]{32}\.txt$/.test(f))?.slice(0, -4);

const stop = (why) => { throw new Error(why); };
// 只说原因，不打印调用过程
process.on("uncaughtException", (error) => { console.error(error.message); process.exitCode = 1; });
const get = async (url) => {
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  return res.ok ? res.text() : stop(`${url} 打不开，状态 ${res.status}`);
};

// 认不出的参数要停下来，不能当成“全部提交”
const odd = only.filter((p) => !/^(\/[a-z0-9][a-z0-9-]*)+$/.test(p));
if (odd.length) stop(`看不懂 ${odd.join("、")}。路径写成 practice 或 love/silence 这样`);
if (!key || readFileSync(path.join(folder, `${key}.txt`), "utf8").trim() !== key) stop("public/ 里没有 IndexNow 的验证文件，或者内容和文件名不一样");
const all = [...(await get(`${site}/sitemap.xml`)).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).filter((u) => u.startsWith(`${site}/`));
// 去掉域名和语言再比，/practice 也包括 /practice/breathing，不包括 /practice-x
const urls = all.filter((u) => {
  const route = u.slice(site.length).replace(/^\/[^/]+/, "");
  return !only.length || only.some((p) => route === p || route.startsWith(`${p}/`));
});
if (!urls.length) stop(`站点地图里没有 ${only.join("、") || "网址"}。新页面要先部署上线`);
console.log(`站点地图 ${all.length} 个网址，这次 ${urls.length} 个：\n${urls.slice(0, 40).join("\n")}${urls.length > 40 ? "\n…" : ""}`);
if (!send) {
  console.log("\n没有发送。确认无误后加上 --send。");
} else {
  if ((await get(`${site}/${key}.txt`)).trim() !== key) stop("线上的验证文件内容不对，先部署");
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation: `${site}/${key}.txt`, urlList: urls }),
    signal: AbortSignal.timeout(30_000),
  });
  // 200 是收到了，202 是收到了、还在核对验证文件
  if (res.status !== 200 && res.status !== 202) stop(`没有提交成功，状态 ${res.status}：${(await res.text()).slice(0, 300)}`);
  console.log(`\n已提交 ${urls.length} 个，状态 ${res.status}。收到不等于收录，收录情况在必应和 Naver 的站长后台看。`);
}
