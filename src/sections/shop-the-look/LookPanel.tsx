"use client";

import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types";
import type { Look } from "@/lib/looks";
import { shortDescription } from "@/lib/looks";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { CheckIcon } from "@/components/ui/Icons";
import { cn } from "@/utils/cn";
import { GarmentCrop, Hanger } from "./Garment";
import { SizePicker } from "./SizePicker";

const WORDS = ["", "One", "Two", "Three", "Four", "Five", "Six"];

/**
 * The pieces in the look, hung on one rod beside the runway, each with its
 * sizes and an Add button, and the whole look's total under them.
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

  return (
    <div className="flex h-full flex-col justify-center">
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[0.6875rem] uppercase tracking-[0.18em] text-stone">In this look</p>
          <AnimatePresence mode="wait" initial={false}>
            <motion.p
              key={look.id}
              className="nav-label mt-1.5 text-ink"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              {WORDS[n] ?? n} {n === 1 ? "piece" : "pieces"} · {look.category}
            </motion.p>
          </AnimatePresence>
        </div>
      </div>

      {/* The rod, with the pieces hanging from it */}
      <div className="relative mt-5">
        <div aria-hidden className="absolute inset-x-0 top-[3px] h-[2px] rounded-full bg-ink/60" />
        <AnimatePresence mode="wait" initial={false}>
          <motion.ul
            key={look.id}
            className={cn(
              "relative grid gap-x-3 sm:gap-x-5",
              n >= 3 ? "grid-cols-3" : n === 2 ? "grid-cols-2" : "grid-cols-1",
            )}
            exit={{ opacity: 0, y: reduce ? 0 : 10, transition: { duration: 0.16 } }}
          >
            {look.pieces.map((p, i) => {
              const isAdded = added.has(p.handle);
              const isMissing = missing.has(p.handle);
              return (
                <li key={p.handle} className="flex min-w-0 flex-col">
                  {/* Swings in from the hook when the look changes. */}
                  <motion.div
                    className="flex flex-col items-center"
                    style={{ originY: 0 }}
                    initial={reduce ? { opacity: 0 } : { opacity: 0, y: -16, rotate: -9 }}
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
                    <Hanger className="relative z-10 -mb-1 text-ink/70" />
                    <Link
                      href={`/products/${p.handle}`}
                      aria-label={`${p.title} — view details`}
                      className="block w-[min(100%,15svh)] transition-opacity duration-300 lg:w-[min(100%,14.5svh)]"
                      style={{ opacity: lifted.has(p.handle) ? 0 : 1 }}
                    >
                      <GarmentCrop
                        ref={garmentRef(p.handle)}
                        src={p.images[0].src}
                        alt={`${p.title}`}
                        sizes="(max-width: 1024px) 60vw, 384px"
                      />
                    </Link>
                  </motion.div>

                  <motion.div
                    className="mt-3 flex flex-1 flex-col"
                    initial={{ opacity: 0, y: reduce ? 0 : 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.35, delay: 0.12 + i * 0.06 }}
                  >
                    <p className="text-[0.625rem] uppercase tracking-[0.16em] text-stone">
                      {i === 0 ? "Worn on the runway" : "Pairs with"}
                    </p>
                    <Link
                      href={`/products/${p.handle}`}
                      className="mt-1 line-clamp-2 text-[0.8125rem] font-medium leading-snug text-ink hover:text-accent"
                    >
                      {productDisplayTitle(p)}
                    </Link>
                    <p className="mt-1 line-clamp-2 text-[0.6875rem] leading-relaxed text-ink-soft max-sm:hidden">
                      {shortDescription(p)}
                    </p>
                    <p className="price mt-1.5 text-[0.8125rem] text-ink">
                      {formatCurrency(p.price, p.currency)}
                    </p>
                    <SizePicker
                      className="mt-2"
                      label={`Size for ${p.title}`}
                      sizes={p.sizes}
                      value={sizes[p.handle]}
                      error={isMissing}
                      onChange={(s) => onSize(p, s)}
                    />
                    <div className="mt-auto pt-3">
                      <button
                        type="button"
                        onClick={() => onAdd(p)}
                        aria-label={`Add ${p.title} to bag`}
                        className={cn(
                          "flex h-9 w-full items-center justify-center gap-1.5 rounded-(--radius-button) text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-white transition-colors duration-300",
                          isAdded ? "bg-accent" : "bg-ink hover:bg-accent",
                        )}
                      >
                        {isAdded ? (
                          <>
                            Added <CheckIcon className="h-3.5 w-3.5" />
                          </>
                        ) : (
                          "Add"
                        )}
                      </button>
                    </div>
                  </motion.div>
                </li>
              );
            })}
          </motion.ul>
        </AnimatePresence>
      </div>

      {/* Complete the look */}
      <button
        type="button"
        onClick={onComplete}
        className="mt-6 flex h-14 w-full items-center justify-between gap-4 rounded-(--radius-button) bg-ink px-5 text-white transition-colors duration-300 hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent sm:px-6"
      >
        <span className="inline-flex items-center gap-2 text-[0.75rem] font-medium uppercase tracking-[0.18em]">
          {allAdded ? (
            <>
              Look added <CheckIcon className="h-4 w-4" />
            </>
          ) : (
            "Complete the look"
          )}
        </span>
        <span className="text-[0.75rem] uppercase tracking-[0.14em] text-white/70">
          Total{" "}
          <span className="ml-1 text-[0.875rem] tracking-normal text-white tabular-nums">
            {formatCurrency(total, look.hero.currency)}
          </span>
        </span>
      </button>
      <p
        aria-live="polite"
        className={cn(
          "mt-2.5 min-h-5 text-[0.6875rem] leading-relaxed",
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
  );
}
