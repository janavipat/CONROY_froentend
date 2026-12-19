"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types";
import type { Look } from "@/lib/looks";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/utils/cn";
import { GARMENT_ASPECT, GarmentCrop, Hanger } from "./Garment";
import { SizePicker } from "./SizePicker";

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six"];

/**
 * The pieces in the look, beside the runway.
 *
 * Tablet and up: equal cards side by side, each part of a card on the same
 * line as its neighbours — the garment hanging from one shared rod, then
 * role, name, price, sizes and Add. Phone: one row per piece (garment left,
 * details right) instead of three narrow columns. Complete the Look sits
 * apart under a rule, with the look's total.
 */
export function LookPanel({
  look,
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
  const n = look.pieces.length;
  const total = look.pieces.reduce((sum, p) => sum + p.price, 0);
  const allAdded = look.pieces.every((p) => added.has(p.handle));
  const cols = n >= 3 ? "sm:grid-cols-3" : n === 2 ? "sm:grid-cols-2" : "sm:grid-cols-1";

  return (
    <div className="flex h-full flex-col">
      {/* Heading */}
      <div className="flex items-end justify-between gap-4 border-b border-ink/[0.08] pb-4">
        <div className="min-w-0">
          <p className="text-[0.6875rem] uppercase tracking-[0.2em] text-stone">In this look</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={look.id}
              className="mt-1.5 text-[0.8125rem] font-medium uppercase tracking-[0.14em] text-ink"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {WORDS[n] ?? n} {n === 1 ? "piece" : "pieces"} · {look.category}
            </motion.p>
          </AnimatePresence>
        </div>
        <Link
          href={`/products/${look.hero.handle}`}
          className="shrink-0 text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft underline-offset-4 max-sm:hidden transition-colors hover:text-accent hover:underline"
        >
          View worn piece
        </Link>
      </div>

      {/* The pieces */}
      <div className="flex min-h-0 flex-1 flex-col justify-center py-6 lg:py-5">
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={look.id}
            className={cn("relative grid grid-cols-1 gap-y-6 sm:gap-x-6 lg:gap-x-5 xl:gap-x-7", cols)}
            exit={{ opacity: 0, y: reduce ? 0 : 8, transition: { duration: 0.16 } }}
          >
            {/* One rod across the row (tablet and up). */}
            <span
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-[5px] hidden h-[2px] rounded-full bg-ink/55 sm:block"
            />

            {look.pieces.map((p, i) => {
              const isAdded = added.has(p.handle);
              const isMissing = missing.has(p.handle);
              return (
                <li
                  key={p.handle}
                  className="grid grid-cols-[104px_minmax(0,1fr)] items-start gap-x-4 border-b border-ink/[0.06] pb-6 last:border-b-0 last:pb-0 sm:flex sm:flex-col sm:border-b-0 sm:pb-0"
                >
                  {/* Garment, swinging in from its hook when the look changes */}
                  <motion.div
                    className="flex flex-col items-center sm:w-full"
                    style={{ originY: 0 }}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -14, rotate: -8 }}
                    animate={{ opacity: 1, y: 0, rotate: 0 }}
                    transition={
                      reduce
                        ? { duration: 0.2 }
                        : {
                            opacity: { duration: 0.25, delay: i * 0.08 },
                            y: { type: "spring", stiffness: 260, damping: 22, delay: i * 0.08 },
                            rotate: { type: "spring", stiffness: 110, damping: 7, delay: i * 0.08 },
                          }
                    }
                  >
                    <Hanger className="relative z-10 -mb-1 w-[78px] text-ink/70 sm:w-[min(72%,96px)]" />
                    <Link
                      href={`/products/${p.handle}`}
                      aria-label={`${p.title} — view details`}
                      className="block transition-opacity duration-300"
                      style={{ opacity: lifted.has(p.handle) ? 0 : 1 }}
                    >
                      {/* Fixed height, so every card's details start on the same line. */}
                      <div
                        className="h-[160px] sm:h-[clamp(150px,22svh,236px)]"
                        style={{ aspectRatio: GARMENT_ASPECT }}
                      >
                        <GarmentCrop
                          ref={garmentRef(p.handle)}
                          src={p.images[0].src}
                          alt={p.title}
                          sizes="(max-width: 640px) 260px, 384px"
                        />
                      </div>
                    </Link>
                  </motion.div>

                  {/* Details */}
                  <motion.div
                    className="flex min-w-0 flex-1 flex-col sm:mt-4 sm:w-full"
                    initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.12 + i * 0.06 }}
                  >
                    <p className="text-[0.625rem] uppercase tracking-[0.18em] text-stone">
                      {i === 0 ? "Worn on the runway" : "Pairs with"}
                    </p>
                    <Link
                      href={`/products/${p.handle}`}
                      className="mt-1.5 line-clamp-2 text-[0.875rem] font-medium leading-[1.35] text-ink transition-colors hover:text-accent sm:h-[2.7em]"
                    >
                      {productDisplayTitle(p)}
                    </Link>
                    <p className="price mt-1 text-[0.875rem] text-ink">{formatCurrency(p.price, p.currency)}</p>

                    <SizePicker
                      className="mt-3"
                      layout="grid"
                      label={`Size for ${p.title}`}
                      sizes={p.sizes}
                      value={sizes[p.handle]}
                      error={isMissing}
                      onChange={(s) => onSize(p, s)}
                    />
                    <p
                      className={cn(
                        "mt-1 h-4 text-[0.6875rem] font-medium text-accent transition-opacity",
                        isMissing ? "opacity-100" : "opacity-0",
                      )}
                      aria-hidden={!isMissing}
                    >
                      Choose a size
                    </p>

                    <button
                      type="button"
                      onClick={() => onAdd(p)}
                      aria-label={`Add ${p.title} to bag`}
                      className={cn(
                        "mt-1 flex h-10 w-full items-center justify-center gap-1.5 rounded-(--radius-button) text-[0.6875rem] font-medium uppercase tracking-[0.18em] transition-colors duration-300",
                        isAdded
                          ? "bg-accent text-white"
                          : "border border-ink bg-transparent text-ink hover:bg-ink hover:text-white",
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
                  </motion.div>
                </li>
              );
            })}
          </motion.ul>
        </AnimatePresence>
      </div>

      {/* Complete the look, set apart under a rule */}
      <div className="border-t border-ink/[0.08] pt-5">
        <button
          type="button"
          onClick={onComplete}
          className="flex h-14 w-full items-center justify-between gap-4 rounded-(--radius-button) bg-ink px-5 sm:px-6 text-white transition-colors duration-300 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
        >
          <span className="inline-flex items-center gap-2 whitespace-nowrap text-[0.75rem] font-medium uppercase tracking-[0.16em] sm:tracking-[0.2em]">
            {allAdded ? (
              <>
                Look added <CheckIcon className="h-4 w-4" />
              </>
            ) : (
              "Complete the look"
            )}
          </span>
          <span className="flex items-baseline gap-2">
            <span className="whitespace-nowrap text-[0.625rem] uppercase tracking-[0.18em] text-white/60 max-[400px]:hidden">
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
          ) : (
            "Choose your waist size once — it carries across the look. Offers apply in your bag."
          )}
        </p>
      </div>
    </div>
  );
}
