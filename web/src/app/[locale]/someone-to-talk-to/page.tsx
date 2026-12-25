import { AnswerPage } from "@/components/answers/AnswerPage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/someone-to-talk-to");

export default function Page({ params }: PageProps<"/[locale]/someone-to-talk-to">) {
  return <AnswerPage params={params} path="/someone-to-talk-to" />;
}
