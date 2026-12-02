"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  adminAcknowledgeStockAlert,
  adminListStockAlerts,
  adminSetLowStockThreshold,
  type StockAlert,
} from "@/services/admin";
import { cn } from "@/utils/cn";
import { Card, CardHeader } from "./ui";

function when(iso: string): string {
  return new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
}

/**
 * Low-stock alerts on the admin home page. The backend keeps exactly one open
 * alert per product while its stock is below the threshold (default 10),
 * updates it as stock moves, and resolves it on restock — so refreshing this
 * card never duplicates anything. Acknowledging marks an alert as seen; it
 * stays listed until the stock is replenished.
 */
export function StockAlertsCard({ onThreshold }: { onThreshold?: (threshold: number) => void }) {
  const [alerts, setAlerts] = useState<StockAlert[]>([]);
  const [threshold, setThreshold] = useState<number | null>(null);
  const [available, setAvailable] = useState(true);
  const [draft, setDraft] = useState("");
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<string>("");
  const [error, setError] = useState("");

  const apply = useCallback(
    (d: { threshold: number; available: boolean; alerts: StockAlert[] }) => {
      setAlerts(d.alerts);
      setThreshold(d.threshold);
      setAvailable(d.available);
      onThreshold?.(d.threshold);
    },
    [onThreshold],
  );

  useEffect(() => {
    let active = true;
    adminListStockAlerts()
      .then((d) => active && apply(d))
      .catch((err) => active && setError(err instanceof Error ? err.message : "Couldn't load stock alerts."));
    return () => {
      active = false;
    };
  }, [apply]);

  async function acknowledge(id: string) {
    setBusy(id);
    setError("");
    try {
      const updated = await adminAcknowledgeStockAlert(id);
      setAlerts((list) => list.map((a) => (a.id === id ? updated : a)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't acknowledge the alert.");
    } finally {
      setBusy("");
    }
  }

  async function saveThreshold() {
    const n = Number(draft);
    if (!Number.isInteger(n) || n < 0) {
      setError("Enter a whole number of units (0 or more).");
      return;
    }
    setBusy("threshold");
    setError("");
    try {
      apply(await adminSetLowStockThreshold(n));
      setEditing(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save the threshold.");
    } finally {
      setBusy("");
    }
  }

  const unseen = alerts.filter((a) => !a.acknowledged_at).length;

  return (
    <Card className="min-w-0">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardHeader title="Low stock alerts" />
        <div className="flex items-center gap-2 text-[0.75rem] text-[#737373]">
          {unseen > 0 && (
            <span className="rounded-full bg-[#D97706]/10 px-2 py-0.5 font-medium text-[#D97706]">{unseen} new</span>
          )}
          {!editing ? (
            <button
              type="button"
              onClick={() => {
                setDraft(String(threshold ?? 10));
                setEditing(true);
              }}
              className="rounded-md border border-[#E5E5E5] px-2 py-1 hover:bg-[#F5F5F4]"
              title="Alert when a product's stock falls below this many units"
            >
              Threshold: below {threshold ?? "…"} units
            </button>
          ) : (
            <span className="flex items-center gap-1">
              <input
                type="number"
                min={0}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                aria-label="Low-stock threshold (units)"
                className="w-16 rounded-md border border-[#E5E5E5] px-2 py-1 text-[#171717]"
              />
              <button
                type="button"
                onClick={() => void saveThreshold()}
                disabled={busy === "threshold"}
                className="rounded-md border border-[#171717] px-2 py-1 font-medium text-[#171717] disabled:opacity-50"
              >
                {busy === "threshold" ? "Saving…" : "Save"}
              </button>
              <button type="button" onClick={() => setEditing(false)} className="px-1 py-1">
                Cancel
              </button>
            </span>
          )}
        </div>
      </div>

      {!available ? (
        <p className="mt-3 text-[0.8125rem] text-[#737373]">Stock alerts aren&apos;t set up on the database yet (stock-alerts.sql).</p>
      ) : alerts.length === 0 && threshold !== null ? (
        <p className="mt-3 text-[0.8125rem] text-[#737373]">Every product has at least {threshold} units in stock.</p>
      ) : (
        <ul className="mt-3 divide-y divide-[#F0F0EE]">
          {alerts.map((a) => (
            <li key={a.id} className={cn("flex flex-wrap items-center justify-between gap-2 py-2.5", a.acknowledged_at && "opacity-60")}>
              <div className="min-w-0">
                <Link
                  href={`/admin/products/${encodeURIComponent(a.product_handle)}/edit`}
                  className="block truncate text-[0.8125rem] font-medium text-[#171717] hover:underline"
                >
                  {a.product_title || a.product_handle}
                </Link>
                <p className={cn("text-[0.75rem]", a.stock <= 0 ? "text-[#DC2626]" : "text-[#D97706]")}>
                  {a.stock <= 0 ? "Low stock alert – out of stock" : `Low stock alert – Only ${a.stock} unit${a.stock === 1 ? "" : "s"} remaining`}
                </p>
                <p className="text-[0.6875rem] text-[#A3A3A3]">
                  Since {when(a.created_at)}
                  {a.acknowledged_at ? ` · acknowledged ${when(a.acknowledged_at)}` : ""}
                </p>
              </div>
              {!a.acknowledged_at && (
                <button
                  type="button"
                  onClick={() => void acknowledge(a.id)}
                  disabled={busy === a.id}
                  className="shrink-0 rounded-md border border-[#E5E5E5] px-2.5 py-1 text-[0.75rem] font-medium text-[#171717] hover:bg-[#F5F5F4] disabled:opacity-50"
                >
                  {busy === a.id ? "…" : "Acknowledge"}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error && <p className="mt-2 text-[0.75rem] text-[#DC2626]">{error}</p>}
    </Card>
  );
}
