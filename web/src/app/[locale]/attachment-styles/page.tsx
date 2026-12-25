import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/attachment-styles");

export default function Page({ params }: PageProps<"/[locale]/attachment-styles">) {
  return <AnswerPage params={params} path="/attachment-styles" />;
}
