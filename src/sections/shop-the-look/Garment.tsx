"use client";

import { forwardRef } from "react";
import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/utils/cn";

/*
 * Every CONROY product's first photograph is a full-length studio shot with
 * the model centred, so the trousers sit in a predictable band of the frame:
 * roughly 30–70% across and 45–97% down. Cropping to that band shows the
 * garment itself — the way a piece looks hanging on a rail — from the real
 * product photograph, with no new imagery.
 */
const CROP = { left: 0.3, top: 0.45, width: 0.4, height: 0.52 };
/** Width ÷ height of the crop box for a 2:3 source photograph. */
export const GARMENT_ASPECT = (CROP.width * 2) / (CROP.height * 3);

/** Soft edges so the studio backdrop melts into the page. */
export const FEATHER: React.CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0, #000 16%, #000 84%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 14%, #000 93%, transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0, #000 16%, #000 84%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 14%, #000 93%, transparent 100%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};

/** The trousers, cropped from a full-length photograph. */
export const GarmentCrop = forwardRef<
  HTMLDivElement,
  { src: string; alt: string; sizes: string; className?: string; style?: React.CSSProperties }
>(function GarmentCrop({ src, alt, sizes, className, style }, ref) {
  return (
    <div
      ref={ref}
      className={cn("relative w-full overflow-hidden", className)}
      style={{ aspectRatio: GARMENT_ASPECT, ...FEATHER, ...style }}
    >
      {/* The whole photograph, scaled and offset so only the crop shows. next/image
          "fill" must stay 100% of its parent, so the offset lives on this wrapper. */}
      <div
        className="absolute"
        style={{
          width: `${100 / CROP.width}%`,
          aspectRatio: "2 / 3",
          left: `${(-CROP.left / CROP.width) * 100}%`,
          // A percentage of the box height: the photo's top band is CROP.top of
          // its height, and the box is CROP.height of it.
          top: `${(-CROP.top / CROP.height) * 100}%`,
        }}
      >
        <SafeImage
          src={src}
          alt={alt}
          fill
          draggable={false}
          sizes={sizes}
          className="pointer-events-none select-none object-cover"
        />
      </div>
    </div>
  );
});

/** A trouser hanger: hook, bar and two clips. Drawn, not photographed. */
export function Hanger({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 100 34" fill="none" aria-hidden className={cn("block w-[72%]", className)}>
      <path
        d="M50 22 V13 C50 9 54 8.5 54 5.5 C54 3 52 1.5 50 1.5 C47.8 1.5 46.3 3 46.3 5"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
      />
      <rect x="6" y="21" width="88" height="3.2" rx="1.6" fill="currentColor" />
      <rect x="14" y="23.5" width="7" height="10" rx="1" fill="currentColor" opacity=".85" />
      <rect x="79" y="23.5" width="7" height="10" rx="1" fill="currentColor" opacity=".85" />
    </svg>
  );
}

/** Feathered full-length photograph, for the runway. */
export const MODEL_FEATHER: React.CSSProperties = {
  maskImage:
    "linear-gradient(to right, transparent 0, #000 22%, #000 78%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 7%, #000 90%, transparent 100%)",
  WebkitMaskImage:
    "linear-gradient(to right, transparent 0, #000 22%, #000 78%, transparent 100%), linear-gradient(to bottom, transparent 0, #000 7%, #000 90%, transparent 100%)",
  maskComposite: "intersect",
  WebkitMaskComposite: "source-in",
};
