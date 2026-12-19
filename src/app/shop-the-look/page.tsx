import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { browseProducts } from "@/services/browse";
import { PageHeader } from "@/layouts/PageHeader";
import { buildLooks, isShoppable } from "@/lib/looks";
import { LookStudio } from "@/sections/shop-the-look/LookStudio";

export const metadata: Metadata = {
  title: "Shop the Look",
  description: "Complete CONROY looks, styled and ready to wear — choose your size and add one piece or the whole look.",
  alternates: { canonical: "/shop-the-look" },
  openGraph: { title: `Shop the Look | ${SITE.name}`, url: `${SITE.url}/shop-the-look`, images: [`${SITE.url}/opengraph-image`] },
};

/**
 * Shop the Look — interactive looks built from the live catalogue.
 *
 * Products come from the catalogue API (Supabase behind it) through the same
 * `browseProducts` the collection pages use, so drafts and archived products
 * stay hidden and prices, photographs and sizes are always current. The looks
 * themselves are derived in lib/looks.ts; nothing here is hardcoded.
 */
export default async function ShopTheLookPage() {
  const products = await browseProducts({});
  const looks = buildLooks(products);
  const railProducts = products.filter(isShoppable);

  return (
    <>
      <PageHeader
        eyebrow="Styled by CONROY"
        title="Shop the Look"
        description="Complete outfits, put together by our team. Choose your size and add one piece or the whole look."
        breadcrumbs={[{ label: "Home", href: "/" }, { label: "Shop the Look" }]}
      />
      <LookStudio looks={looks} railProducts={railProducts} />
    </>
  );
}
