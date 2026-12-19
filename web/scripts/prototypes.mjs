// 本地查看原型图：pnpm prototypes，然后打开 http://localhost:3001（手机用电脑的局域网地址）。
// 只提供项目根目录下的 SoulAtlys_*.html / *.png，不会把文档和代码暴露到局域网。
import { createServer } from "node:http";
import { readdir, readFile } from "node:fs/promises";
import { extname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../../", import.meta.url));
const port = Number(process.env.PORT ?? 3001);
const allowed = /^SoulAtlys_[A-Za-z0-9_]+\.(html|png)$/;
const types = { ".html": "text/html; charset=utf-8", ".png": "image/png" };

const escape = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

async function index() {
  const files = (await readdir(root)).filter((f) => allowed.test(f)).sort();
  const pages = files.filter((f) => f.endsWith(".html"));
  const shots = files.filter((f) => f.endsWith(".png"));
  const link = (f) => `<li><a href="/${encodeURIComponent(f)}">${escape(f)}</a></li>`;
  return `<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>心屿 SoulAtlys 原型图</title>
<style>body{font:16px/1.7 system-ui,sans-serif;max-width:640px;margin:0 auto;padding:24px}a{color:#4a5fc1}li{margin:6px 0}</style>
<h1>心屿 SoulAtlys 原型图</h1><h2>可交互原型</h2><ul>${pages.map(link).join("")}</ul>
<h2>截图</h2><ul>${shots.map(link).join("")}</ul></html>`;
}

createServer(async (req, res) => {
  try {
    const name = decodeURIComponent(new URL(req.url ?? "/", "http://x").pathname.slice(1));
    if (name === "") {
      res.writeHead(200, { "content-type": types[".html"] }).end(await index());
      return;
    }
    if (!allowed.test(name)) {
      res.writeHead(404).end("not found");
      return;
    }
    const body = await readFile(join(root, name));
    res.writeHead(200, { "content-type": types[extname(name)] }).end(body);
  } catch {
    res.writeHead(404).end("not found");
  }
}).listen(port, () => console.log(`原型图：http://localhost:${port}`));
