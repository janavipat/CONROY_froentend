import type { Product } from "@/types";

/**
 * Shop the Look — looks composed from the live catalogue.
 *
 * There is no "look" table yet, so looks are derived, never invented: every
 * piece is a real product from the catalogue API (backed by Supabase), with its
 * own photographs, sizes, price and stock. Only the grouping and the editorial
 * titles are decided here.
 *
 * A look is a run of up to three pieces from one department, in catalogue
 * order. Its photograph is the first piece's own full-length shot, so the
 * stage only ever shows a CONROY model wearing the product labelled "Worn
 * here"; the other pieces are offered as "Pairs with", not claimed to be on
 * the model. New products join a look automatically, and a product that is
 * drafted, archived or missing a photograph or sizes drops out on its own.
 */

export interface Look {
  id: string;
  /** Editorial name, e.g. "The Linen Edit". */
  title: string;
  /** Department the look is drawn from, e.g. "Linen". */
  category: string;
  /** The piece worn in the photograph. Always pieces[0]. */
  hero: Product;
  pieces: Product[];
}

/** Departments in the order they lead the page; any others follow. */
const CATEGORY_ORDER = ["Linen", "Cotton Twill", "Denim"];

/** Names for successive looks within a department. */
const LOOK_NAMES: Record<string, string[]> = {
  Linen: ["The Linen Edit", "Linen, Off Duty", "Summer Linen"],
  "Cotton Twill": ["The Cotton Twill Edit", "Twill for the Week", "Everyday Twill"],
  Denim: ["The Denim Edit", "Indigo & Black", "Washed & Worn", "Denim, Every Day"],
};

const PIECES_PER_LOOK = 3;
const MAX_LOOKS = 8;

/** A piece a shopper can actually see and choose a size for. */
export function isShoppable(p: Product): boolean {
  return (
    (p.status ?? "active") === "active" &&
    p.isShippable !== false &&
    Boolean(p.images[0]?.src) &&
    p.sizes.length > 0
  );
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

/** Split a department into looks of at most three; a lone leftover makes the last two looks pairs. */
function chunk(products: Product[]): Product[][] {
  const groups: Product[][] = [];
  for (let i = 0; i < products.length; i += PIECES_PER_LOOK) {
    groups.push(products.slice(i, i + PIECES_PER_LOOK));
  }
  // A one-piece "look" is just a product page: 3 + 1 becomes 2 + 2.
  if (groups.length > 1 && groups[groups.length - 1].length === 1) {
    groups[groups.length - 1].unshift(groups[groups.length - 2].pop()!);
  }
  return groups;
}

export function buildLooks(products: Product[]): Look[] {
  const byCategory = new Map<string, Product[]>();
  for (const p of products.filter(isShoppable)) {
    const category = p.category?.trim() || "CONROY";
    byCategory.set(category, [...(byCategory.get(category) ?? []), p]);
  }

  const categories = [...byCategory.keys()].sort((a, b) => {
    const ia = CATEGORY_ORDER.indexOf(a);
    const ib = CATEGORY_ORDER.indexOf(b);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib) || a.localeCompare(b);
  });

  // Interleave departments (linen, twill, denim, linen, …) so moving through
  // the looks changes the outfit rather than repeating one fabric.
  const perCategory = categories.map((category) =>
    chunk(byCategory.get(category)!).map((pieces, i): Look => {
      const names = LOOK_NAMES[category] ?? [];
      return {
        id: `${slug(category)}-${i + 1}`,
        title: names[i] ?? `${category} · Look ${i + 1}`,
        category,
        hero: pieces[0],
        pieces,
      };
    }),
  );

  const looks: Look[] = [];
  for (let round = 0; looks.length < MAX_LOOKS; round++) {
    const batch = perCategory.map((l) => l[round]).filter(Boolean);
    if (batch.length === 0) break;
    looks.push(...batch);
  }
  return looks.slice(0, MAX_LOOKS);
}

/** A one-line description for a piece: its tagline, else its first sentence. */
export function shortDescription(p: Product): string {
  if (p.tagline?.trim()) return p.tagline.trim();
  const first = p.description?.split(/(?<=[.!?])\s/)[0]?.trim() ?? "";
  return first.length > 110 ? `${first.slice(0, 107).trimEnd()}…` : first;
}

/**
 * One factual line about a look, from its pieces' own catalogue colours:
 * "Ivory, Olive Green and Tan linen trousers, styled together."
 */
export function describeLook(look: Look): string {
  const colours = [...new Set(look.pieces.map((p) => p.color?.trim()).filter(Boolean))];
  const list =
    colours.length > 1 ? `${colours.slice(0, -1).join(", ")} and ${colours[colours.length - 1]}` : colours[0] ?? "";
  const what = `${look.category.toLowerCase()} trousers`;
  return `${list ? `${list} ${what}` : what[0].toUpperCase() + what.slice(1)}, styled together. Choose your waist size once — it carries across the look.`;
}
