"use client";

import { createContext, useCallback, useContext, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { GarmentCrop } from "./Garment";

/**
 * "Into the bag": when a piece is added, a copy of its garment lifts off the
 * hanger and drops into a CONROY shopping bag that rises from the foot of the
 * screen, then the bag sinks away. Purely visual — the cart itself is updated
 * by the caller before this runs.
 */

interface Flight {
  id: number;
  src: string;
  rect: DOMRect;
  delay: number;
}

type Fly = (items: { el: HTMLElement | null; src: string }[]) => void;

const BagContext = createContext<Fly>(() => {});
export const useBagFlight = () => useContext(BagContext);

const EASE = [0.22, 1, 0.36, 1] as const;
const FLIGHT_MS = 900;

export function BagFlightProvider({ children }: { children: React.ReactNode }) {
  const reduce = useReducedMotion();
  const [flights, setFlights] = useState<Flight[]>([]);
  const [bagOpen, setBagOpen] = useState(false);
  const nextId = useRef(0);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const fly = useCallback<Fly>(
    (items) => {
      const launched = items
        .filter((i): i is { el: HTMLElement; src: string } => Boolean(i.el))
        .map((i, n) => ({
          id: nextId.current++,
          src: i.src,
          rect: i.el.getBoundingClientRect(),
          delay: reduce ? 0 : n * 0.14,
        }));
      if (launched.length === 0) return;
      setBagOpen(true);
      if (!reduce) setFlights((f) => [...f, ...launched]);
      if (closeTimer.current) clearTimeout(closeTimer.current);
      const last = launched[launched.length - 1].delay * 1000;
      closeTimer.current = setTimeout(() => setBagOpen(false), FLIGHT_MS + last + 650);
      setTimeout(
        () => setFlights((f) => f.filter((x) => !launched.some((l) => l.id === x.id))),
        FLIGHT_MS + last + 100,
      );
    },
    [reduce],
  );

  return (
    <BagContext.Provider value={fly}>
      {children}
      <div aria-hidden className="pointer-events-none fixed inset-0 z-[70] overflow-hidden">
        <AnimatePresence>
          {bagOpen && (
            <motion.div
              key="bag"
              className="absolute bottom-0 left-1/2 w-[150px] -translate-x-1/2 sm:w-[190px]"
              initial={{ y: "115%" }}
              animate={{ y: "18%" }}
              exit={{ y: "120%", transition: { duration: 0.5, ease: [0.4, 0, 1, 1] } }}
              transition={{ type: "spring", stiffness: 240, damping: 24 }}
            >
              <ShoppingBag />
            </motion.div>
          )}
        </AnimatePresence>
        {flights.map((f) => (
          <FlyingGarment key={f.id} flight={f} />
        ))}
      </div>
    </BagContext.Provider>
  );
}

function FlyingGarment({ flight }: { flight: Flight }) {
  const { rect, src, delay } = flight;
  const vw = typeof window === "undefined" ? 0 : window.innerWidth;
  const vh = typeof window === "undefined" ? 0 : window.innerHeight;
  // Into the mouth of the bag: centred, a little above the bottom edge.
  const toX = vw / 2 - rect.left - rect.width / 2;
  const toY = vh - 150 - rect.top - rect.height / 2;
  return (
    <motion.div
      className="absolute"
      style={{ left: rect.left, top: rect.top, width: rect.width, transformOrigin: "50% 0%" }}
      initial={{ x: 0, y: 0, scale: 1, rotate: 0, opacity: 1 }}
      animate={{
        // Lift off the hanger, then arc down into the bag.
        x: [0, 0, toX],
        y: [0, -24, toY],
        scale: [1, 1.03, 0.42],
        rotate: [0, -4, 6],
        opacity: [1, 1, 0],
      }}
      transition={{
        default: { duration: FLIGHT_MS / 1000, delay, ease: EASE, times: [0, 0.22, 1] },
        opacity: { duration: FLIGHT_MS / 1000, delay, times: [0, 0.88, 1] },
      }}
    >
      <GarmentCrop src={src} alt="" sizes="200px" />
    </motion.div>
  );
}

/** A white paper bag with rope handles and the CONROY wordmark. */
function ShoppingBag() {
  return (
    <div className="relative">
      <svg viewBox="0 0 200 70" className="absolute inset-x-0 -top-[30%] mx-auto w-[62%]" fill="none">
        <path d="M40 70 C40 10 80 6 80 40" stroke="#0a0a0b" strokeWidth="3.5" strokeLinecap="round" />
        <path d="M120 40 C120 6 160 10 160 70" stroke="#0a0a0b" strokeWidth="3.5" strokeLinecap="round" />
      </svg>
      <div className="relative grid aspect-[5/6] place-items-center rounded-[3px] bg-white shadow-[0_30px_60px_-20px_rgba(10,10,11,0.35),inset_0_-12px_24px_rgba(10,10,11,0.05)]">
        <div className="text-center">
          <p className="font-display text-[1.35rem] tracking-[0.28em] text-ink sm:text-[1.65rem]">CONROY</p>
          <p className="mt-1 text-[0.5rem] uppercase tracking-[0.3em] text-stone">Premium denim</p>
        </div>
      </div>
    </div>
  );
}
