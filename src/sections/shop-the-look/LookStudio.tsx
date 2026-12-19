"use client";

import { useCallback, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types";
import type { Look } from "@/lib/looks";
import { shortDescription } from "@/lib/looks";
import { useAddToCart } from "@/lib/use-add-to-cart";
import { useToast } from "@/components/ui/Toast";
import { SafeImage } from "@/components/ui/SafeImage";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import { formatCurrency } from "@/utils/format";
import { productDisplayTitle } from "@/lib/catalog-taxonomy";
import { cn } from "@/utils/cn";
import { TheRail } from "./TheRail";
import { SizePicker } from "./SizePicker";

const EASE = [0.16, 1, 0.3, 1] as const;

/**
 * Shop the Look — an editorial stage with the current look's photograph at the
 * centre and its neighbours either side, the pieces in the look beside it
 * (each with its own size and Add button, plus "Complete the look"), and The
 * Rail below with every piece in the catalogue.
 *
 * Everything shown is a live product: photographs, names, prices and sizes
 * come from the catalogue API, and adding goes through the same cart path as
 * the product page (useAddToCart).
 */
export function LookStudio({ looks, railProducts }: { looks: Look[]; railProducts: Product[] }) {
  const reduce = useReducedMotion();
  const { toast } = useToast();
  const addToCart = useAddToCart();

  const [index, setIndex] = useState(0);
  const [direction, setDirection] = useState(1);
  // Sizes are kept per product, so a size chosen in one look is still chosen
  // when the same piece turns up on the rail.
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState("");

  const look = looks[index];
  const count = looks.length;

  const go = useCallback(
    (next: number) => {
      if (count === 0) return;
      const wrapped = (next + count) % count;
      setDirection(next > index ? 1 : -1);
      setIndex(wrapped);
      setMissing(new Set());
      setStatus("");
    },
    [count, index],
  );

  const flash = useCallback((handles: string[]) => {
    setAdded((prev) => new Set([...prev, ...handles]));
    setTimeout(() => {
      setAdded((prev) => {
        const next = new Set(prev);
        handles.forEach((h) => next.delete(h));
        return next;
      });
    }, 1800);
  }, []);

  /**
   * Choosing a size also fills it in for the look's other pieces that have no
   * size yet and come in it — every CONROY piece is sized by waist, so one
   * choice usually fits the whole look. Anything already chosen is left alone.
   */
  function chooseSize(product: Product, size: string, pieces: Product[] = look?.pieces ?? []) {
    setSizes((prev) => {
      const next = { ...prev, [product.handle]: size };
      for (const p of pieces) {
        if (p.handle !== product.handle && !prev[p.handle] && p.sizes.includes(size)) {
          next[p.handle] = size;
        }
      }
      return next;
    });
    setMissing((prev) => {
      const next = new Set(prev);
      next.delete(product.handle);
      for (const p of pieces) if (p.sizes.includes(size)) next.delete(p.handle);
      return next;
    });
    setStatus("");
  }

  function addOne(product: Product) {
    const size = sizes[product.handle];
    if (!size) {
      setMissing((prev) => new Set(prev).add(product.handle));
      const msg = `Choose a size for ${product.title}.`;
      setStatus(msg);
      toast(msg, "error");
      return;
    }
    addToCart(product, size, 1);
    flash([product.handle]);
    setStatus(`${product.title}, size ${size}, added to your bag.`);
    toast(`Added to your bag — ${product.title} (${size}).`, "success");
  }

  function completeLook() {
    if (!look) return;
    const without = look.pieces.filter((p) => !sizes[p.handle]);
    if (without.length > 0) {
      setMissing(new Set(without.map((p) => p.handle)));
      const msg =
        without.length === look.pieces.length
          ? "Choose a size for each piece to complete the look."
          : `Choose a size for ${without.map((p) => p.title).join(" and ")}.`;
      setStatus(msg);
      toast(msg, "error");
      return;
    }
    for (const p of look.pieces) addToCart(p, sizes[p.handle], 1);
    flash(look.pieces.map((p) => p.handle));
    const msg = `${look.title}: ${look.pieces.length} pieces added to your bag.`;
    setStatus(msg);
    toast(msg, "success");
  }

  if (!look) {
    return (
      <Container className="py-section-sm text-center">
        <p className="text-body text-ink-soft">New looks are on their way.</p>
        <Link href="/collections/all" className="nav-label mt-6 inline-block text-ink hover:text-accent">
          Shop all
        </Link>
      </Container>
    );
  }

  const prev = looks[(index - 1 + count) % count];
  const next = looks[(index + 1) % count];
  const total = look.pieces.reduce((sum, p) => sum + p.price, 0);
  const slide = reduce ? 0 : 56;

  return (
    <>
      <section className="py-10 sm:py-14" aria-label="Shop the look">
        <Container>
          <div className="grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)] lg:gap-14">
            {/* ---------------- The stage ---------------- */}
            <div className="flex min-w-0 flex-col">
              <div className="flex items-end justify-between gap-4 border-b border-ink pb-5">
                <div className="min-w-0">
                  <p className="eyebrow">
                    Look {String(index + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
                  </p>
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.h2
                      key={look.id}
                      className="mt-2 font-display text-[1.5rem] leading-tight text-ink sm:text-[1.875rem]"
                      initial={{ opacity: 0, y: reduce ? 0 : 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: reduce ? 0 : -8 }}
                      transition={{ duration: 0.35, ease: EASE }}
                    >
                      {look.title}
                    </motion.h2>
                  </AnimatePresence>
                </div>
                <Link
                  href={`/products/${look.hero.handle}`}
                  className="nav-label hidden shrink-0 text-ink-soft hover:text-accent sm:block"
                >
                  View worn piece
                </Link>
              </div>
            <div
              className="relative mt-6 flex h-[min(72vh,640px)] min-h-[460px] items-end justify-center overflow-hidden bg-mist outline-none focus-visible:ring-2 focus-visible:ring-accent sm:h-[min(70vh,680px)]"
              tabIndex={0}
              role="region"
              aria-roledescription="carousel"
              aria-label={`Look ${index + 1} of ${count}: ${look.title}`}
              onKeyDown={(e) => {
                if (e.key === "ArrowLeft") go(index - 1);
                if (e.key === "ArrowRight") go(index + 1);
              }}
            >
              {/* Neighbouring looks, small and faded, like models waiting in
                  the wings. Tablet and up; on a phone the centre needs the room. */}
              {count > 1 && (
                <>
                  <SideModel look={prev} side="left" onClick={() => go(index - 1)} />
                  {count > 2 && <SideModel look={next} side="right" onClick={() => go(index + 1)} />}
                </>
              )}

              <AnimatePresence initial={false} mode="popLayout" custom={direction}>
                <motion.div
                  key={look.id}
                  custom={direction}
                  className="relative z-10 h-[92%] aspect-[2/3] max-w-[78%] cursor-grab active:cursor-grabbing sm:max-w-[52%] lg:max-w-[48%]"
                  initial={{ opacity: 0, x: direction * slide, scale: 0.97 }}
                  animate={{ opacity: 1, x: 0, scale: 1 }}
                  exit={{ opacity: 0, x: -direction * slide, scale: 0.97 }}
                  transition={{ duration: reduce ? 0.2 : 0.6, ease: EASE }}
                  drag={count > 1 ? "x" : false}
                  dragConstraints={{ left: 0, right: 0 }}
                  dragElastic={0.18}
                  onDragEnd={(_, info) => {
                    if (info.offset.x < -70) go(index + 1);
                    else if (info.offset.x > 70) go(index - 1);
                  }}
                >
                  <SafeImage
                    src={look.hero.images[0].src}
                    alt={look.hero.images[0].alt || `${look.hero.title} — worn in ${look.title}`}
                    fill
                    priority={index === 0}
                    draggable={false}
                    sizes="(max-width: 640px) 78vw, (max-width: 1024px) 52vw, 30vw"
                    className="pointer-events-none select-none object-cover object-top mix-blend-multiply"
                  />
                </motion.div>
              </AnimatePresence>

              {count > 1 && (
                <div className="absolute bottom-5 left-1/2 z-20 flex -translate-x-1/2 gap-2 sm:bottom-6 sm:left-auto sm:right-6 sm:translate-x-0">
                  <StageArrow label="Previous look" onClick={() => go(index - 1)}>
                    <ChevronLeftIcon className="h-4 w-4" />
                  </StageArrow>
                  <StageArrow label="Next look" onClick={() => go(index + 1)}>
                    <ChevronRightIcon className="h-4 w-4" />
                  </StageArrow>
                </div>
              )}
            </div>
            </div>

            {/* ---------------- The pieces ---------------- */}
            <div className="flex min-w-0 flex-col">
              <div className="border-b border-ink pb-5">
                <p className="eyebrow">In this look</p>
                <p className="nav-label mt-2 text-ink">
                  {look.pieces.length} {look.pieces.length === 1 ? "piece" : "pieces"} · {look.category}
                </p>
              </div>

              <AnimatePresence mode="wait" initial={false}>
                <motion.ul
                  key={look.id}
                  className="grid grid-cols-1 gap-x-4 gap-y-6 pt-6 sm:grid-cols-3"
                  initial={{ opacity: 0, y: reduce ? 0 : 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: reduce ? 0 : -12 }}
                  transition={{ duration: 0.4, ease: EASE }}
                >
                  {look.pieces.map((p, i) => (
                    <PieceCard
                      key={p.handle}
                      product={p}
                      role={i === 0 ? "Worn here" : "Pairs with"}
                      size={sizes[p.handle]}
                      missing={missing.has(p.handle)}
                      added={added.has(p.handle)}
                      onSize={(s) => chooseSize(p, s)}
                      onAdd={() => addOne(p)}
                    />
                  ))}
                </motion.ul>
              </AnimatePresence>

              {/* Complete the look */}
              <div className="mt-8">
                <button
                  type="button"
                  onClick={completeLook}
                  className="flex h-14 w-full items-center justify-between gap-4 rounded-(--radius-button) bg-ink px-6 text-white transition-colors duration-(--duration-button) hover:bg-accent focus-visible:outline-2 focus-visible:outline-offset-[3px] focus-visible:outline-accent"
                >
                  <span className="inline-flex items-center gap-2.5 text-[0.8125rem] font-medium uppercase tracking-[0.16em]">
                    {look.pieces.every((p) => added.has(p.handle)) ? (
                      <>
                        <CheckIcon className="h-4 w-4" /> Look added
                      </>
                    ) : (
                      "Complete the look"
                    )}
                  </span>
                  <span className="text-sm tabular-nums text-white/80">
                    {look.pieces.length} pieces · {formatCurrency(total, look.hero.currency)}
                  </span>
                </button>
                <p
                  className={cn(
                    "mt-3 min-h-5 text-xs",
                    missing.size > 0 ? "text-accent" : "text-stone",
                  )}
                  aria-live="polite"
                >
                  {status || "Choose your waist size once — it carries across the look. Offers apply in your bag."}
                </p>
              </div>
            </div>
          </div>

          {/* Look index — every look by name, for jumping straight to one. */}
          {count > 1 && (
            <nav aria-label="All looks" className="mt-8 flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none]">
              {looks.map((l, i) => (
                <button
                  key={l.id}
                  type="button"
                  onClick={() => go(i)}
                  aria-current={i === index ? "true" : undefined}
                  className={cn(
                    "shrink-0 rounded-(--radius-button) border px-4 py-2 text-xs uppercase tracking-[0.12em] transition-colors",
                    i === index
                      ? "border-ink bg-ink text-white"
                      : "border-line text-ink-soft hover:border-ink hover:text-ink",
                  )}
                >
                  {l.title}
                </button>
              ))}
            </nav>
          )}
        </Container>
      </section>

      <TheRail
        products={railProducts}
        sizes={sizes}
        onSize={(p, s) => chooseSize(p, s, [p])}
        onAdd={addOne}
        added={added}
        missing={missing}
      />
    </>
  );
}

function SideModel({ look, side, onClick }: { look: Look; side: "left" | "right"; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={`Show ${look.title}`}
      className={cn(
        "group absolute bottom-[4%] z-0 hidden aspect-[2/3] h-[58%] opacity-45 transition-opacity duration-500 hover:opacity-80 sm:block",
        side === "left" ? "left-[3%]" : "right-[3%]",
      )}
    >
      <SafeImage
        src={look.hero.images[0].src}
        alt=""
        fill
        sizes="18vw"
        className="object-cover object-top mix-blend-multiply grayscale-[35%] transition-[filter] duration-500 group-hover:grayscale-0"
      />
    </button>
  );
}

function StageArrow({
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
      className="grid h-11 w-11 place-items-center rounded-full border border-ink/20 bg-white/80 text-ink backdrop-blur transition-colors hover:border-ink hover:bg-ink hover:text-white"
    >
      {children}
    </button>
  );
}

function PieceCard({
  product,
  role,
  size,
  missing,
  added,
  onSize,
  onAdd,
}: {
  product: Product;
  role: string;
  size?: string;
  missing: boolean;
  added: boolean;
  onSize: (s: string) => void;
  onAdd: () => void;
}) {
  const href = `/products/${product.handle}`;
  const image = product.images[0];
  return (
    <li className="flex gap-4 sm:flex-col sm:gap-0">
      <Link
        href={href}
        className="group relative aspect-[3/4] w-28 shrink-0 overflow-hidden bg-mist sm:w-full"
        aria-label={product.title}
      >
        <SafeImage
          src={image.src}
          alt={image.alt || product.title}
          fill
          sizes="(max-width: 640px) 112px, (max-width: 1024px) 30vw, 14vw"
          className="object-cover object-bottom transition-transform duration-(--duration-slow) ease-[var(--ease-luxe)] group-hover:scale-[1.04]"
        />
      </Link>
      <div className="flex min-w-0 flex-1 flex-col sm:pt-4">
        <p className="text-[0.6875rem] uppercase tracking-[0.14em] text-stone">{role}</p>
        <Link href={href} className="display-product mt-1 block text-ink hover:text-accent">
          {productDisplayTitle(product)}
        </Link>
        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-soft">{shortDescription(product)}</p>
        <p className="price mt-2 text-ink">{formatCurrency(product.price, product.currency)}</p>
        <SizePicker
          className="mt-3"
          label={`Size for ${product.title}`}
          sizes={product.sizes}
          value={size}
          error={missing}
          onChange={onSize}
        />
        {missing && <p className="mt-2 text-xs font-medium text-accent">Choose a size</p>}
        <span aria-hidden className="hidden sm:block sm:h-3" />
        <Button
          type="button"
          size="sm"
          variant={added ? "primary" : "outline"}
          onClick={onAdd}
          className="mt-3 h-10 w-full px-3 sm:mt-auto"
          aria-label={`Add ${product.title} to bag`}
        >
          {added ? (
            <>
              <CheckIcon className="h-3.5 w-3.5" /> Added
            </>
          ) : (
            "Add"
          )}
        </Button>
      </div>
    </li>
  );
}
