"use client";

import { useState } from "react";
import {
  adminCancelOrder, adminCreateShipment,
  adminRegenerateLabel,
  adminRequestPickup,
  type AdminOrder,
} from "@/services/admin";
import { formatCurrency } from "@/utils/format";
import { cn } from "@/utils/cn";
import { Card, CardHeader } from "./ui";

function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
  } catch {
    return "—";
  }
}

const PICKUP_LABEL: Record<string, string> = {
  not_requested: "Not requested",
  requested: "Requested",
  failed: "Request failed",
  picked_up: "Picked up",
};

function Field({ label, value, mono }: { label: string; value: React.ReactNode; mono?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2">
      <dt className="min-w-0 text-[0.8125rem] text-[#737373]">{label}</dt>
      <dd className={cn("min-w-0 break-words text-right text-[0.8125rem] text-[#171717]", mono && "font-mono text-[0.75rem]")}>{value ?? "—"}</dd>
    </div>
  );
}

const linkClass =
  "inline-flex items-center justify-center rounded-lg border border-[#E5E5E5] px-3 py-2 text-[0.8125rem] font-medium text-[#171717] transition-colors hover:bg-[#F5F5F4]";
const buttonClass = `${linkClass} disabled:cursor-not-allowed disabled:opacity-50`;

/**
 * The order's courier booking. Shiprocket is the only courier: there is no
 * courier choice here. A shipment booked with Delhivery before the switch is
 * shown read-only, with its public tracking link.
 */
