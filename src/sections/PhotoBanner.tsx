import Link from "next/link";
import { preload } from "react-dom";

/**
 * Widths of the pre-built WebP copies in /brand/campaign/, made from the
 * 2000px originals by scripts/build-campaign-images.mjs. 2000 is the
 * originals' own width — nothing is enlarged.
 */
const CAMPAIGN_WIDTHS = [828, 1080, 1440, 2000];

/** Always drawn at the full viewport width, never wider (see the frame below). */
const SIZES = "100vw";

/**
 * A full-width campaign photograph that links to a collection.
 *
 * The campaign artwork carries its own headline and "check out" line, so
 * nothing is overlaid and there is no darkening veil: the picture is the
 * banner. It is shown whole at every width, in a frame of its own 2000 × 1091
 * proportion, so object-cover has nothing to trim. Phones used to get a
 * taller 3:2 frame, which cut 18% of the width away — the edges of the
 * lettering and, on the Outdoors banner, the man in the chair. These are
 * landscape artworks and no portrait version exists, so on a phone the whole
 * composition is shown, shorter, rather than a crop of it.
 *
 * Served from pre-built static files rather than the Next.js image optimizer.
 * The optimizer is capped at 1080px and quality 75 on this site to stay inside
 * its transformation quota (see next.config.ts), so desktops were enlarging a
 * 1080px, heavily compressed AVIF to 1366–1920px — which is what made the
 * lettering soft. Static copies cost no optimizer quota and can be both wider
 * and higher quality. `src` is the original JPEG, kept as the fallback for
 * browsers without WebP; the copies are named after it.
 */
export function PhotoBanner({
  src,
  alt,
  href,
  label,
  priority = false,
  className,
}: {
  src: string;
  alt: string;
  href: string;
  /** Accessible name for the link — where it goes, not what the photo shows. */
  label: string;
  priority?: boolean;
  className?: string;
}) {
  // "/brand/hero-comfort.jpg" → "/brand/campaign/hero-comfort"
  const base = src.replace(/^\/brand\/(.+)\.jpe?g$/, "/brand/campaign/$1");
  const srcSet = CAMPAIGN_WIDTHS.map((w) => `${base}-${w}.webp ${w}w`).join(", ");

  // The preload next/image's `priority` used to emit, so the hero still starts
  // downloading before the stylesheet and scripts.
  if (priority) {
    preload(`${base}-1440.webp`, {
      as: "image",
      type: "image/webp",
      imageSrcSet: srcSet,
      imageSizes: SIZES,
      fetchPriority: "high",
    });
  }

  return (
    <section className={className}>
      <Link
        href={href}
        aria-label={label}
        className="group relative block aspect-[2000/1091] w-full overflow-hidden bg-mist focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-white"
      >
        <picture>
          <source type="image/webp" srcSet={srcSet} sizes={SIZES} />
          {/* A plain img: next/image would route it back through the capped
              optimizer. Width/height give the browser the proportion. */}
          <img
            src={src}
            alt={alt}
            width={2000}
            height={1091}
            sizes={SIZES}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover transition-transform duration-(--duration-slow) ease-[var(--ease-luxe)] group-hover:scale-[1.015]"
          />
        </picture>
      </Link>
    </section>
  );
}
