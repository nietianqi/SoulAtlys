// 在本机体验正式版：先构建，再启动，和线上跑的是同一种代码。看速度、切换和动画用它，不要用 pnpm dev（开发模式边看边编译，慢很多）。
//   pnpm preview          构建并启动，打开 http://localhost:3002
//   pnpm preview --skip   代码没变，直接启动上次构建好的
// 后端照常在 8080 启动。换后端地址设 API_ORIGIN，换端口设 PORT。改了代码要重新运行一次。
import { spawn, spawnSync } from "node:child_process";
import { createServer } from "node:net";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const web = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const next = path.join(web, "node_modules/next/dist/bin/next");
const port = Number(process.env.PORT ?? 3002);
const api = process.env.API_ORIGIN ?? "http://localhost:8080";
// 和 pnpm dev 一样开放到 M4。不放真的广告位，免得自己看的也算进去
const env = { NEXT_PUBLIC_STAGE: "M4", NEXT_PUBLIC_READER_PILOT: "true", ...process.env, API_ORIGIN: api, NEXT_PUBLIC_ADSENSE_DISPLAY: "" };

const free = await new Promise((done) => {
  const probe = createServer().once("error", () => done(false)).once("listening", () => probe.close(() => done(true)));
  probe.listen(port);
});
if (!free) {
  console.error(`端口 ${port} 已经有程序在用。关掉它，或者换一个：设 PORT 再运行。`);
  process.exit(1);
}

if (!process.argv.includes("--skip")) {
  const built = spawnSync(process.execPath, [next, "build"], { cwd: web, stdio: "inherit", env });
  if (built.status !== 0) process.exit(built.status ?? 1);
}

if (!(await fetch(`${api}/actuator/health`, { signal: AbortSignal.timeout(3000) }).then(() => true, () => false))) {
  console.log(`\n提醒：${api} 没有回应，要先启动后端，页面里的数据才会出来。`);
}
const phone = Object.values(networkInterfaces()).flat().find((n) => n && n.family === "IPv4" && !n.internal && n.address.startsWith("192.168."));
console.log(`\n电脑上打开 http://localhost:${port}${phone ? `，同一个无线网里的手机打开 http://${phone.address}:${port}` : ""}\n`);
const site = spawn(process.execPath, [next, "start", "-p", String(port)], { cwd: web, stdio: "inherit", env: { ...env, KEEP_BUILD: "1" } });
site.on("exit", (code) => process.exit(code ?? 0));
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => site.kill(signal));