export function ShipmentPanel({ order, onChanged }: { order: AdminOrder; onChanged: () => Promise<void> | void }) {
  const s = order.shipment;
  const [busy, setBusy] = useState<"" | "book" | "label" | "pickup">("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [confirmLegacy, setConfirmLegacy] = useState(false);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const historical = s?.provider === "delhivery";
  const booked = Boolean(s?.awb);
  // The Shiprocket ORDER exists (automatic, at checkout) but no AWB/courier
  // yet — CONROY's normal state: courier, label and pickup are done in the
  // Shiprocket panel. Never offered for booking again (no duplicate order).
  const created = !booked && !historical && s?.stage === "order_created" && Boolean(s?.shiprocketOrderId);
  const cancelled = order.status === "cancelled" || order.fulfillmentStatus === "Cancelled";
  const canBook = !booked && !created && !cancelled && !order.deletedAt;
  const problem = !booked && !created ? s?.lastError || order.shipmentError : null;

  async function run(kind: "book" | "label" | "pickup") {
    if (busy) return;
    setBusy(kind);
    setError("");
    setMessage("");
    try {
      if (kind === "book") {
        const r = await adminCreateShipment(order.id, historical ? { confirmNoDelhiveryBooking: confirmLegacy } : {});
        setMessage(r.message);
      } else if (kind === "label") {
        await adminRegenerateLabel(order.id);
        setMessage("Label generated.");
      } else {
        setMessage(await adminRequestPickup(order.id));
      }
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setBusy("");
    }
  }

  // Same list as the backend (CANCELLABLE_STATUSES): before the courier has the
  // parcel. "Manifested" = ready to ship, not yet picked up — Shiprocket itself
  // still refuses once it's collected. After that it is a return.
  const canCancel =
    !cancelled && !order.deletedAt && ["Pending", "Confirmed", "Processing", "Packed", "Manifested"].includes(order.fulfillmentStatus);

  async function cancelOrderNow() {
    if (cancelling || !cancelReason.trim()) return;
    setCancelling(true);
    setError("");
    setMessage("");
    try {
      setMessage(await adminCancelOrder(order.id, cancelReason.trim()));
      setCancelOpen(false);
      setCancelReason("");
      await onChanged();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't work.");
    } finally {
      setCancelling(false);
    }
  }

  const dims = s?.packageDimensionsCm;
  const kg = (g: number | null | undefined) => (g == null ? null : `${(g / 1000).toFixed(3)} kg`);

  return (
    <Card className="min-w-0">
      <div className="flex items-center justify-between gap-3">
        <CardHeader title="Shipment" />
        <span
          className={cn(
            "rounded-full px-2 py-0.5 text-[0.6875rem] font-medium",
            historical ? "bg-[#F5F5F4] text-[#737373]" : "bg-[#2563EB]/10 text-[#2563EB]",
          )}
        >
          {historical ? "Delhivery · before switch" : "Shiprocket"}
        </span>
      </div>

      {created && (
        <p className="mt-3 rounded-lg border border-[#16803C]/25 bg-[#16803C]/5 px-3 py-2 text-[0.8125rem] text-[#16803C]">
          Created in Shiprocket (status NEW). Assign the courier (AWB), print the label and schedule the pickup in the Shiprocket panel.
        </p>
      )}
      {!booked && !created && (
        <p className="mt-3 text-[0.8125rem] text-[#737373]">
          {cancelled ? "No shipment — the order is cancelled." : problem ? "Not in Shiprocket yet — the last attempt failed." : "Not in Shiprocket yet."}
        </p>
      )}
      {problem && (
        <p className="mt-3 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2 text-[0.8125rem] text-[#DC2626]">{problem}</p>
      )}

      {s && (booked || s.shiprocketOrderId) && (
        <dl className="mt-2 divide-y divide-[#F0F0EE]">
          {!historical && <Field label="Shiprocket order ID" value={s.shiprocketOrderId} mono />}
          {!historical && <Field label="Shipment ID" value={s.shipmentId} mono />}
          <Field label="Courier" value={s.courierName ? `${s.courierName}${s.courierId ? ` (#${s.courierId})` : ""}` : historical ? "Delhivery" : null} />
          <Field label="AWB" value={s.awb} mono />
          <Field label="Package weight" value={kg(s.packageWeightG)} />
          {s.appliedWeightG != null && <Field label="Courier's applied weight" value={kg(s.appliedWeightG)} />}
          <Field
            label="Package dimensions"
            value={dims ? `${dims.length} × ${dims.breadth} × ${dims.height} cm${s.packageBox ? ` · ${s.packageBox}` : ""}` : null}
          />
          {!historical && <Field label="Shipping charge" value={s.shippingCharge != null ? formatCurrency(s.shippingCharge, "INR") : null} />}
          {!historical && (
            <Field
              label="Pickup"
              value={`${PICKUP_LABEL[s.pickupStatus ?? ""] ?? "—"}${s.pickupScheduledAt && s.pickupStatus === "requested" ? ` · ${formatDateTime(s.pickupScheduledAt)}` : ""}`}
            />
          )}
          <Field label="Shipment status" value={s.lastTrackingStatus || s.status} />
          <Field label="Last tracking update" value={formatDateTime(s.lastTrackingAt)} />
        </dl>
      )}

      {booked && (
        <div className="mt-3 flex flex-wrap gap-2">
          {s?.trackingUrl && (
            <a href={s.trackingUrl} target="_blank" rel="noreferrer" className={linkClass}>
              Track shipment
            </a>
          )}
          {s?.labelUrl && (
            <a href={s.labelUrl} target="_blank" rel="noreferrer" className={linkClass}>
              Download label
            </a>
          )}
          {s?.manifestUrl && (
            <a href={s.manifestUrl} target="_blank" rel="noreferrer" className={linkClass}>
              Manifest
            </a>
          )}
          {!historical && !cancelled && (
            <button type="button" onClick={() => void run("label")} disabled={busy !== ""} className={buttonClass}>
              {busy === "label" ? "Generating…" : s?.labelUrl ? "Regenerate label" : "Generate label"}
            </button>
          )}
          {!historical && !cancelled && (s?.pickupStatus === "not_requested" || s?.pickupStatus === "failed" || !s?.pickupStatus) && (
            <button type="button" onClick={() => void run("pickup")} disabled={busy !== ""} className={buttonClass}>
              {busy === "pickup" ? "Requesting…" : "Request pickup"}
            </button>
          )}
        </div>
      )}

      {canBook && (
        <div className="mt-3 space-y-2">
          {historical && (
            <label className="flex items-start gap-2 text-[0.8125rem] text-[#525252]">
              <input type="checkbox" checked={confirmLegacy} onChange={(e) => setConfirmLegacy(e.target.checked)} className="mt-0.5" />
              I checked the Delhivery panel — nothing was booked for this order there.
            </label>
          )}
          <button
            type="button"
            onClick={() => void run("book")}
            disabled={busy !== "" || (historical && !confirmLegacy)}
            className={cn(buttonClass, "w-full")}
          >
            {busy === "book" ? "Sending to Shiprocket…" : problem ? "Retry sending to Shiprocket" : "Send to Shiprocket"}
          </button>
        </div>
      )}

      {canCancel && (
        <div className="mt-4 border-t border-[#F0F0EE] pt-3">
          {!cancelOpen ? (
            <button type="button" onClick={() => setCancelOpen(true)} className={cn(buttonClass, "w-full text-[#DC2626]")}>
              Cancel order
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-[0.8125rem] text-[#525252]">
                Cancels it in Shiprocket first (only if it hasn&apos;t been picked up), then here, and returns the stock.
              </p>
              <input
                type="text"
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Reason (shown in the order history)"
                maxLength={300}
                className="w-full rounded-lg border border-[#E5E5E5] px-3 py-2 text-[0.8125rem]"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void cancelOrderNow()}
                  disabled={cancelling || !cancelReason.trim()}
                  className={cn(buttonClass, "flex-1 border-[#DC2626] text-[#DC2626]")}
                >
                  {cancelling ? "Cancelling…" : "Confirm cancellation"}
                </button>
                <button type="button" onClick={() => setCancelOpen(false)} disabled={cancelling} className={buttonClass}>
                  Keep order
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {message && <p className="mt-3 text-[0.8125rem] text-[#16803C]">{message}</p>}
      {error && <p className="mt-3 text-[0.8125rem] text-[#DC2626]">{error}</p>}

      {order.shipmentEvents && order.shipmentEvents.length > 0 && (
        <div className="mt-4 border-t border-[#F0F0EE] pt-3">
          <p className="text-[0.6875rem] font-medium uppercase tracking-[0.06em] text-[#737373]">Tracking history</p>
          <ol className="mt-2 space-y-2">
            {[...order.shipmentEvents].reverse().map((e, i) => (
              <li key={`${e.occurredAt}-${i}`} className="flex gap-3">
                <span className={cn("mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full", i === 0 ? "bg-[#171717]" : "bg-[#D4D4D4]")} />
                <div className="min-w-0">
                  <p className="text-[0.8125rem] font-medium text-[#171717]">{e.status}</p>
                  <p className="text-[0.75rem] text-[#737373]">
                    {formatDateTime(e.occurredAt)}
                    {e.location ? ` · ${e.location}` : ""}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
    </Card>
  );
}
