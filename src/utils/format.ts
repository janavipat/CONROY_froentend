/** Formatting helpers. */

const FORMATTERS: Record<string, Intl.NumberFormat> = {};

export function formatCurrency(amount: number, currency = "INR"): string {
  const key = currency;
  if (!FORMATTERS[key]) {
    FORMATTERS[key] = new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: 0,
    });
  }
  // Shopify renders "Rs. 2,000.00"; keep it close and readable.
  return FORMATTERS[key].format(amount);
}

export function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/** "5 Mar 2026" (en-IN); "" when the date can't be read. */
export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric" }).format(new Date(iso));
  } catch {
    return "";
  }
}

/** "5 Mar 2026, 4:07 pm" (en-IN); "" when the date can't be read. */
export function formatDateWithTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-IN", {
      day: "numeric",
      month: "short",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return "";
  }
}
