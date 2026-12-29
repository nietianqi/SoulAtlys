import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/feeling-down");

export default function Page({ params }: PageProps<"/[locale]/feeling-down">) {
  return <AnswerPage params={params} path="/feeling-down" />;
}
