"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types";
import { describeLook, shortDescription, type Look } from "@/lib/looks";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/utils/cn";
import { GarmentCrop } from "./Garment";
import { SizePicker } from "./SizePicker";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * The shopping side of the page: the look's number, title and a line about
 * it, then one clean card per piece (thumbnail, name, description, price,
 * sizes, Add to bag), then Complete the Look with the pieces' combined price.
 * Everything shown is the product's own catalogue data.
 */
export function LookPanel({
  look,
  index,
  count,
  sizes,
  missing,
  added,
  lifted,
  status,
  onSize,
  onAdd,
  onComplete,
  onViewBag,
  garmentRef,
}: {
  look: Look;
  index: number;
  count: number;
  sizes: Record<string, string>;
  missing: Set<string>;
  added: Set<string>;
  lifted: Set<string>;
  status: { text: string; tone: "info" | "error" | "success" } | null;
  onSize: (p: Product, size: string) => void;
  onAdd: (p: Product) => void;
  onComplete: () => void;
  onViewBag: () => void;
  garmentRef: (handle: string) => (el: HTMLDivElement | null) => void;
}) {
  const reduce = useReducedMotion();
  const pieces = look.pieces.slice(0, 3);
  const n = pieces.length;
  const total = pieces.reduce((sum, p) => sum + p.price, 0);
  const allAdded = pieces.every((p) => added.has(p.handle));
  const chosen = pieces.filter((p) => sizes[p.handle]).length;

  return (
    <div className="flex h-full flex-col lg:justify-center">
      {/* Look header */}
      <header>
        <h1 className="text-[0.6875rem] uppercase tracking-[0.22em] text-stone">
          Shop the Look
          <span className="mx-2 text-ink/20">/</span>
          <span className="tabular-nums text-ink">
            Look {String(index + 1).padStart(2, "0")}
            <span className="text-stone"> of {String(count).padStart(2, "0")}</span>
          </span>
        </h1>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={look.id}
            initial={{ opacity: 0, y: reduce ? 0 : 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: reduce ? 0 : -6 }}
            transition={{ duration: 0.4, ease: EASE }}
          >
            <h2 className="mt-3 font-display text-[2rem] leading-[1.1] text-ink sm:text-[2.4rem] lg:text-[clamp(2rem,3.2vw,2.75rem)]">
              {look.title}
            </h2>
            <p className="mt-2.5 max-w-[34rem] text-[0.875rem] leading-relaxed text-ink-soft">{describeLook(look)}</p>
          </motion.div>
        </AnimatePresence>
      </header>

      {/* Product cards */}
      <AnimatePresence mode="wait" initial={false}>
        <motion.ul
          key={look.id}
          className="mt-6 flex flex-col gap-3"
          exit={{ opacity: 0, transition: { duration: 0.15 } }}
        >
          {pieces.map((p, i) => {
            const isAdded = added.has(p.handle);
            const isMissing = missing.has(p.handle);
            return (
              <motion.li
                key={p.handle}
                initial={{ opacity: 0, x: reduce ? 0 : 18 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ duration: 0.45, ease: EASE, delay: 0.05 + i * 0.07 }}
                className={cn(
                  "grid grid-cols-[72px_minmax(0,1fr)] gap-3 rounded-[4px] border bg-white p-3 transition-colors sm:grid-cols-[96px_minmax(0,1fr)] sm:gap-5 lg:grid-cols-[84px_minmax(0,1fr)] xl:grid-cols-[92px_minmax(0,1fr)]",
                  isMissing ? "border-accent/60" : "border-line",
                )}
              >
                {/* Thumbnail: the piece cropped from its own photograph */}
                <Link
                  href={`/products/${p.handle}`}
                  aria-label={`${p.title} — view details`}
                  className="grid place-items-center self-stretch overflow-hidden rounded-[3px] bg-mist/70 py-1.5 transition-opacity duration-300"
                  style={{ opacity: lifted.has(p.handle) ? 0.15 : 1 }}
                >
                  <GarmentCrop
                    ref={garmentRef(p.handle)}
                    src={p.images[0].src}
                    alt={p.title}
                    className="w-[48px] sm:w-[54px] lg:w-[clamp(44px,5.8svh,56px)]"
                    sizes="128px"
                  />
                </Link>

                {/* Details */}
                <div className="flex min-w-0 flex-col justify-center">
                  <div className="flex flex-col sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
                    <Link
                      href={`/products/${p.handle}`}
                      className="text-[0.875rem] leading-snug sm:truncate font-medium text-ink transition-colors hover:text-accent"
                    >
                      {productDisplayTitle(p)}
                    </Link>
                    <p className="price shrink-0 text-[0.875rem] text-ink">{formatCurrency(p.price, p.currency)}</p>
                  </div>
                  <p className="mt-0.5 truncate text-[0.75rem] text-stone">
                    {i === 0 ? "Worn in the look · " : ""}
                    {shortDescription(p)}
                  </p>

                  <div className="mt-2.5 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
                    <SizePicker
                      className="min-w-0"
                      label={`Size for ${p.title}`}
                      sizes={p.sizes}
                      value={sizes[p.handle]}
                      error={isMissing}
                      onChange={(s) => onSize(p, s)}
                    />
                    <button
                      type="button"
                      onClick={() => onAdd(p)}
                      aria-label={`Add ${p.title} to bag`}
                      className={cn(
                        "flex h-8 shrink-0 items-center justify-center gap-1.5 rounded-(--radius-button) px-4 text-[0.6875rem] font-medium uppercase tracking-[0.16em] transition-colors duration-300",
                        isAdded
                          ? "bg-accent text-white"
                          : "border border-ink text-ink hover:bg-ink hover:text-white",
                      )}
                    >
                      {isAdded ? (
                        <>
                          Added <CheckIcon className="h-3.5 w-3.5" />
                        </>
                      ) : (
                        "Add to bag"
                      )}
                    </button>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </motion.ul>
      </AnimatePresence>

      {/* Complete the look. On phones it stays pinned to the foot of the
          screen while the cards scroll, clear of the chat button. */}
      <div className="sticky bottom-0 z-10 -mx-5 mt-5 bg-background/95 px-5 pb-3 pt-3 pr-[76px] backdrop-blur sm:-mx-8 sm:px-8 sm:pr-[96px] lg:static lg:mx-0 lg:bg-transparent lg:p-0 lg:backdrop-blur-none">
        <button
          type="button"
          onClick={onComplete}
          className="flex h-14 w-full min-w-0 items-center justify-between gap-3 rounded-(--radius-button) bg-ink px-4 text-white transition-colors duration-300 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent sm:px-6"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-[0.6875rem] font-medium uppercase tracking-[0.14em] sm:text-[0.75rem] sm:tracking-[0.18em]">
            {allAdded ? (
              <>
                Look added <CheckIcon className="h-4 w-4" />
              </>
            ) : (
              "Complete the look"
            )}
          </span>
          <span className="flex items-baseline gap-2.5 whitespace-nowrap">
            <span className="text-[0.625rem] uppercase tracking-[0.16em] text-white/60 max-sm:hidden">
              {n} {n === 1 ? "piece" : "pieces"}
            </span>
            <span className="text-[0.9375rem] tabular-nums">{formatCurrency(total, look.hero.currency)}</span>
          </span>
        </button>
        <p
          aria-live="polite"
          className={cn(
            "mt-2.5 min-h-[1.25rem] text-[0.6875rem] leading-relaxed",
            status?.tone === "error" ? "text-accent" : "text-stone",
          )}
        >
          {status ? (
            <>
              {status.text}
              {status.tone === "success" && (
                <button type="button" onClick={onViewBag} className="ml-2 text-ink underline underline-offset-2">
                  View bag
                </button>
              )}
            </>
          ) : chosen === 0 ? (
            "Choose a size for each piece. Offers apply in your bag."
          ) : (
            `${chosen} of ${n} sizes chosen.`
          )}
        </p>
      </div>
    </div>
  );
}
