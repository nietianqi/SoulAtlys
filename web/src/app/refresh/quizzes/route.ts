import { revalidateTag } from "next/cache";
import { QUIZ_TAG, quizEditor } from "@/lib/quizPublic";

/**
 * 编辑在后台登记复核、撤回或暂停测评之后，由后台页面调用：马上丢掉服务端存着的测评内容，
 * 介绍页、结果说明、知识库、站点地图和“要不要收录”下一次打开就是新的。
 * 只有编辑能调用；没调用成功时，最迟 quizPublic.ts 里写的时间也会更新。
 */
export async function POST(request: Request) {
  const allowed = await quizEditor(request.headers.get("authorization"));
  if (!allowed) return new Response(null, { status: 403 });
  revalidateTag(QUIZ_TAG, { expire: 0 });
  return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });
}
