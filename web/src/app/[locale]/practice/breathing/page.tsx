import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/breathing");

export default function Page({ params }: PageProps<"/[locale]/practice/breathing">) {
  return <PracticePage params={params} path="/practice/breathing" />;
}
