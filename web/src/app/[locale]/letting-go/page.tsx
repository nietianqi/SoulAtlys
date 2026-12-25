import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/letting-go");

export default function Page({ params }: PageProps<"/[locale]/letting-go">) {
  return <AnswerPage params={params} path="/letting-go" />;
}
