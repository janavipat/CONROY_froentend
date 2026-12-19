import { test } from "node:test";
import assert from "node:assert/strict";
import { formatDate, formatDateWithTime, slugify } from "./format.ts";

// These replaced identical per-component copies; the output must not change.
const en = (iso, opts) => new Intl.DateTimeFormat("en-IN", opts).format(new Date(iso));

test("formatDate matches the en-IN day/month/year format the components used", () => {
  const iso = "2026-03-05T10:07:00Z";
  assert.equal(formatDate(iso), en(iso, { day: "numeric", month: "short", year: "numeric" }));
});

test("formatDateWithTime adds hour and minute", () => {
  const iso = "2026-03-05T10:07:00Z";
  assert.equal(
    formatDateWithTime(iso),
    en(iso, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" }),
  );
});

test("unreadable dates give an empty string, never a crash", () => {
  assert.equal(formatDate("not a date"), "");
  assert.equal(formatDateWithTime("not a date"), "");
});

test("slugify", () => {
  assert.equal(slugify("  Men's Tan Linen! "), "men-s-tan-linen");
});
