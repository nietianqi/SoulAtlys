import { PracticePage } from "@/components/practice/PracticePage";
import { metadataFor } from "@/lib/pageCopy";

export const generateMetadata = metadataFor("/practice/worry-time");

export default function Page({ params }: PageProps<"/[locale]/practice/worry-time">) {
  return <PracticePage params={params} path="/practice/worry-time" />;
}
