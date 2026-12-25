import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/overthinking");

export default function Page({ params }: PageProps<"/[locale]/overthinking">) {
  return <AnswerPage params={params} path="/overthinking" />;
}
