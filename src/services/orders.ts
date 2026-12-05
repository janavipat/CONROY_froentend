import { api } from "./api";
import type { CartItem } from "@/types";

export type PaymentMethod = "online" | "cod";

export interface CreateOrderResult {
  ok: boolean;
  message: string;
  orderId?: string;
  /** What the server actually charged: its own prices, less its own discount. */
  total?: number;
}

export interface OrderItem {
  product_handle: string;
  title: string;
  size: string;
  fit: string;
  price: number;
  quantity: number;
}

/** Delivery lifecycle. Separate from `status`, which holds the payment state. */
export type FulfillmentStatus =
  | "Pending"
  | "Confirmed"
  | "Processing"
  | "Packed"
  // From here on, driven by courier events rather than set directly.
  | "Manifested"
  | "Shipped"
  | "Out For Delivery"
  | "Delivered"
  | "Attempt Failed"
  | "Returning"
  | "Returned"
  | "Cancelled";

export type RefundStatus = "None" | "Initiated" | "Processing" | "Completed" | "Failed";

export interface Order {
  id: string;
  email: string;
  phone: string | null;
  full_name?: string | null;
  shipping_address?: string | null;
  subtotal: number;
  discount?: number;
  currency: string;
  /** Payment state: "paid" | "cod_pending" | "cancelled". */
  status: string;
  /** Delivery lifecycle; older rows predate the column, so default to Pending. */
  fulfillment_status?: FulfillmentStatus | null;
  cancel_reason?: string | null;
  cancelled_at?: string | null;
  refund_status?: RefundStatus | null;
  created_at: string;
  items: OrderItem[];
  /**
   * The parcel once it has an AWB (null before that): courier, AWB, public
   * tracking link and latest status. Older servers don't send it.
   */
  shipment?: CustomerShipment | null;
}

export interface CustomerShipment {
  courier: string | null;
  awb: string;
  trackingUrl: string | null;
  status: string | null;
  updatedAt: string | null;
  /** Order detail only: dated tracking events, oldest first. */
  events?: { status: string; location: string | null; at: string }[];
}

/** Only these early states may still be cancelled by the customer. */
/**
 * Must mirror CANCELLABLE_STATUSES on the server.
 *
 * "Manifested" is included because checkout ships immediately — an order is
 * manifested within seconds of being placed, so without it the Cancel button
 * disappeared before anyone could reach it and the few requests that did get
 * through were answered 409. A waybill existing is not the same as the parcel
 * having been collected; from "Shipped" onward it genuinely cannot be stopped.
 */
const CANCELLABLE = new Set<FulfillmentStatus>([
  "Pending",
  "Confirmed",
  "Processing",
  // Earlier in the lifecycle than Manifested, so it would be incoherent to
  // allow one and refuse the other.
  "Packed",
  "Manifested",
]);

/** Lifecycle state of an order, tolerating rows written before the column existed. */
export function fulfillmentOf(order: Order): FulfillmentStatus {
  if (order.fulfillment_status) return order.fulfillment_status;
  return order.status === "cancelled" ? "Cancelled" : "Pending";
}

/** True when the customer may still cancel this order. */
export function canCancel(order: Order): boolean {
  return CANCELLABLE.has(fulfillmentOf(order));
}

/**
 * Customer-facing label + pill classes for a delivery status. Soft tints keep
 * the badge scannable without shouting — a coloured dot on white read as flat.
 */
export function fulfillmentBadge(status: FulfillmentStatus): { text: string; cls: string } {
  switch (status) {
    case "Pending":
      return { text: "Pending", cls: "bg-[#FFF8E8] text-[#C97A00]" };
    case "Confirmed":
      return { text: "Confirmed", cls: "bg-[#EFF6FF] text-[#2563EB]" };
    case "Processing":
      return { text: "Processing", cls: "bg-[#EEF2FF] text-[#4F46E5]" };
    case "Packed":
      return { text: "Packed", cls: "bg-[#F3F4F6] text-[#4B5563]" };
    case "Manifested":
      return { text: "Ready to ship", cls: "bg-[#EEF2FF] text-[#4F46E5]" };
    case "Attempt Failed":
      return { text: "Delivery attempt failed", cls: "bg-[#FFF7ED] text-[#C2410C]" };
    case "Returning":
      return { text: "Returning", cls: "bg-[#FFF7ED] text-[#C2410C]" };
    case "Returned":
      return { text: "Returned", cls: "bg-[#F3F4F6] text-[#4B5563]" };
    case "Shipped":
      return { text: "Shipped", cls: "bg-[#F3F4F6] text-[#4B5563]" };
    case "Out For Delivery":
      return { text: "Out for delivery", cls: "bg-[#FFF7ED] text-[#C2410C]" };
    case "Delivered":
      return { text: "Delivered", cls: "bg-[#ECFDF5] text-[#15803D]" };
    case "Cancelled":
      return { text: "Cancelled", cls: "bg-[#FEF2F2] text-[#DC2626]" };
    default:
      return { text: status, cls: "bg-[#F3F4F6] text-[#4B5563]" };
  }
}

