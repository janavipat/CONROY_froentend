"use client";

import { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  animate,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  type AnimationPlaybackControls,
} from "framer-motion";
import type { Product } from "@/types";
import type { Look } from "@/lib/looks";
import { useAddToCart } from "@/lib/use-add-to-cart";
import { useCart } from "@/lib/cart-context";
import { BagFlightProvider, useBagFlight } from "./BagFlight";
import { Runway, loopDistance } from "./Runway";
import { LookPanel } from "./LookPanel";
import { TheRail } from "./TheRail";

type Status = { text: string; tone: "info" | "error" | "success" } | null;

const mod = (i: number, n: number) => ((i % n) + n) % n;

/**
 * Shop the Look — the runway with the look's pieces beside it, and The Rail
 * below. Every product, photograph, size and price is live catalogue data
 * (see lib/looks.ts); adding goes through the same cart path as the product
 * page (useAddToCart), without opening the cart drawer over the animation.
 */
export function ShopTheLook({ looks, railProducts }: { looks: Look[]; railProducts: Product[] }) {
  if (looks.length === 0) {
    return (
      <section className="grid min-h-[60svh] place-items-center bg-mist px-6 text-center">
        <div>
          <h1 className="font-display text-[2rem] text-ink">Shop the Look</h1>
          <p className="mt-3 text-ink-soft">New looks are on their way.</p>
          <Link href="/collections/all" className="nav-label mt-6 inline-block text-ink hover:text-accent">
            Shop all
          </Link>
        </div>
      </section>
    );
  }
  return (
    <BagFlightProvider>
      <Experience looks={looks} railProducts={railProducts} />
    </BagFlightProvider>
  );
}

