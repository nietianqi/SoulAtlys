import { notFound } from "next/navigation";
import { features } from "@/lib/stage";
import Reader from "./Reader";

/** 解读师试点没有打开时，这个网址当作不存在，不留一个空白页 */
export default function Page() {
  if (!features.readerPilot) notFound();
  return <Reader />;
}
