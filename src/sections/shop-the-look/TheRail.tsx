"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  LayoutGroup,
  animate,
  motion,
  useMotionValue,
  useReducedMotion,
  useInView,
  useTransform,
} from "framer-motion";
import type { Product } from "@/types";
import { backImage, shortDescription } from "@/lib/looks";
import { SafeImage } from "@/components/ui/SafeImage";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import { cn } from "@/utils/cn";
import { FEATHER, GARMENT_ASPECT, GarmentCrop, Hanger } from "./Garment";
import { SizePicker } from "./SizePicker";

const EASE = [0.16, 1, 0.3, 1] as const;
const LAYOUT = { type: "spring", stiffness: 210, damping: 30 } as const;

/**
 * The Rail — every piece in the catalogue hanging along one rod.
 *
 * Drag the rail (mouse or touch) or use the arrows to look along it. Click a
 * piece to take it down: it lifts off the rod and comes forward, everything
 * else fades back, and its details open beside it. Drag across the piece to
 * turn it round and see the back. "Hang it back", Esc or a click on the
 * empty floor returns it to its place on the rod.
 */
export function TheRail({
  products,
  sizes,
  missing,
  added,
  onSize,
  onAdd,
}: {
  products: Product[];
  sizes: Record<string, string>;
  missing: Set<string>;
  added: Set<string>;
  onSize: (p: Product, size: string) => void;
  onAdd: (p: Product, from: HTMLElement | null) => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const section = useRef<HTMLElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const x = useMotionValue(0);
  const dragged = useRef(false);
  const [selected, setSelected] = useState<string | null>(null);
  const lastSelected = useRef<string | null>(null);
  // The pieces swing onto the rod the first time the rail scrolls into view.
  const shown = useInView(section, { once: true, amount: 0.25 });

  const piece = products.find((p) => p.handle === selected) ?? null;

  const hangBack = useCallback(() => {
    setSelected(null);
    // Return focus to the piece on the rail it came from.
    const handle = lastSelected.current;
    if (handle) {
      setTimeout(() => {
        section.current?.querySelector<HTMLElement>(`[data-rail-item="${handle}"]`)?.focus({ preventScroll: true });
      }, 50);
    }
  }, []);

  useEffect(() => {
    if (!selected) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && hangBack();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [selected, hangBack]);

  function bounds() {
    const vw = viewport.current?.clientWidth ?? 0;
    const tw = track.current?.scrollWidth ?? 0;
    return { min: Math.min(0, vw - tw), vw };
  }

  function nudge(dir: 1 | -1) {
    const { min, vw } = bounds();
    const target = Math.max(min, Math.min(0, x.get() - dir * vw * 0.6));
    animate(x, target, reduce ? { duration: 0 } : { type: "spring", stiffness: 140, damping: 24 });
  }

  function takeDown(handle: string) {
    if (dragged.current) return;
    lastSelected.current = handle;
    setSelected(handle);
  }

  if (products.length === 0) return null;

  return (
    <section
      ref={section}
      aria-label="The Rail"
      className="relative h-[92svh] min-h-[620px] overflow-hidden border-t border-ink/5 bg-mist lg:h-[calc(100svh-81px)] lg:min-h-[640px]"
    >
      <LayoutGroup id="the-rail">
        {/* The rod */}
        <div aria-hidden className="absolute inset-x-0 top-[13%] h-[2px] bg-ink/60" />

        {/* The pieces, hanging. The track drags inside the viewport. */}
        <div ref={viewport} className="absolute inset-x-0 top-[calc(13%-7px)] overflow-hidden pb-6">
          <motion.div
            ref={track}
            className={cn("flex w-max gap-6 px-[6vw] sm:gap-9", selected ? "pointer-events-none" : "cursor-grab active:cursor-grabbing")}
            style={{ x, touchAction: "pan-y" }}
            drag={selected ? false : "x"}
            dragConstraints={viewport}
            dragElastic={0.08}
            dragTransition={{ power: 0.28, timeConstant: 280 }}
            onDragStart={() => {
              dragged.current = true;
            }}
            onDragEnd={() => {
              setTimeout(() => {
                dragged.current = false;
              }, 0);
            }}
          >
            {products.map((p, i) => {
              const isSelected = p.handle === selected;
              return (
                <motion.button
                  key={p.handle}
                  type="button"
                  data-rail-item={p.handle}
                  onClick={() => takeDown(p.handle)}
                  aria-label={`${p.title}, ${formatCurrency(p.price, p.currency)} — take it down`}
                  className="group flex w-[104px] shrink-0 flex-col items-center text-left outline-none sm:w-[128px] lg:w-[min(150px,16svh)]"
                  style={{ originY: 0 }}
                  initial={reduce ? false : { opacity: 0, y: -12, rotate: -6 }}
                  animate={
                    !shown && !reduce
                      ? { opacity: 0, y: -12, rotate: -6 }
                      : {
                          opacity: selected && !isSelected ? 0.22 : 1,
                          y: 0,
                          rotate: 0,
                          filter: selected && !isSelected && !reduce ? "blur(2px)" : "blur(0px)",
                        }
                  }
                  whileHover={selected || reduce ? undefined : { rotate: 2.5 }}
                  transition={{
                    opacity: { duration: 0.45, delay: selected ? 0 : Math.min(i, 8) * 0.03 },
                    filter: { duration: 0.45 },
                    y: { type: "spring", stiffness: 200, damping: 18, delay: Math.min(i, 8) * 0.05 },
                    rotate: { type: "spring", stiffness: 120, damping: 8 },
                  }}
                >
                  <Hanger className="relative z-10 -mb-1 text-ink/70" />
                  <div className="w-full" style={{ aspectRatio: GARMENT_ASPECT }}>
                    {!isSelected && (
                      <motion.div layoutId={`rail-${p.handle}`} transition={LAYOUT}>
                        <GarmentCrop
                          src={p.images[0].src}
                          alt=""
                          sizes="384px"
                          className="transition-transform duration-500 group-focus-visible:scale-[1.04]"
                        />
                      </motion.div>
                    )}
                  </div>
                  <span
                    className={cn(
                      "mt-3 block w-full truncate text-center text-[0.6875rem] uppercase tracking-[0.1em] text-ink transition-opacity duration-300 group-focus-visible:underline",
                      selected && "opacity-0",
                    )}
                  >
                    {productDisplayTitle(p).replace(/^Men's\s+/i, "")}
                  </span>
                  <span className={cn("price mt-0.5 block text-[0.6875rem] text-stone transition-opacity", selected && "opacity-0")}>
                    {formatCurrency(p.price, p.currency)}
                  </span>
                </motion.button>
              );
            })}
          </motion.div>
        </div>

        {/* Headline and how-to, when nothing is taken down */}
        <AnimatePresence>
          {!selected && (
            <motion.div
              className="pointer-events-none absolute inset-x-5 bottom-6 flex items-end justify-between gap-6 sm:inset-x-[6vw] sm:bottom-10"
              initial={{ opacity: 0, y: reduce ? 0 : 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: reduce ? 0 : 20 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <h2 className="font-display text-[clamp(3.25rem,10vw,9rem)] leading-[0.85] tracking-[-0.02em] text-ink">
                The Rail
              </h2>
              <div className="pointer-events-auto flex flex-col items-end gap-4">
                <p className="hidden max-w-[15rem] text-right text-[0.6875rem] uppercase leading-relaxed tracking-[0.14em] text-ink-soft sm:block">
                  Click a piece to take it down.
                  <br />
                  Drag the rail to look along it.
                </p>
                <div className="flex gap-2">
                  <RailButton label="Move the rail back" onClick={() => nudge(-1)}>
                    <ChevronLeftIcon className="h-4 w-4" />
                  </RailButton>
                  <RailButton label="Move the rail on" onClick={() => nudge(1)}>
                    <ChevronRightIcon className="h-4 w-4" />
                  </RailButton>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* The piece, taken down */}
        <AnimatePresence>
          {piece && (
            <TakenDown
              key={piece.handle}
              piece={piece}
              reduce={reduce}
              size={sizes[piece.handle]}
              isMissing={missing.has(piece.handle)}
              isAdded={added.has(piece.handle)}
              onSize={(s) => onSize(piece, s)}
              onAdd={(el) => onAdd(piece, el)}
              onClose={hangBack}
            />
          )}
        </AnimatePresence>
      </LayoutGroup>
    </section>
  );
}

function TakenDown({
  piece,
  reduce,
  size,
  isMissing,
  isAdded,
  onSize,
  onAdd,
  onClose,
}: {
  piece: Product;
  reduce: boolean;
  size?: string;
  isMissing: boolean;
  isAdded: boolean;
  onSize: (s: string) => void;
  onAdd: (from: HTMLElement | null) => void;
  onClose: () => void;
}) {
  const front = useRef<HTMLDivElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const turn = useMotionValue(0);
  const panFrom = useRef(0);
  const showingBack = useTransform(turn, (r) => Math.abs((((r % 360) + 540) % 360) - 180) < 90);
  const [back, setBack] = useState(false);
  useEffect(() => showingBack.on("change", setBack), [showingBack]);
  useEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  const rear = backImage(piece);

  function settleTurn(r: number) {
    const target = Math.round(r / 180) * 180;
    animate(turn, target, { type: "spring", stiffness: 160, damping: 20 });
  }

  return (
    <motion.div
      // Below lg it is a full-screen sheet over the page (and the header),
      // scrolling on its own; from lg it sits inside the rail section.
      className="fixed inset-0 z-[60] overflow-y-auto overscroll-contain bg-mist lg:absolute lg:z-20 lg:overflow-hidden lg:bg-transparent"
      initial={{ opacity: 1 }}
      exit={{ opacity: 1 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      {/* Phone sheet: a close control that stays in reach while it scrolls. */}
      <div className="sticky top-0 z-10 flex justify-end bg-mist/90 px-5 py-3 backdrop-blur lg:hidden">
        <button
          type="button"
          onClick={onClose}
          className="h-10 rounded-full border border-ink/20 px-4 text-[0.6875rem] uppercase tracking-[0.16em] text-ink"
        >
          Hang it back ✕
        </button>
      </div>
      <div
        className="grid min-h-full grid-rows-[auto_1fr] items-start gap-6 px-5 pb-10 pt-8 lg:items-center lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:grid-rows-1 lg:gap-10 lg:px-[6vw] lg:py-0"
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
      >
        {/* The piece, forward and large. Drag across it to turn it round. */}
        <div className="flex justify-center lg:h-full lg:items-start lg:pt-[calc(13vh-10px)]">
          <div className="flex w-[min(46vw,24svh)] flex-col items-center lg:w-[min(24vw,29svh)]">
            <Hanger className="relative z-10 -mb-1 text-ink/70" />
            <motion.div layoutId={`rail-${piece.handle}`} transition={LAYOUT} className="w-full" style={{ perspective: 1200 }}>
              <motion.div
                className="relative w-full cursor-ew-resize"
                style={{ rotateY: turn, transformStyle: "preserve-3d", touchAction: "pan-y", aspectRatio: GARMENT_ASPECT }}
                onPanStart={() => {
                  panFrom.current = turn.get();
                }}
                onPan={(_, info) => turn.set(panFrom.current + info.offset.x * 0.7)}
                onPanEnd={(_, info) => settleTurn(turn.get() + info.velocity.x * 0.12)}
                onDoubleClick={() => settleTurn(turn.get() + 180)}
              >
                <div className="absolute inset-0" style={{ backfaceVisibility: "hidden" }}>
                  <GarmentCrop ref={front} src={piece.images[0].src} alt={`${piece.title} — front`} sizes="(max-width: 1024px) 100vw, 1080px" />
                </div>
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ ...FEATHER, backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
                >
                  <SafeImage
                    src={rear.src}
                    alt={`${piece.title} — back`}
                    fill
                    draggable={false}
                    sizes="(max-width: 1024px) 52vw, 30vw"
                    className="pointer-events-none select-none object-cover object-[center_70%]"
                  />
                </div>
              </motion.div>
            </motion.div>
            <p className="mt-4 text-[0.625rem] uppercase tracking-[0.18em] text-stone" aria-live="polite">
              {back ? "Back" : "Front"} · drag across it to turn it
            </p>
          </div>
        </div>

        {/* Its details */}
        <motion.div
          className="mx-auto w-full max-w-md lg:mx-0"
          initial={{ opacity: 0, x: reduce ? 0 : 40 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: reduce ? 0 : 30, transition: { duration: 0.25 } }}
          transition={{ duration: 0.55, ease: EASE, delay: reduce ? 0 : 0.15 }}
          role="dialog"
          aria-modal="false"
          aria-labelledby={`rail-detail-${piece.handle}`}
        >
          <div className="flex items-start justify-between gap-4">
            <p className="text-[0.6875rem] uppercase tracking-[0.18em] text-stone">{piece.category ?? "CONROY"}</p>
            <button
              type="button"
              onClick={onClose}
              className="text-[0.6875rem] uppercase tracking-[0.16em] text-ink underline-offset-4 hover:underline max-lg:hidden"
            >
              Hang it back ↑
            </button>
          </div>
          <h3
            id={`rail-detail-${piece.handle}`}
            ref={heading}
            tabIndex={-1}
            className="mt-3 font-display text-[2rem] leading-[1.05] text-ink outline-none sm:text-[2.5rem]"
          >
            {productDisplayTitle(piece)}
          </h3>
          <p className="mt-2 text-[0.6875rem] uppercase tracking-[0.16em] text-ink-soft">
            {[piece.color, piece.fit].filter(Boolean).join(" · ")}
          </p>
          <p className="price mt-4 text-[1.0625rem] text-ink">{formatCurrency(piece.price, piece.currency)}</p>
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">{shortDescription(piece)}</p>

          <p className="mt-6 text-[0.6875rem] uppercase tracking-[0.16em] text-stone">Size</p>
          <SizePicker
            className="mt-2"
            label={`Size for ${piece.title}`}
            sizes={piece.sizes}
            value={size}
            error={isMissing}
            onChange={onSize}
          />
          {isMissing && <p className="mt-2 text-xs font-medium text-accent">Choose a size</p>}

          <div className="mt-6 grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={() => onAdd(front.current)}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-(--radius-button) text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-white transition-colors",
                isAdded ? "bg-accent" : "bg-ink hover:bg-accent",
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
            <Link
              href={`/products/${piece.handle}`}
              className="flex h-12 items-center justify-center rounded-(--radius-button) border border-ink/30 text-[0.6875rem] font-medium uppercase tracking-[0.16em] text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
            >
              Full details
            </Link>
          </div>
          <p className="mt-4 text-[0.625rem] uppercase leading-relaxed tracking-[0.16em] text-stone">
            Drag across it for the other side. Esc to hang it back.
          </p>
        </motion.div>
      </div>
    </motion.div>
  );
}

function RailButton({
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
      className="grid h-11 w-11 place-items-center rounded-full border border-ink/20 bg-white/60 text-ink transition-colors hover:border-ink hover:bg-ink hover:text-white"
    >
      {children}
    </button>
  );
}