function Experience({ looks, railProducts }: { looks: Look[]; railProducts: Product[] }) {
  const reduce = useReducedMotion() ?? false;
  const addToCart = useAddToCart();
  const { openCart } = useCart();
  const fly = useBagFlight();
  const n = looks.length;

  // ---- Sizes, validation and feedback ----
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [missing, setMissing] = useState<Set<string>>(new Set());
  const [added, setAdded] = useState<Set<string>>(new Set());
  const [lifted, setLifted] = useState<Set<string>>(new Set());
  const [status, setStatus] = useState<Status>(null);

  // ---- Runway position ----
  const progress = useMotionValue(0);
  const target = useRef(0);
  const anim = useRef<AnimationPlaybackControls | null>(null);
  const [active, setActive] = useState(0);

  const activeRef = useRef(0);
  useMotionValueEvent(progress, "change", (p) => {
    const i = mod(Math.round(p), n);
    if (i === activeRef.current) return;
    activeRef.current = i;
    setActive(i);
    // A new look starts with a clean slate of prompts.
    setMissing(new Set());
    setStatus(null);
  });

  const settle = useCallback(
    (to: number) => {
      target.current = to;
      anim.current?.stop();
      anim.current = animate(
        progress,
        to,
        reduce
          ? { duration: 0.25, ease: "easeOut" }
          : { type: "spring", stiffness: 140, damping: 22, restDelta: 0.0005 },
      );
    },
    [progress, reduce],
  );
  const dragTo = useCallback(
    (p: number) => {
      anim.current?.stop();
      target.current = p;
      progress.set(p);
    },
    [progress],
  );
  const step = useCallback((delta: 1 | -1) => settle(Math.round(target.current) + delta), [settle]);
  const select = useCallback(
    (i: number) => {
      const cur = Math.round(target.current);
      settle(cur + Math.round(loopDistance(i, mod(cur, n), n)));
    },
    [settle, n],
  );

  const look = looks[active];

  const garments = useRef(new Map<string, HTMLDivElement>());
  const garmentRef = useCallback(
    (handle: string) => (el: HTMLDivElement | null) => {
      if (el) garments.current.set(handle, el);
      else garments.current.delete(handle);
    },
    [],
  );

  function pulse(setter: typeof setAdded, handles: string[], ms: number) {
    setter((prev) => new Set([...prev, ...handles]));
    setTimeout(() => {
      setter((prev) => {
        const next = new Set(prev);
        handles.forEach((h) => next.delete(h));
        return next;
      });
    }, ms);
  }

  /**
   * A chosen size also fills in the look's other pieces that have none yet and
   * come in it — every CONROY piece is sized by waist. Choices already made
   * are left alone.
   */
  function chooseSize(product: Product, size: string, within: Product[]) {
    setSizes((prev) => {
      const next = { ...prev, [product.handle]: size };
      for (const p of within) {
        if (p.handle !== product.handle && !prev[p.handle] && p.sizes.includes(size)) next[p.handle] = size;
      }
      return next;
    });
    setMissing((prev) => {
      const next = new Set(prev);
      next.delete(product.handle);
      for (const p of within) if (p.sizes.includes(size)) next.delete(p.handle);
      return next;
    });
    setStatus(null);
  }

  function add(pieces: Product[], from: (p: Product) => HTMLElement | null, label?: string) {
    const without = pieces.filter((p) => !sizes[p.handle]);
    if (without.length > 0) {
      setMissing(new Set(without.map((p) => p.handle)));
      setStatus({
        tone: "error",
        text:
          pieces.length > 1 && without.length === pieces.length
            ? "Choose a size for each piece to complete the look."
            : `Choose a size for ${without.map((p) => p.title).join(" and ")}.`,
      });
      return false;
    }
    for (const p of pieces) addToCart(p, sizes[p.handle], 1, { openDrawer: false });
    fly(pieces.map((p) => ({ el: from(p), src: p.images[0].src })));
    pulse(setLifted, pieces.map((p) => p.handle), reduce ? 0 : 1150);
    pulse(setAdded, pieces.map((p) => p.handle), 2200);
    setStatus({
      tone: "success",
      text:
        label ??
        (pieces.length === 1
          ? `${pieces[0].title}, size ${sizes[pieces[0].handle]}, is in your bag.`
          : `${pieces.length} pieces are in your bag.`),
    });
    return true;
  }

  return (
    <>
      <section aria-label="Shop the look" className="relative bg-mist">
        {/* Two balanced columns, one screen tall on desktop: runway left, the
            look's pieces right on a slightly lighter ground. */}
        <div className="mx-auto grid max-w-[110rem] lg:h-[calc(100svh-81px)] lg:min-h-[640px] lg:grid-cols-[minmax(0,1fr)_minmax(540px,0.9fr)] xl:grid-cols-[minmax(0,1.05fr)_minmax(600px,0.95fr)]">
          <div className="h-[72svh] min-h-[480px] sm:h-[74svh] lg:h-full lg:min-h-0">
            <Runway
              looks={looks}
              active={active}
              progress={progress}
              onDragTo={dragTo}
              onSettle={settle}
              onStep={step}
              onSelect={select}
            />
          </div>
          <div className="border-t border-ink/[0.07] bg-white/45 px-5 pb-10 pt-7 sm:px-8 lg:min-h-0 lg:border-l lg:border-t-0 lg:px-10 lg:py-7 xl:px-12">
            <LookPanel
              look={look}
              sizes={sizes}
              missing={missing}
              added={added}
              lifted={lifted}
              status={status}
              onSize={(p, s) => chooseSize(p, s, look.pieces)}
              onAdd={(p) => add([p], (x) => garments.current.get(x.handle) ?? null)}
              onComplete={() =>
                add(look.pieces, (x) => garments.current.get(x.handle) ?? null, `${look.title} is in your bag.`)
              }
              onViewBag={openCart}
              garmentRef={garmentRef}
            />
          </div>
        </div>
      </section>

      <TheRail
        products={railProducts}
        sizes={sizes}
        missing={missing}
        added={added}
        onSize={(p, s) => chooseSize(p, s, [p])}
        onAdd={(p, el) => add([p], () => el)}
      />
    </>
  );
}
