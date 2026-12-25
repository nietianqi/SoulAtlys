import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/tarot/questions");

export default function Page({ params }: PageProps<"/[locale]/tarot/questions">) {
  return <AnswerPage params={params} path="/tarot/questions" />;
}