/**
 * Structured delivery address — what the courier (Delhivery or Shiprocket) actually needs.
 * `shippingAddress` stays the human-readable display string; this is sent
 * alongside it, not derived from it.
 */
export interface ShipAddress {
  name: string;
  phone: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pincode: string;
  country?: string;
}

export interface OrderInput {
  /** This checkout attempt's key: a repeated submit returns the same order. */
  idempotencyKey?: string | null;
  email: string;
  items: CartItem[];
  paymentMethod?: PaymentMethod;
  phone?: string | null;
  fullName?: string;
  shippingAddress?: string;
  shipAddress?: ShipAddress;
  code?: string;
}

/**
 * Places an order via the backend API. The server resolves authoritative prices
 * from Supabase, so we only send handle/size/quantity plus the delivery details.
 */
export async function createOrder(input: OrderInput): Promise<CreateOrderResult> {
  const payload = {
    email: input.email,
    paymentMethod: input.paymentMethod ?? "online",
    phone: input.phone ?? undefined,
    fullName: input.fullName?.trim() || undefined,
    shippingAddress: input.shippingAddress?.trim() || undefined,
    shipAddress: input.shipAddress,
    code: input.code?.trim() || undefined,
    items: input.items.map((i) => ({
      productHandle: i.productHandle,
      size: i.size,
      quantity: i.quantity,
    })),
  };

  try {
    const { data } = await api.post<{ ok: boolean; message: string; data?: { id: string; subtotal?: number; discount?: number } }>(
      "/orders",
      payload,
      input.idempotencyKey ? { headers: { "Idempotency-Key": input.idempotencyKey } } : undefined,
    );
    const placed = data.data;
    const total =
      typeof placed?.subtotal === "number" ? Math.max(0, placed.subtotal - (Number(placed.discount) || 0)) : undefined;
    return { ok: data.ok, message: data.message, orderId: placed?.id, total };
  } catch (err) {
    // Never report success for an order the server did not confirm. This used
    // to answer { ok: true } for ANY failure (a refused session, a validation
    // error, a server error, a timeout), so customers were shown "Order
    // confirmed" for orders that were never saved.
    return { ok: false, message: orderErrorMessage(err) };
  }
}

/**
 * What to tell the customer when placing the order failed. A reply from the
 * server carries its own reason. No reply at all (timeout, dropped
 * connection) is different: the order may still have been saved, so the
 * customer is asked to check before trying again rather than to retry blindly.
 */
export function orderErrorMessage(err: unknown): string {
  const response = (err as { response?: { status?: number; data?: unknown } } | null)?.response;
  if (!response) {
    return "We couldn't confirm your order — the connection dropped before the store replied. Please check My orders before trying again, so you aren't charged or sent the same order twice.";
  }
  return apiErrorText(response.data) ?? "We couldn't place your order. Please try again.";
}

/** The server's own reason from an error reply ({ error } / { message }, plus validation details), if any. */
export function apiErrorText(data: unknown): string | null {
  const body = data as { error?: unknown; message?: unknown; details?: { path?: string; message?: string }[] } | null;
  const reason = typeof body?.error === "string" ? body.error : typeof body?.message === "string" ? body.message : "";
  if (!reason) return null;
  const details = Array.isArray(body?.details)
    ? body.details
        .map((d) => [d?.path, d?.message].filter(Boolean).join(": "))
        .filter(Boolean)
        .join("; ")
    : "";
  return details ? `${reason} (${details})` : reason;
}

export interface CancelOrderInput {
  orderId: string;
  reason: string;
  customReason?: string;
  /** Identifies the requester — the same model the history endpoint uses. */
  phone: string;
}

export interface CancelOrderResult {
  ok: boolean;
  message: string;
  order?: Order;
}

/** Cancels an eligible order. Surfaces the server's reason when it refuses. */
export async function cancelOrder(input: CancelOrderInput): Promise<CancelOrderResult> {
  try {
    const { data } = await api.patch<{ success: boolean; message: string; order: Order }>(
      `/orders/${input.orderId}/cancel`,
      {
        reason: input.reason,
        customReason: input.customReason?.trim() || "",
        phone: input.phone,
      },
    );
    return { ok: data.success, message: data.message, order: data.order };
  } catch (err) {
    const message =
      (err as { response?: { data?: { error?: string } } })?.response?.data?.error ??
      "Unable to cancel your order. Please try again.";
    return { ok: false, message };
  }
}

/**
 * A signed-in customer's order history.
 *
 * Throws when the request fails. It used to answer an empty array, which the
 * account page could only render as "you haven't placed any orders yet" — so a
 * dropped connection told customers their orders did not exist. An empty list
 * now means exactly that, and nothing else.
 */
export async function fetchMyOrders(phone: string): Promise<Order[]> {
  const { data } = await api.get<{ ok: boolean; data: Order[] }>("/orders", {
    params: { phone },
  });
  return data.data ?? [];
}
