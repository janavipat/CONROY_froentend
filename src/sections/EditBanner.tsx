import { SafeImage } from "@/components/ui/SafeImage";
import { cn } from "@/utils/cn";
import { Button } from "@/components/ui/Button";
import { Container } from "@/components/ui/Container";
import { Reveal } from "@/components/motion/Reveal";
import { SectionHeading } from "@/components/ui/SectionHeading";

/**
 * An editorial band that sends shoppers into a category — the Denim Edit and
 * the T-Shirt Edit.
 *
 * Given an `image` it becomes a split editorial: photograph on one side, copy
 * on the other. Without one it collapses to a compact centred band, so a band
 * carrying nothing but a heading and a link never reserves a screen's worth of
 * height.
 *
 * `tone` rather than a className: `cn` is plain clsx, so a caller passing
 * `bg-background` could not reliably beat a hard-coded `bg-paper`.
 */
export function EditBanner({
  eyebrow,
  title,
  description,
  href,
  ctaLabel,
  image,
  imageAlt = "",
  imageSide = "left",
  tone = "paper",
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  href: string;
  ctaLabel: string;
  /** Existing CONROY photography. Omitted, the band renders as text only. */
  image?: string;
  imageAlt?: string;
  imageSide?: "left" | "right";
  tone?: "paper" | "page";
}) {
  // The house button rather than a bare text link: this is the band's only
  // action, and as `nav-label` text it read as a caption beside the copy.
  // Button renders a next/link when given href, so navigation is unchanged.
  const cta = (
    <Button href={href} size="lg">
      {ctaLabel}
    </Button>
  );

  const band = tone === "paper" ? "bg-paper" : "bg-background";

  if (!image) {
    return (
      <section className={cn(band, "py-section-sm")}>
        <Container>
          <SectionHeading eyebrow={eyebrow} title={title} description={description} />
          <div className="mt-block flex justify-center">{cta}</div>
        </Container>
      </section>
    );
  }

  return (
    <section className={cn(band, "py-section-sm")}>
      <Container>
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-20">
          {/* The photograph at its own proportion, never cropped. It is a
              full-length studio shot (2:3), and the fixed 4:5 frame this
              replaced — 3:2 on tablets — cut the head and shoes off with
              object-cover. Capped at 440px so it stays about as tall as the
              old frame and balanced against the copy; width/height only give
              the browser a 2:3 placeholder until the real image arrives. */}
          <Reveal
            className={cn(
              "relative mx-auto w-full max-w-[440px] overflow-hidden bg-mist",
              imageSide === "right" && "lg:order-last",
            )}
          >
            <SafeImage
              src={image}
              alt={imageAlt}
              width={1333}
              height={2000}
              sizes="(max-width: 480px) 100vw, 440px"
              className="block h-auto w-full"
            />
          </Reveal>

          <div>
            <SectionHeading
              align="left"
              eyebrow={eyebrow}
              title={title}
              description={description}
            />
            <Reveal index={1}>
              <div className="mt-10">{cta}</div>
            </Reveal>
          </div>
        </div>
      </Container>
    </section>
  );
}
