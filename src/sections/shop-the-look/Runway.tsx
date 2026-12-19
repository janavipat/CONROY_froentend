"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
  type MotionValue,
} from "framer-motion";
import type { Look } from "@/lib/looks";
import { SafeImage } from "@/components/ui/SafeImage";
import { ChevronLeftIcon, ChevronRightIcon } from "@/components/ui/Icons";
import { cn } from "@/utils/cn";
import { MODEL_FEATHER } from "./Garment";

const EASE = [0.16, 1, 0.3, 1] as const;

/** Signed distance from `p` to slot `i` on a loop of `n`, in (-n/2, n/2]. */
export function loopDistance(i: number, p: number, n: number): number {
  const d = (((i - p) % n) + n) % n;
  return d > n / 2 ? d - n : d;
}

/**
 * The runway: every look's model on one looping track. The centre model
 * stands in front at full height; its neighbours step back — smaller, softer
 * and paler — and the rest wait out of sight. `progress` is the track
 * position in looks (0 = first look centred); dragging moves it directly,
 * releasing springs it to the nearest look, and fast movement blurs the
 * models in proportion to speed.
 */
export function Runway({
  looks,
  active,
  progress,
  onDragTo,
  onSettle,
  onStep,
  onSelect,
}: {
  looks: Look[];
  active: number;
  progress: MotionValue<number>;
  onDragTo: (p: number) => void;
  onSettle: (target: number) => void;
  onStep: (delta: 1 | -1) => void;
  onSelect: (index: number) => void;
}) {
  const reduce = useReducedMotion() ?? false;
  const stage = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [dragging, setDragging] = useState(false);
  const panStart = useRef(0);
  const velocity = useVelocity(progress);

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Neighbours sit about a third of the stage out on a wide screen; on a
  // phone they only peek in from the edges.
  const spacing = Math.max(1, width < 640 ? width * 0.5 : width * 0.31);
  const look = looks[active];
  const count = looks.length;

  return (
    <div
      ref={stage}
      className="relative isolate h-full min-h-[440px] select-none overflow-hidden outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      tabIndex={0}
      role="region"
      aria-roledescription="carousel"
      aria-label={`Look ${active + 1} of ${count}: ${look.title}. Drag, swipe or use the arrow keys to change look.`}
      onKeyDown={(e) => {
        if (e.key === "ArrowLeft") onStep(-1);
        if (e.key === "ArrowRight") onStep(1);
      }}
    >
      {/* Studio floor: a soft pool of light and the line where the models stand. */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 55% 60% at 50% 58%, rgba(255,255,255,0.55), transparent 70%)",
        }}
      />
      <div aria-hidden className="pointer-events-none absolute inset-x-[8%] bottom-[22%] h-px bg-ink/10 sm:bottom-[9%]" />

      {/* The track. Pan anywhere on the stage; vertical scrolling still works on touch. */}
      <motion.div
        className={cn("absolute inset-0", dragging ? "cursor-grabbing" : "cursor-grab", "md:cursor-none")}
        style={{ touchAction: "pan-y" }}
        onPanStart={() => {
          panStart.current = progress.get();
          setDragging(true);
        }}
        onPan={(_, info) => onDragTo(panStart.current - info.offset.x / spacing)}
        onPanEnd={(_, info) => {
          setDragging(false);
          // A flick carries on to the next look in its direction; a slow
          // release settles on whichever look is nearest.
          const p = progress.get();
          const target =
            Math.abs(info.velocity.x) > 350 ? (info.velocity.x < 0 ? Math.ceil(p) : Math.floor(p)) : Math.round(p);
          onSettle(target);
        }}
      >
        {width > 0 &&
          looks.map((l, i) => (
            <RunwayModel
              key={l.id}
              look={l}
              index={i}
              count={count}
              progress={progress}
              velocity={velocity}
              spacing={spacing}
              reduce={reduce}
              priority={i === 0}
              onSelect={() => onSelect(i)}
            />
          ))}
      </motion.div>

      <DragCursor stage={stage} dragging={dragging} />

      {/* Caption, top left */}
      <div className="pointer-events-none absolute left-5 top-5 z-[60] sm:left-8 sm:top-7">
        <h1 className="nav-label text-ink">Shop the Look</h1>
        <p className="mt-1 text-[0.6875rem] uppercase tracking-[0.16em] text-stone">Styled by CONROY</p>
      </div>

      {/* Look title and controls, along the floor */}
      <div className="absolute inset-x-5 bottom-5 z-[60] flex items-end justify-between gap-4 sm:inset-x-8 sm:bottom-7">
        <div className="pointer-events-none min-w-0">
          <p className="text-[0.6875rem] uppercase tracking-[0.18em] text-stone tabular-nums">
            Look {String(active + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </p>
          <div className="relative mt-1 h-[2.1rem] overflow-hidden sm:h-[2.6rem]">
            <AnimatePresence initial={false} mode="popLayout">
              <motion.p
                key={look.id}
                className="truncate font-display text-[1.3rem] leading-[1.55] text-ink sm:text-[1.9rem] sm:leading-[1.35]"
                initial={{ y: reduce ? 0 : "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: reduce ? 0 : "-100%", opacity: 0 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                {look.title}
              </motion.p>
            </AnimatePresence>
          </div>
          {/* Progress: one tick per look. */}
          <div className="mt-3 flex gap-1.5" aria-hidden>
            {looks.map((l, i) => (
              <span
                key={l.id}
                className={cn(
                  "h-[2px] transition-all duration-500",
                  i === active ? "w-7 bg-ink" : "w-3 bg-ink/20",
                )}
              />
            ))}
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Link
            href={`/products/${look.hero.handle}`}
            className="nav-label mr-3 hidden text-ink-soft transition-colors hover:text-accent xl:inline"
          >
            View worn piece
          </Link>
          <RoundButton label="Previous look" onClick={() => onStep(-1)}>
            <ChevronLeftIcon className="h-4 w-4" />
          </RoundButton>
          <RoundButton label="Next look" onClick={() => onStep(1)}>
            <ChevronRightIcon className="h-4 w-4" />
          </RoundButton>
        </div>
      </div>
    </div>
  );
}

function RunwayModel({
  look,
  index,
  count,
  progress,
  velocity,
  spacing,
  reduce,
  priority,
  onSelect,
}: {
  look: Look;
  index: number;
  count: number;
  progress: MotionValue<number>;
  velocity: MotionValue<number>;
  spacing: number;
  reduce: boolean;
  priority: boolean;
  onSelect: () => void;
}) {
  const d = useTransform(progress, (p) => loopDistance(index, p, count));
  const x = useTransform(d, (v) => v * spacing);
  const scale = useTransform(d, (v) => {
    const a = Math.abs(v);
    return a <= 1 ? 1 - 0.42 * a : Math.max(0.42, 0.58 - 0.16 * (a - 1));
  });
  const opacity = useTransform(d, (v) => {
    const a = Math.abs(v);
    return a <= 1 ? 1 - 0.22 * a : Math.max(0, 0.78 - 0.78 * (a - 1));
  });
  // Depth blur for the models behind, plus motion blur while the track moves.
  const filter = useTransform([d, velocity], ([v, speed]: number[]) => {
    const depth = Math.min(Math.abs(v), 2) * 1.1;
    const motionBlur = reduce ? 0 : Math.min(Math.abs(speed) * 2.6, 9);
    return `blur(${(depth + motionBlur).toFixed(2)}px) saturate(${(1 - Math.min(Math.abs(v), 1) * 0.25).toFixed(2)})`;
  });
  const zIndex = useTransform(d, (v) => 50 - Math.round(Math.abs(v) * 10));
  const pointerEvents = useTransform(d, (v) => (Math.abs(v) > 1.5 ? "none" : "auto"));

  return (
    <motion.div
      className="pointer-events-none absolute inset-x-0 bottom-[22%] flex h-[70%] justify-center sm:bottom-[9%] sm:h-[83%]"
      style={{ zIndex }}
    >
      <motion.button
        type="button"
        tabIndex={-1}
        aria-label={`Show ${look.title}`}
        onTap={onSelect}
        className="relative aspect-[2/3] h-full origin-bottom"
        style={{ x, scale, opacity, filter, pointerEvents }}
      >
        <SafeImage
          src={look.hero.images[0].src}
          alt={look.hero.images[0].alt || look.hero.title}
          fill
          priority={priority}
          draggable={false}
          sizes="(max-width: 640px) 80vw, (max-width: 1024px) 50vw, 32vw"
          className="pointer-events-none select-none object-cover"
          style={MODEL_FEATHER}
        />
      </motion.button>
    </motion.div>
  );
}

/** A round "Drag" badge that follows the mouse over the runway. */
function DragCursor({
  stage,
  dragging,
}: {
  stage: React.RefObject<HTMLDivElement | null>;
  dragging: boolean;
}) {
  const [visible, setVisible] = useState(false);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const x = useSpring(mx, { stiffness: 500, damping: 40 });
  const y = useSpring(my, { stiffness: 500, damping: 40 });

  useEffect(() => {
    const el = stage.current;
    if (!el) return;
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      const r = el.getBoundingClientRect();
      mx.set(e.clientX - r.left);
      my.set(e.clientY - r.top);
      setVisible(true);
    };
    const leave = () => setVisible(false);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerleave", leave);
    return () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerleave", leave);
    };
  }, [stage, mx, my]);

  return (
    <motion.div
      aria-hidden
      className="pointer-events-none absolute left-0 top-0 z-[55] hidden md:block"
      style={{ x, y }}
    >
      <motion.div
        className={cn(
          "grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-[0.625rem] font-medium uppercase tracking-[0.2em] text-white",
          dragging ? "bg-accent" : "bg-ink",
        )}
        animate={{ scale: visible ? (dragging ? 0.82 : 1) : 0, opacity: visible ? 1 : 0 }}
        transition={{ type: "spring", stiffness: 400, damping: 28 }}
      >
        Drag
      </motion.div>
    </motion.div>
  );
}

function RoundButton({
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
      className="grid h-11 w-11 place-items-center rounded-full border border-ink/20 bg-white/70 text-ink backdrop-blur transition-colors hover:border-ink hover:bg-ink hover:text-white"
    >
      {children}
    </button>
  );
}
