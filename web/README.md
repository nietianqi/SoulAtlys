# 心屿 SoulAtlys 前端

运行方式、目录结构和还没做的事项，见项目根目录的 [README](../README.md)。

```powershell
pnpm install
pnpm dev
```

- 页面：`src/app/[locale]/`。`(tabs)` 是带底部导航的三个标签页。
- 组件：`src/components/`。主题相关的部分在 `art/` 和 `shell/`。
- 四语文字：`src/i18n/messages/`。
- 接口调用和本地状态：`src/lib/`。
- 本项目用的是 Next.js 16，写法和旧版本不同。改代码前先看 `node_modules/next/dist/docs/` 和 `AGENTS.md`。
