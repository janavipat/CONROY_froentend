/** Small display helpers shared by the admin screens. */

/** Payment method as shown in admin lists and order detail. */
export function methodLabel(m: string): string {
  const k = (m || "").toLowerCase();
  if (k.includes("cod") || k.includes("cash")) return "Cash on Delivery";
  if (k.includes("razor")) return "Razorpay";
  if (!m) return "—";
  return m.charAt(0).toUpperCase() + m.slice(1);
}

/** "5 Mar" for a YYYY-MM-DD analytics day. */
export function labelDay(day: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(
      new Date(`${day}T00:00:00`),
    );
  } catch {
    return day;
  }
}

/**
 * Number inputs: drop focus on mouse wheel so scrolling the page doesn't
 * change a price or quantity by accident.
 */
export function blurOnWheel(e: React.WheelEvent<HTMLInputElement>) {
  e.currentTarget.blur();
}
