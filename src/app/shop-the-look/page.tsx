import type { Metadata } from "next";
import { SITE } from "@/lib/site";
import { browseProducts } from "@/services/browse";
import { buildLooks, isShoppable } from "@/lib/looks";
import { ShopTheLook } from "@/sections/shop-the-look/ShopTheLook";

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

  // Full-screen: the runway carries the page title, so there is no banner.
  return <ShopTheLook looks={looks} railProducts={railProducts} />;
}
