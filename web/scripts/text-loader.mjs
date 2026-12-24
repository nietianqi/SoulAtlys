// 正式构建时，把网页脚本里引入的文字文件换成空壳，文字改从 /texts/语言.js 里取（见 src/i18n/dict.ts、shelf.ts）。
// 只换 dict.ts 引入的那些，其他文件原样放行。在 next.config.ts 里启用。
import { readFileSync } from "node:fs";
import path from "node:path";

export default function textLoader(source) {
  const name = path.basename(this.resourcePath, ".ts");
  const dict = path.join(path.dirname(this.resourcePath), "dict.ts");
  this.addDependency(dict);
  if (!new RegExp(`^import \\{ \\w+ \\} from "\\./${name}";$`, "m").test(readFileSync(dict, "utf8"))) return source;
  const exported = [...source.matchAll(/^export (?!type |interface )(?:const (\w+))?/gm)].map((m) => m[1]);
  if (exported.length !== 1 || !exported[0]) throw new Error(`i18n/${name}.ts 在 dict.ts 里，只能导出一个按语言分的常量，现在导出了：${exported.join("、")}`);
  return `import { onShelf } from "./shelf";\nexport const ${exported[0]} = onShelf("${exported[0]}");\n`;
}
