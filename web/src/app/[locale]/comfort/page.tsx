import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/comfort");

export default function Page({ params }: PageProps<"/[locale]/comfort">) {
  return <AnswerPage params={params} path="/comfort" />;
}
