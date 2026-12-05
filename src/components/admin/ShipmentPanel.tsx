"use client";

import { useState } from "react";
import {
  adminAssignAwb,
  adminCancelOrder, adminCreateShipment, adminRecoverShipmentToDelhivery, RECOVERY_REASON_MAX,
  adminGenerateManifest,
  adminListCouriers,
  adminRegenerateLabel,
  adminRequestPickup,
  orderCourier,
  type AdminOrder,
  type CourierQuotes,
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
 * The order's courier booking, for whichever courier handles it: the one on
 * its shipment record, or (before any booking) the server's default for new
 * shipments. Delhivery and Shiprocket shipments are both live, first-class
 * bookings. Fields and actions that only exist at Shiprocket (its order and
 * shipment ids, charge, courier choice + AWB, label regeneration, pickup,
 * manifest) are shown only for Shiprocket shipments; a Delhivery shipment
 * keeps Delhivery's own actions (send/retry, tracking, cancel).
 */
export function ShipmentPanel({ order, onChanged }: { order: AdminOrder; onChanged: () => Promise<void> | void }) {
  const s = order.shipment;
  const [busy, setBusy] = useState<"" | "book" | "label" | "pickup" | "recover" | "quotes" | "awb" | "manifest">("");
  const [quotes, setQuotes] = useState<CourierQuotes | null>(null);
  const [courierId, setCourierId] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState("");
  const [cancelling, setCancelling] = useState(false);

  const courier = orderCourier(order);
  const isShiprocket = courier.provider === "shiprocket";
  const booked = Boolean(s?.awb);
  // The Shiprocket ORDER exists (automatic, at checkout) but no AWB/courier
  // yet: the admin chooses the courier and generates the AWB below, on the
  // same Shiprocket order. Never offered for booking again (no duplicate order).
  const created = !booked && isShiprocket && s?.stage === "order_created" && Boolean(s?.shiprocketOrderId);
  const cancelled = order.status === "cancelled" || order.fulfillmentStatus === "Cancelled";
  // A Shiprocket shipment while Delhivery is the default (e.g. the default was
  // switched by mistake and back): never offered for automatic re-sending —
  // only the explicit "Move to Delhivery" below, when eligible.
  const recovery = s?.recovery ?? null;
  const canBook = !booked && !created && !cancelled && !order.deletedAt && !recovery;
  // A row just moved from another courier has no failed attempt with this one
  // yet (the retired job's note isn't a failure); only its own error counts.
  const problem = !booked && !created && !recovery ? (s?.recoveredFrom ? s.lastError : s?.lastError || order.shipmentError) : null;
  // Cancelled while the courier was booking it, and an AWB was issued anyway.
  const manualCancel = Boolean(s?.manualCancelRequired);
  const [confirmMove, setConfirmMove] = useState(false);
  const [moveReason, setMoveReason] = useState("");
  const moveReasonOk = moveReason.trim().length > 0 && moveReason.trim().length <= RECOVERY_REASON_MAX;

  async function run(kind: "book" | "label" | "pickup" | "recover" | "quotes" | "awb" | "manifest") {
    if (busy) return;
    setBusy(kind);
    setError("");
    setMessage("");
    try {
      if (kind === "recover") {
        if (!moveReasonOk) throw new Error("Enter a reason for moving this shipment to Delhivery.");
        setMessage(await adminRecoverShipmentToDelhivery(order.id, moveReason.trim()));
        setConfirmMove(false);
        setMoveReason("");
      } else if (kind === "book") {
        const r = await adminCreateShipment(order.id);
        setMessage(r.message);
      } else if (kind === "quotes") {
        const q = await adminListCouriers(order.id);
        setQuotes(q);
        setCourierId(
          q.recommendedCourierId && q.couriers.some((c) => c.courierId === q.recommendedCourierId)
            ? q.recommendedCourierId
            : (q.couriers[0]?.courierId ?? ""),
        );
        if (!q.couriers.length) throw new Error("Shiprocket has no courier for this parcel and PIN code.");
        return; // read-only: nothing changed
      } else if (kind === "awb") {
        if (!courierId) throw new Error("Choose a courier.");
        setMessage((await adminAssignAwb(order.id, courierId)).message);
        setQuotes(null);
      } else if (kind === "label") {
        await adminRegenerateLabel(order.id);
        setMessage("Label generated.");
      } else if (kind === "manifest") {
        await adminGenerateManifest(order.id);
        setMessage("Manifest generated.");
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
  // parcel. "Manifested" = ready to ship, not yet picked up — the courier itself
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
            "bg-[#2563EB]/10 text-[#2563EB]",
          )}
        >
          {courier.label}
        </span>
      </div>

      {manualCancel && (
        <div role="alert" className="mt-3 rounded-lg border border-[#DC2626]/40 bg-[#DC2626]/5 px-3 py-2 text-[0.8125rem] text-[#DC2626]">
          <p className="font-semibold">Manual cancellation required</p>
          <p className="mt-1">
            This order was cancelled while {courier.label} was booking it, and {courier.label} issued AWB{" "}
            <span className="font-mono">{s?.awb}</span>. The order stays cancelled here, but the AWB is still live —
            cancel it in the {courier.label} panel. Nothing was cancelled automatically.
          </p>
        </div>
      )}
      {recovery && (
        <div className="mt-3 rounded-lg border border-[#B45309]/30 bg-[#B45309]/5 px-3 py-2 text-[0.8125rem] text-[#92400E]">
          <p className="font-semibold">Assigned to Shiprocket — Delhivery is the default now</p>
          <p className="mt-1">{recovery.reason}</p>
          {recovery.eligible && !confirmMove && (
            <button type="button" onClick={() => setConfirmMove(true)} disabled={busy !== ""} className={cn(buttonClass, "mt-2 w-full")}>
              Move to Delhivery (books nothing)
            </button>
          )}
          {recovery.eligible && confirmMove && (
            <div className="mt-2 space-y-2">
              <p>
                This only changes the order&apos;s courier to Delhivery. Nothing is booked and no courier is contacted. Ship it
                afterwards with “Send to Delhivery”.
              </p>
              <label className="block">
                <span className="text-[0.75rem] font-medium">Reason (required, saved with the order)</span>
                <textarea
                  value={moveReason}
                  onChange={(e) => setMoveReason(e.target.value)}
                  required
                  aria-required="true"
                  maxLength={RECOVERY_REASON_MAX}
                  rows={2}
                  placeholder="e.g. Default courier was switched to Shiprocket by mistake"
                  className="mt-1 w-full rounded-lg border border-[#E5E5E5] bg-white px-3 py-2 text-[0.8125rem] text-[#171717]"
                />
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => void run("recover")}
                  disabled={busy !== "" || !moveReasonOk}
                  className={cn(buttonClass, "flex-1")}
                >
                  {busy === "recover" ? "Moving…" : "Confirm move to Delhivery"}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setConfirmMove(false);
                    setMoveReason("");
                  }}
                  disabled={busy !== ""}
                  className={buttonClass}
                >
                  Keep as is
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {s?.recoveredFrom && (
        <div className="mt-3 text-[0.75rem] text-[#737373]">
          <p>
            Moved from {s.recoveredFrom === "shiprocket" ? "Shiprocket" : s.recoveredFrom} by {s.recoveredBy || "an admin"}
            {s.recoveredAt ? ` on ${formatDateTime(s.recoveredAt)}` : ""}.
            {!booked && ` It is only booked when you press “Send to ${courier.label}”.`}
          </p>
          {s.recoveredReason && <p className="mt-1 break-words">Reason: {s.recoveredReason}</p>}
        </div>
      )}

      {created && (
        <p className="mt-3 rounded-lg border border-[#16803C]/25 bg-[#16803C]/5 px-3 py-2 text-[0.8125rem] text-[#16803C]">
          Created in Shiprocket. Next: choose a courier and generate the AWB.
        </p>
      )}
      {!booked && !created && !recovery && (
        <p className="mt-3 text-[0.8125rem] text-[#737373]">
          {cancelled ? "No shipment — the order is cancelled." : problem ? `Not with ${courier.label} yet — the last attempt failed.` : `Not with ${courier.label} yet.`}
        </p>
      )}
      {problem && (
        <p className="mt-3 rounded-lg border border-[#DC2626]/25 bg-[#DC2626]/5 px-3 py-2 text-[0.8125rem] text-[#DC2626]">{problem}</p>
      )}

      {s && (booked || s.shiprocketOrderId) && (
        <dl className="mt-2 divide-y divide-[#F0F0EE]">
          {isShiprocket && <Field label="Shiprocket order ID" value={s.shiprocketOrderId} mono />}
          {isShiprocket && <Field label="Shipment ID" value={s.shipmentId} mono />}
          <Field label="Courier" value={s.courierName ? `${s.courierName}${s.courierId ? ` (#${s.courierId})` : ""}` : courier.label} />
          <Field label="AWB" value={s.awb} mono />
          <Field label="Package weight" value={kg(s.packageWeightG)} />
          {s.appliedWeightG != null && <Field label="Courier's applied weight" value={kg(s.appliedWeightG)} />}
          <Field
            label="Package dimensions"
            value={dims ? `${dims.length} × ${dims.breadth} × ${dims.height} cm${s.packageBox ? ` · ${s.packageBox}` : ""}` : null}
          />
          {isShiprocket && <Field label="Shipping charge" value={s.shippingCharge != null ? formatCurrency(s.shippingCharge, "INR") : null} />}
          {isShiprocket && (
            <Field
              label="Pickup"
              value={`${PICKUP_LABEL[s.pickupStatus ?? ""] ?? "—"}${s.pickupScheduledAt && s.pickupStatus === "requested" ? ` · ${formatDateTime(s.pickupScheduledAt)}` : ""}`}
            />
          )}
          <Field label="Shipment status" value={s.lastTrackingStatus || s.status} />
          <Field label="Last tracking update" value={formatDateTime(s.lastTrackingAt)} />
        </dl>
      )}

      {/* Shiprocket: courier choice + AWB, on the existing Shiprocket order */}
      {created && !cancelled && !order.deletedAt && (
        <div className="mt-3 space-y-2">
          {!quotes ? (
            <button type="button" onClick={() => void run("quotes")} disabled={busy !== ""} className={cn(buttonClass, "w-full")}>
              {busy === "quotes" ? "Loading couriers…" : "Choose courier"}
            </button>
          ) : (
            <div className="space-y-2">
              <p className="text-[0.75rem] text-[#737373]">
                {(quotes.weightG / 1000).toFixed(3)} kg · {quotes.dimensionsCm.length} × {quotes.dimensionsCm.breadth} ×{" "}
                {quotes.dimensionsCm.height} cm · {quotes.cod ? "COD" : "Prepaid"} · PIN {quotes.pincode ?? "—"}
              </p>
              <fieldset className="space-y-1" aria-label="Courier">
                {quotes.couriers.map((c) => (
                  <label
                    key={c.courierId}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 rounded-lg border px-3 py-2 text-[0.8125rem]",
                      courierId === c.courierId ? "border-[#171717]" : "border-[#E5E5E5]",
                    )}
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <input
                        type="radio"
                        name={`courier-${order.id}`}
                        value={c.courierId}
                        checked={courierId === c.courierId}
                        onChange={() => setCourierId(c.courierId)}
                      />
                      <span className="min-w-0 truncate">
                        {c.courierName}
                        {c.courierId === quotes.recommendedCourierId && (
                          <span className="ml-1 rounded-full bg-[#16803C]/10 px-1.5 py-0.5 text-[0.6875rem] text-[#16803C]">Recommended</span>
                        )}
                      </span>
                    </span>
                    <span className="shrink-0 text-right text-[#525252]">
                      {c.rate != null ? formatCurrency(c.rate, "INR") : "—"}
                      {c.estimatedDays != null ? ` · ${c.estimatedDays} d` : ""}
                    </span>
                  </label>
                ))}
              </fieldset>
              <div className="flex gap-2">
                <button type="button" onClick={() => void run("awb")} disabled={busy !== "" || !courierId} className={cn(buttonClass, "flex-1")}>
                  {busy === "awb" ? "Generating AWB…" : "Assign courier & generate AWB"}
                </button>
                <button type="button" onClick={() => setQuotes(null)} disabled={busy !== ""} className={buttonClass}>
                  Close
                </button>
              </div>
            </div>
          )}
        </div>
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
          {isShiprocket && !cancelled && (
            <button type="button" onClick={() => void run("label")} disabled={busy !== ""} className={buttonClass}>
              {busy === "label" ? "Generating…" : s?.labelUrl ? "Regenerate label" : "Generate label"}
            </button>
          )}
          {isShiprocket && !cancelled && (s?.pickupStatus === "not_requested" || s?.pickupStatus === "failed" || !s?.pickupStatus) && (
            <button type="button" onClick={() => void run("pickup")} disabled={busy !== ""} className={buttonClass}>
              {busy === "pickup" ? "Requesting…" : "Request pickup"}
            </button>
          )}
          {isShiprocket && !cancelled && s?.pickupStatus === "requested" && !s?.manifestUrl && (
            <button type="button" onClick={() => void run("manifest")} disabled={busy !== ""} className={buttonClass}>
              {busy === "manifest" ? "Generating…" : "Generate manifest"}
            </button>
          )}
        </div>
      )}

      {canBook && (
        <div className="mt-3 space-y-2">
          <button
            type="button"
            onClick={() => void run("book")}
            disabled={busy !== ""}
            className={cn(buttonClass, "w-full")}
          >
            {busy === "book" ? `Sending to ${courier.label}…` : problem ? `Retry sending to ${courier.label}` : `Send to ${courier.label}`}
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
                Cancels it with {courier.label} first (only if it hasn&apos;t been picked up), then here.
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
