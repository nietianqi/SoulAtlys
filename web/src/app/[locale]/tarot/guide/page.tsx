import { PublicPage } from "@/components/seo/PublicPage";
import { SpreadGuides } from "@/components/tarot/SpreadGuides";
import { cards } from "@/content/tarot";
import { isLocale } from "@/i18n/config";
import { metadataFor } from "@/lib/pageCopy";
import { features } from "@/lib/stage";
import { Guide } from "./Guide";

export const generateMetadata = metadataFor("/tarot/guide");

export default async function Page({ params }: PageProps<"/[locale]/tarot/guide">) {
  const { locale } = await params;
  if (!isLocale(locale)) return null;
  return (
    <PublicPage params={params} path="/tarot/guide">
      <Guide cards={cards[locale].map(({ code, number, roman, name, nameEn, keyword, keywords }) => ({ code, number, roman, name, nameEn, keyword, keywords }))}>
        {features.membership && <SpreadGuides locale={locale} />}
      </Guide>
    </PublicPage>
  );
}
