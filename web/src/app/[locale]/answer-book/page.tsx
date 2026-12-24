import { PublicPage } from "@/components/seo/PublicPage";
import { ToolGuide } from "@/components/tools/ToolGuide";
import { metadataFor } from "@/lib/pageCopy";
import { AnswerBook } from "./AnswerBook";

export const generateMetadata = metadataFor("/answer-book");

export default function Page({ params }: PageProps<"/[locale]/answer-book">) {
  return (
    <PublicPage params={params} path="/answer-book">
      <AnswerBook>
        <ToolGuide params={params} path="/answer-book" />
      </AnswerBook>
    </PublicPage>
  );
}
