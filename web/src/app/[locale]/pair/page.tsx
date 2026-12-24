import { notFound } from "next/navigation";
import { PublicPage } from "@/components/seo/PublicPage";
import { isLocale } from "@/i18n/config";
import { metadataFor } from "@/lib/pageCopy";
import { pairStatus } from "@/lib/quizPublic";
import { Pair } from "./Pair";

export const generateMetadata = metadataFor("/pair");

/** 能不能做、能不能收录都由后端的复核记录决定，和其他测评一样。没有开放的语言第一次打开就不显示开始按钮 */
export default async function Page({ params }: PageProps<"/[locale]/pair">) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const status = await pairStatus(locale);
  return (
    <PublicPage params={params} path="/pair">
      <Pair initial={status.state === "OK" ? status.data.open : null} />
    </PublicPage>
  );
}
