"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types";
import { shortDescription } from "@/lib/looks";
import { SafeImage } from "@/components/ui/SafeImage";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { cn } from "@/utils/cn";
import { SizePicker } from "./SizePicker";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * The Rail — every piece in the catalogue hung along one rod. Drag (or swipe,
 * or use the arrows) to move along it; tap a piece to take it down and see it
 * up close with its sizes and an Add button.
 */
export function TheRail({
  products,
  sizes,
  onSize,
  onAdd,
  added,
  missing,
}: {
  products: Product[];
  sizes: Record<string, string>;
  onSize: (p: Product, size: string) => void;
  onAdd: (p: Product) => void;
  added: Set<string>;
  missing: Set<string>;
}) {
  const reduce = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const drag = useRef<{ x: number; left: number; moved: boolean } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const detail = useRef<HTMLDivElement>(null);

  // On a phone the piece opens below the fold; bring it into view once it
  // has rendered. Does nothing when it is already on screen.
  useEffect(() => {
    if (!selected) return;
    const t = setTimeout(
      () => detail.current?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "nearest" }),
      120,
    );
    return () => clearTimeout(t);
  }, [selected, reduce]);

  if (products.length === 0) return null;
  const piece = products.find((p) => p.handle === selected) ?? null;

  function nudge(dir: 1 | -1) {
    const el = scroller.current;
    if (el) el.scrollBy({ left: dir * el.clientWidth * 0.75, behavior: reduce ? "auto" : "smooth" });
  }

  // Mouse drag-to-scroll. Touch already scrolls natively, so only a mouse
  // pointer is handled; a drag that moved swallows the click that ends it.
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType !== "mouse" || !scroller.current) return;
    drag.current = { x: e.clientX, left: scroller.current.scrollLeft, moved: false };
  }
  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d || !scroller.current) return;
    const dx = e.clientX - d.x;
    if (!d.moved && Math.abs(dx) > 5) {
      d.moved = true;
      setDragging(true);
    }
    if (d.moved) scroller.current.scrollLeft = d.left - dx;
  }
  function endDrag() {
    const d = drag.current;
    drag.current = null;
    if (d?.moved) setTimeout(() => setDragging(false), 0);
  }

  return (
    <section className="border-t border-line bg-paper py-12 sm:py-16" aria-label="The Rail">
      <Container>
        <div className="flex items-end justify-between gap-6">
          <div>
            <p className="eyebrow">Every piece</p>
            <h2 className="mt-2 font-display text-[2.5rem] leading-none text-ink sm:text-[3.5rem]">The Rail</h2>
          </div>
          <div className="flex items-center gap-5">
            <p className="hidden max-w-[16rem] text-right text-xs uppercase leading-relaxed tracking-[0.12em] text-stone md:block">
              Tap a piece to take it down. Drag the rail to look along it.
            </p>
            <div className="flex gap-2">
              <RailArrow label="Scroll the rail back" onClick={() => nudge(-1)}>
                <ChevronLeftIcon className="h-4 w-4" />
              </RailArrow>
              <RailArrow label="Scroll the rail on" onClick={() => nudge(1)}>
                <ChevronRightIcon className="h-4 w-4" />
              </RailArrow>
            </div>
          </div>
        </div>
      </Container>

      {/* The rod, and the pieces hanging from it. */}
      <div className="relative mt-8">
        <div aria-hidden className="pointer-events-none absolute inset-x-0 top-3 h-px bg-ink/40" />
        <div
          ref={scroller}
          className={cn(
            "flex gap-5 overflow-x-auto px-[max(1.25rem,calc((100vw-80rem)/2+1.25rem))] pb-4 pt-0 [scrollbar-width:none] sm:gap-7",
            dragging ? "cursor-grabbing select-none" : "cursor-grab snap-x snap-mandatory",
          )}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerLeave={endDrag}
        >
          {products.map((p) => {
            const isSelected = p.handle === selected;
            return (
              <button
                key={p.handle}
                type="button"
                onClick={() => {
                  if (dragging) return;
                  setSelected(isSelected ? null : p.handle);
                }}
                aria-pressed={isSelected}
                aria-label={`${p.title}, ${formatCurrency(p.price, p.currency)}`}
                className={cn(
                  "group flex w-36 shrink-0 snap-start flex-col items-center text-left transition-[opacity,transform] duration-500 sm:w-44",
                  selected && !isSelected && "opacity-45",
                  isSelected && "-translate-y-1",
                )}
              >
                {/* Hanger hook */}
                <span aria-hidden className="block h-6 w-4 rounded-t-full border-x border-t border-ink/50" />
                <span className="relative block aspect-[2/3] w-full overflow-hidden bg-mist">
                  <SafeImage
                    src={p.images[0].src}
                    alt=""
                    fill
                    draggable={false}
                    sizes="176px"
                    className="pointer-events-none object-cover object-top transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                </span>
                <span className="mt-3 block w-full truncate text-xs text-ink">{productDisplayTitle(p)}</span>
                <span className="price mt-0.5 block w-full text-xs text-stone">
                  {formatCurrency(p.price, p.currency)}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* The piece taken down */}
      <Container>
        <AnimatePresence mode="wait">
          {piece && (
            <motion.div
              ref={detail}
              key={piece.handle}
              initial={{ opacity: 0, y: reduce ? 0 : 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : 8 }}
              transition={{ duration: 0.45, ease: EASE }}
              className="mt-8 grid gap-6 border border-line bg-white p-5 sm:grid-cols-[180px_minmax(0,1fr)] sm:p-7 md:grid-cols-[220px_minmax(0,1fr)]"
              role="region"
              aria-label={`${piece.title} — taken down from the rail`}
            >
              <div className="relative mx-auto aspect-[2/3] w-40 overflow-hidden bg-mist sm:w-full">
                <SafeImage
                  src={piece.images[0].src}
                  alt={piece.images[0].alt || piece.title}
                  fill
                  sizes="220px"
                  className="object-cover object-top"
                />
              </div>
              <div className="flex min-w-0 flex-col">
                <p className="eyebrow">{piece.category ?? "CONROY"}</p>
                <h3 className="mt-2 font-display text-[1.75rem] leading-tight text-ink sm:text-[2.125rem]">
                  {productDisplayTitle(piece)}
                </h3>
                <p className="price mt-2 text-ink">{formatCurrency(piece.price, piece.currency)}</p>
                <p className="mt-4 max-w-prose text-sm leading-relaxed text-ink-soft">{shortDescription(piece)}</p>
                <p className="mt-5 text-[0.6875rem] uppercase tracking-[0.14em] text-stone">
                  Size{piece.fit ? ` · ${piece.fit}` : ""}
                </p>
                <SizePicker
                  className="mt-2"
                  label={`Size for ${piece.title}`}
                  sizes={piece.sizes}
                  value={sizes[piece.handle]}
                  error={missing.has(piece.handle)}
                  onChange={(s) => onSize(piece, s)}
                />
                {missing.has(piece.handle) && (
                  <p className="mt-2 text-xs font-medium text-accent">Choose a size</p>
                )}
                <div className="mt-6 flex flex-wrap gap-3">
                  <Button type="button" size="sm" onClick={() => onAdd(piece)}>
                    {added.has(piece.handle) ? (
                      <>
                        <CheckIcon className="h-4 w-4" /> Added
                      </>
                    ) : (
                      "Add to bag"
                    )}
                  </Button>
                  <Button href={`/products/${piece.handle}`} size="sm" variant="outline">
                    View details
                  </Button>
                  <button
                    type="button"
                    onClick={() => setSelected(null)}
                    className="nav-label px-2 text-stone hover:text-ink"
                  >
                    Back on the rail
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
        <p className="mt-6 text-center">
          <Link href="/collections/all" className="nav-label text-ink hover:text-accent">
            Shop the full collection
          </Link>
        </p>
      </Container>
    </section>
  );
}

function RailArrow({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      className="grid h-11 w-11 place-items-center rounded-full border border-ink/20 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
    >
      {children}
    </button>
  );
}
