import { locales } from "@/i18n/config";
import { dictFile } from "@/i18n/dict";

export const generateStaticParams = () => locales.map((locale) => ({ file: dictFile(locale).name }));

/** 一种语言的全部文字，见 i18n/dict.ts */
export async function GET(_: Request, { params }: RouteContext<"/texts/[file]">) {
  const { file } = await params;
  const locale = locales.find((l) => file.startsWith(`${l}.`));
  if (!locale) return new Response(null, { status: 404 });
  const { name, body } = dictFile(locale);
  return new Response(body, {
    headers: {
      "Content-Type": "text/javascript; charset=utf-8",
      // 更新网站之后，还开着的旧网页会来要旧文件名，给新内容，但不让浏览器存着
      "Cache-Control": name === file ? "public, max-age=31536000, immutable" : "no-store",
    },
  });
}
