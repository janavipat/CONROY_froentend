import { api } from "./api";
import type { Product } from "@/types";

export interface ProductImageInput {
  src: string;
  alt?: string;
}

export interface AdminProductPayload {
  title: string;
  handle?: string;
  tagline: string;
  description: string;
  color: string;
  fit: string;
  productType: string;
  category: string;
  standardColor?: string | null;
  isNewIn: boolean;
  newInOrder?: number | null;
  isBestSeller: boolean;
  bestSellerOrder?: number | null;
  price: number;
  /**
   * The struck-through "was" price (MRP). Null clears it. Always send it —
   * the backend writes `compare_at_price: compareAtPrice ?? null`, so omitting
   * the field wipes the original price off the product.
   */
  compareAtPrice?: number | null;
  currency: string;
  stock: number;
  sku: string;
  status: "active" | "draft" | "archived";
  sizes: string[];
  /**
   * Collection handles this product belongs to. Omit to leave membership
   * untouched; an empty array clears it. Never derived — the admin ticks the
   * boxes on the product form.
   */
  collections?: string[];
  details: string[];
  badge?: string | null;
  images: ProductImageInput[];
  // Shipping — used to compute courier charges (actual vs. volumetric weight)
  // and to exclude non-physical products from shipment creation.
  weightG?: number | null;
  lengthCm?: number | null;
  widthCm?: number | null;
  heightCm?: number | null;
  isShippable?: boolean;
}

interface ApiList<T> {
  ok: boolean;
  data: T;
}

/** Lists all products (admin view). */
export async function adminListProducts(): Promise<Product[]> {
  const { data } = await api.get<ApiList<Product[]>>("/products");
  return data.data ?? [];
}

/** Fetches a single product for editing. */
export async function adminGetProduct(handle: string): Promise<Product> {
  const { data } = await api.get<ApiList<Product>>(`/products/${handle}`);
  return data.data;
}

export async function adminCreateProduct(payload: AdminProductPayload) {
  const { data } = await api.post("/admin/products", payload);
  return data as { ok: boolean; message: string; data: { handle: string } };
}

export async function adminUpdateProduct(handle: string, payload: AdminProductPayload) {
  const { data } = await api.put(`/admin/products/${handle}`, payload);
  return data as { ok: boolean; message: string };
}

export async function adminDeleteProduct(handle: string) {
  const { data } = await api.delete(`/admin/products/${handle}`);
  return data as { ok: boolean; message: string };
}

export interface AdminOrderItem {
  product_handle: string;
  title: string;
  size: string;
  fit: string;
  price: number;
  quantity: number;
}

/**
 * One order's courier booking. Each shipment is handled by the courier on its
 * own record ("delhivery" or "shiprocket"), whichever courier is currently the
 * default for new orders.
 */
export interface AdminShipment {
  provider: "shiprocket" | "delhivery" | string;
  providerLabel: string;
  shiprocketOrderId: string | null;
  shipmentId: string | null;
  courierName: string | null;
  courierId: string | null;
  awb: string | null;
  trackingUrl: string | null;
  labelUrl: string | null;
  manifestUrl: string | null;
  /** Packed parcel, grams (product weights + box). */
  packageWeightG: number | null;
  /** Weight the courier will bill on, grams. */
  appliedWeightG: number | null;
  packageDimensionsCm: { length: number | null; breadth: number | null; height: number | null } | null;
  packageBox: string | null;
  /** Freight Shiprocket quoted for the chosen courier, rupees. */
  shippingCharge: number | null;
  /** not_requested | requested | failed | picked_up */
  pickupStatus: string | null;
  pickupScheduledAt: string | null;
  status: string | null;
  stage: string | null;
  lastTrackingAt: string | null;
  lastTrackingStatus: string | null;
  lastError: string | null;
  createdAt: string | null;
  /**
   * The order was cancelled while the courier was booking it and the courier
   * issued an AWB anyway: cancel it by hand in the courier's panel. (Older
   * servers don't send it.)
   */
  manualCancelRequired?: boolean;
  /**
   * Set only for a Shiprocket shipment while Delhivery is the default (e.g.
   * the default was switched to Shiprocket by mistake and back). eligible:
   * an admin may move it to Delhivery — nothing is booked by the move.
   */
  recovery?: { eligible: boolean; reason: string } | null;
  /** The courier this shipment was moved from by an admin, e.g. "shiprocket". */
  recoveredFrom?: string | null;
  recoveredAt?: string | null;
  recoveredBy?: string | null;
  /** The admin's reason, typed when moving it (required by the server). */
  recoveredReason?: string | null;
  /** The eligibility check's explanation at the moment of the move. */
  recoveredEligibilityReason?: string | null;
}

/** Same limit as the server (RECOVERY_REASON_MAX). */
export const RECOVERY_REASON_MAX = 500;

/** One courier Shiprocket offers for an order's parcel. */
export interface CourierQuote {
  courierId: string;
  courierName: string;
  /** Total rate in rupees (incl. COD charges where applicable). */
  rate?: number;
  estimatedDays?: number;
  etd?: string;
  codAvailable: boolean;
}

/** Shiprocket couriers for an order's real parcel (read-only quote). */
export interface CourierQuotes {
  pincode: string | null;
  cod: boolean;
  weightG: number;
  dimensionsCm: { length: number; breadth: number; height: number };
  bags: number;
  recommendedCourierId: string | null;
  couriers: CourierQuote[];
}

export interface AdminShipmentEvent {
  status: string;
  statusCode: string | null;
  location: string | null;
  remark: string | null;
  occurredAt: string;
}

export interface AdminOrder {
  id: string;
  customerName: string | null;
  email: string;
  phone: string | null;
  shippingAddress: string | null;
  subtotal: number;
  discount: number;
  total: number;
  offerCode: string | null;
  currency: string;
  /** Payment state: pending | paid | cod_pending | cancelled. */
  status: string;
  paymentMethod: string;
  /**
   * Delivery state, tracked separately from payment. An order can be paid and
   * Delivered, or cancelled with nothing ever collected — one field cannot say
   * both.
   */
  fulfillmentStatus: string;
  /** None | Initiated | Processing | Completed | Failed. "None" for COD. */
  refundStatus: string;
  /**
   * Courier sync state. `shipmentSynced` is false when the order exists here
   * but never reached the courier — the case this panel has to make obvious.
   */
  waybill: string | null;
  shipmentStatus: string | null;
  shipmentJobState: string | null;
  shipmentJobAttempts: number;
  shipmentError: string | null;
  shipmentSynced: boolean;
  /** The full shipment record, or null before any booking attempt. */
  shipment: AdminShipment | null;
  /** Courier new shipments are booked with (server setting), for orders with no shipment yet. */
  defaultProvider?: "delhivery" | "shiprocket" | null;
  defaultProviderLabel?: string | null;
  /** Tracking history, oldest first (order detail only). */
  shipmentEvents?: AdminShipmentEvent[];
  /** Set while the order sits in Deleted Orders; null once restored. */
  deletedAt: string | null;
  deletedBy: string | null;
  cancelReason: string | null;
  cancelledAt: string | null;
  /** "customer" when the shopper cancelled it themselves. */
  cancelledBy: string | null;
  createdAt: string;
  items: AdminOrderItem[];
}

export interface AdminCustomer {
  phone: string;
  /**
   * The account name, or failing that the name on their latest order. Null
   * when the customer has never given one.
   */
  name: string | null;
  email: string | null;
  joinedAt: string;
  orderCount: number;
  totalSpent: number;
}

/** Validates an admin key against the backend. */
export async function adminVerifyKey(key: string): Promise<boolean> {
  try {
    await api.get("/admin/verify", { headers: { "x-admin-key": key } });
    return true;
  } catch {
    return false;
  }
}

export interface AdminStats {
  revenue: number;
  orderCount: number;
  paidCount: number;
  codCount: number;
  productCount: number;
  customerCount: number;
  returnCount: number;
  pendingReturns: number;
  activeOffer: string | null;
  recentOrders: {
    id: string;
    customerName: string | null;
    email: string;
    total: number;
    status: string;
    createdAt: string;
  }[];
}

export async function adminGetStats(): Promise<AdminStats> {
  const { data } = await api.get<ApiList<AdminStats>>("/admin/stats");
  return data.data;
}

/* ---- Live visitors ------------------------------------------------------ */

export interface LiveVisitorRow {
  id: string;
  /** Customer name when signed in, otherwise a stable short Visitor ID. */
  label: string;
  loggedIn: boolean;
  country: string;
  countryCode: string | null;
  flag: string;
  region: string | null;
  city: string | null;
  district: string | null;
  /** true = browser GPS. false = approximate, from the request IP. */
  precise: boolean;
  latitude: number | null;
  longitude: number | null;
  since: string;
  lastSeen: string;
}

export interface LiveLocation {
  countryCode: string;
  country: string;
  flag: string;
  count: number;
  cities: string[];
}

export interface LiveData {
  live: number;
  loggedIn: number;
  guests: number;
  visitors: LiveVisitorRow[];
  locations: LiveLocation[];
  /** False when supabase/live-visitors.sql hasn't been applied yet. */
  tableReady: boolean;
}

export async function adminGetLive(): Promise<LiveData> {
  const { data } = await api.get<ApiList<LiveData>>("/admin/live");
  return data.data;
}

/* ---- Analytics ---------------------------------------------------------- */

export interface AnalyticsPage {
  path: string;
  views: number;
  uniqueVisitors: number;
  avgSeconds: number;
}
export interface AnalyticsAbandoned {
  handle: string;
  title: string;
  added: number;
  purchased: number;
  notBought: number;
}
export interface AnalyticsLiked {
  handle: string;
  title: string;
  likes: number;
}
export interface AnalyticsSummary {
  totalCustomers: number;
  totalOrders: number;
  totalRevenue: number;
  totalReturned: number;
  netRevenue: number;
  avgOrderValue: number;
  totalVisitors: number;
  totalPageViews: number;
  totalTimeSec: number;
  avgSessionSec: number;
  bounceRate: number;
}

export interface RevenuePoint {
  date: string;
  value: number;
}
export interface OrdersPoint {
  date: string;
  count: number;
}
export interface StatusSlice {
  status: string;
  count: number;
}
export interface PageActivityRow {
  path: string;
  visits: number;
  uniqueVisitors: number;
  totalSec: number;
  lastVisit: string;
}

export interface CustomerOrder {
  id: string;
  date: string;
  products: { title: string; quantity: number }[];
  quantity: number;
  amount: number;
  paymentStatus: string;
  deliveryStatus: string;
}
export interface CustomerReturn {
  id: string;
  orderId: string;
  date: string;
  products: { title: string; quantity: number }[];
  reason: string;
  refundAmount: number;
  refundStatus: string;
}
export interface AnalyticsCustomer {
  key: string;
  name: string;
  email: string;
  phone: string | null;
  orders: number;
  items: number;
  grossValue: number;
  returnedAmount: number;
  netPurchase: number;
  avgOrder: number;
  lastOrder: string;
  orderList: CustomerOrder[];
  returnList: CustomerReturn[];
}

export interface AdminAnalytics {
  summary: AnalyticsSummary;
  revenueByDay: RevenuePoint[];
  ordersByDay: OrdersPoint[];
  statusBreakdown: StatusSlice[];
  pageActivity: PageActivityRow[];
  customers: AnalyticsCustomer[];
  topPages: AnalyticsPage[];
  abandoned: AnalyticsAbandoned[];
  mostLiked: AnalyticsLiked[];
}

export async function adminGetAnalytics(): Promise<AdminAnalytics> {
  const { data } = await api.get<ApiList<AdminAnalytics>>("/admin/analytics");
  return data.data;
}

export interface AbandonedCustomer {
  phone: string;
  email: string;
  name: string | null;
  products: { handle: string; title: string }[];
  productCount: number;
  hasOrders: boolean;
  lastAddedAt: string;
}

export async function adminGetAbandonedCustomers(): Promise<AbandonedCustomer[]> {
  const { data } = await api.get<ApiList<AbandonedCustomer[]>>("/admin/abandoned");
  return data.data ?? [];
}

export async function adminListOrders(): Promise<AdminOrder[]> {
  const { data } = await api.get<ApiList<AdminOrder[]>>("/admin/orders");
  return data.data ?? [];
}

export async function adminGetOrder(id: string): Promise<AdminOrder> {
  const { data } = await api.get<ApiList<AdminOrder>>(`/admin/orders/${id}`);
  return data.data;
}

/**
 * Runs any shipment jobs that are due. The cron is capped at once a day and
 * the attempt fired at checkout is not awaited, so the panel doing this on
 * load is what keeps a stalled order from waiting hours for its retry.
 */
export async function adminDrainShipmentJobs(): Promise<number> {
  try {
    const { data } = await api.post<{ ok: boolean; processed?: number }>(
      "/admin/shipments/drain",
      {},
      { timeout: 90_000 },
    );
    return data.processed ?? 0;
  } catch {
    return 0; // best-effort; the cron remains the backstop
  }
}

/** The server's own message from a failed shipment action, if it sent one. */
function shipmentError(err: unknown, fallback: string): Error {
  const res = (err as { response?: { data?: { message?: string; error?: string } } })?.response;
  const message = res?.data?.message || res?.data?.error;
  if (message) return new Error(message);
  return err instanceof Error ? err : new Error(fallback);
}

/**
 * The courier that handles this order: the one on its shipment record, or —
 * before any booking — the server's default for new shipments.
 */
export function orderCourier(order: Pick<AdminOrder, "shipment" | "defaultProvider" | "defaultProviderLabel">): {
  provider: "delhivery" | "shiprocket" | null;
  label: string;
} {
  const p = order.shipment?.provider ?? order.defaultProvider ?? null;
  const provider = p === "delhivery" || p === "shiprocket" ? p : null;
  const label =
    (order.shipment ? order.shipment.providerLabel : order.defaultProviderLabel) ||
    (provider === "delhivery" ? "Delhivery" : provider === "shiprocket" ? "Shiprocket" : "the courier");
  return { provider, label };
}

/**
 * Books the order with its courier (the one on its shipment record, or the
 * server's default for a new shipment), through the endpoint the job worker
 * uses. A Shiprocket booking is several API calls in a row, so this call gets
 * its own generous timeout rather than the client-wide 15s.
 */
export async function adminCreateShipment(
  id: string,
): Promise<{ waybill?: string; message: string }> {
  try {
    const { data } = await api.post<{ ok: boolean; message: string; data?: { waybill?: string } }>(
      `/admin/orders/${id}/shipment`,
      {},
      { timeout: 90_000 },
    );
    if (!data.ok) throw new Error(data.message || "The courier did not accept this shipment.");
    return { waybill: data.data?.waybill, message: data.message };
  } catch (err) {
    throw shipmentError(err, "Could not create the shipment.");
  }
}

/** Shiprocket only: couriers that can carry this order's parcel (read-only quote). */
export async function adminListCouriers(id: string): Promise<CourierQuotes> {
  try {
    const { data } = await api.get<{ ok: boolean; data: CourierQuotes }>(`/admin/orders/${id}/shipment/couriers`, { timeout: 60_000 });
    return data.data;
  } catch (err) {
    throw shipmentError(err, "Could not load couriers.");
  }
}

/**
 * Shiprocket only: assigns the chosen courier and generates the AWB on the
 * order's existing Shiprocket order (then the label, and pickup where
 * enabled). Idempotent: an order with an AWB keeps it.
 */
export async function adminAssignAwb(id: string, courierId: string): Promise<{ waybill?: string | null; message: string }> {
  try {
    const { data } = await api.post<{ ok: boolean; message: string; data?: { waybill?: string | null } }>(
      `/admin/orders/${id}/shipment/awb`,
      { courierId },
      { timeout: 90_000 },
    );
    if (!data.ok) throw new Error(data.message || "Shiprocket did not assign an AWB.");
    return { waybill: data.data?.waybill, message: data.message };
  } catch (err) {
    throw shipmentError(err, "Could not assign the courier.");
  }
}

/** Shiprocket only: the pickup manifest for a shipment whose pickup was requested. */
export async function adminGenerateManifest(id: string): Promise<string | null> {
  try {
    const { data } = await api.post<{ ok: boolean; data?: { manifestUrl?: string } }>(`/admin/orders/${id}/shipment/manifest`, {}, { timeout: 60_000 });
    return data.data?.manifestUrl ?? null;
  } catch (err) {
    throw shipmentError(err, "Could not generate the manifest.");
  }
}

/**
 * Moves a shipment stranded on Shiprocket (never sent there) to Delhivery.
 * Books NOTHING — the order is then shipped with "Send to Delhivery".
 */
export async function adminRecoverShipmentToDelhivery(id: string, reason: string): Promise<string> {
  try {
    const { data } = await api.post<{ ok: boolean; message: string }>(`/admin/orders/${id}/shipment/recover-to-delhivery`, { reason });
    return data.message;
  } catch (err) {
    throw shipmentError(err, "Could not move the shipment to Delhivery.");
  }
}

/** Requests courier pickup (then the manifest) for a booked shipment. */
export async function adminRequestPickup(id: string): Promise<string> {
  try {
    const { data } = await api.post<{ ok: boolean; message: string }>(`/admin/orders/${id}/shipment/pickup`, {}, { timeout: 60_000 });
    return data.message;
  } catch (err) {
    throw shipmentError(err, "Could not request pickup.");
  }
}

/** (Re)generates the shipping label. */
export async function adminRegenerateLabel(id: string): Promise<string | null> {
  try {
    const { data } = await api.post<{ ok: boolean; data?: { labelUrl?: string } }>(`/admin/orders/${id}/shipment/label`, {}, { timeout: 60_000 });
    return data.data?.labelUrl ?? null;
  } catch (err) {
    throw shipmentError(err, "Could not generate the label.");
  }
}

export interface DeletedOrdersResult {
  orders: AdminOrder[];
  /** False until supabase/soft-delete-orders.sql has been applied. */
  available: boolean;
}

/** The Deleted Orders section. */
export async function adminListDeletedOrders(): Promise<DeletedOrdersResult> {
  const { data } = await api.get<{ data: AdminOrder[]; available?: boolean }>(
    "/admin/orders/deleted",
  );
  return { orders: data.data ?? [], available: data.available !== false };
}

/** Puts a deleted order back into the working lists. */
export async function adminRestoreOrder(id: string): Promise<void> {
  try {
    await api.post(`/admin/orders/${id}/restore`, {});
  } catch (err) {
    throw asAdminError(err, "Could not restore this order.");
  }
}

/**
 * Removes a deleted order for good. Only valid for an order already in Deleted
 * Orders — the server refuses it for anything still live.
 */
export async function adminPurgeOrder(id: string): Promise<void> {
  try {
    await api.delete(`/admin/orders/${id}/permanent`);
  } catch (err) {
    throw asAdminError(err, "Could not permanently delete this order.");
  }
}

/** Surfaces the server's own explanation rather than a generic failure. */
function asAdminError(err: unknown, fallback: string): Error {
  const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
  return new Error(message || fallback);
}

/**
 * Moves an order to Deleted Orders. The server stops any courier booking first and
 * refuses the delete if the courier won't release it, so a rejection here means
 * the order is still exactly as it was — the message says why.
 */
export async function adminDeleteOrder(id: string): Promise<{ shipmentsCancelled: number }> {
  try {
    const { data } = await api.delete<{ ok: boolean; shipmentsCancelled?: number }>(
      `/admin/orders/${id}`,
    );
    return { shipmentsCancelled: data.shipmentsCancelled ?? 0 };
  } catch (err) {
    const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
    throw new Error(message || "Could not delete this order. Please try again.");
  }
}

/**
 * Cancels an order as the admin — the same flow as a customer cancellation:
 * the Shiprocket order is cancelled (and confirmed) first, then the order,
 * and stock is restored once. A refusal (already with the courier, Shiprocket
 * unreachable) leaves everything unchanged and says why.
 */
export async function adminCancelOrder(id: string, reason: string): Promise<string> {
  try {
    const { data } = await api.post<{ ok: boolean; message?: string }>(`/admin/orders/${id}/cancel`, { reason });
    return data.message ?? "Order cancelled.";
  } catch (err) {
    const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
    throw new Error(message || "Could not cancel this order. Please try again.");
  }
}

export async function adminListCustomers(): Promise<AdminCustomer[]> {
  const { data } = await api.get<ApiList<AdminCustomer[]>>("/admin/customers");
  return data.data ?? [];
}

/** One page the customer viewed, with how long they stayed. */
export interface CustomerPageView {
  path: string;
  /** Friendly name, e.g. "Product: Men's Blue Straight Fit Jeans". */
  label: string;
  durationMs: number;
  at: string;
}

/** One add-to-cart, recorded whether or not an order followed. */
export interface CustomerCartAdd {
  handle: string;
  title: string;
  image: string | null;
  size: string | null;
  quantity: number;
  price: number | null;
  currency: string;
  at: string;
}

export interface CustomerActivity {
  pageViews: CustomerPageView[];
  /** Append-only history of every add. */
  cartAdds: CustomerCartAdd[];
  /** What is in the customer's cart right now — removals disappear from here. */
  cart: CustomerCartAdd[];
  /** False when customer-activity.sql hasn't been applied yet. */
  migrationApplied: boolean;
  /** False when customer-cart.sql hasn't been applied yet. */
  cartTableReady: boolean;
}

export async function adminGetCustomerActivity(phone: string): Promise<CustomerActivity> {
  const { data } = await api.get<ApiList<CustomerActivity>>(
    `/admin/customers/${encodeURIComponent(phone)}/activity`,
  );
  return (
    data.data ?? {
      pageViews: [],
      cartAdds: [],
      cart: [],
      migrationApplied: true,
      cartTableReady: true,
    }
  );
}

/* ---- Accounts (accounting overview) ------------------------------------- */

export interface AccountsSummary {
  buyerCount: number;
  orderCount: number;
  grossSales: number;
  totalDiscount: number;
  netRevenue: number;
  paidRevenue: number;
  codRevenue: number;
  paidCount: number;
  codCount: number;
  avgOrderValue: number;
  returnCount: number;
  refundedAmount: number;
  pendingRefunds: number;
  netMargin: number;
  currency: string;
}

export interface AccountsCustomer {
  name: string | null;
  email: string;
  phone: string | null;
  orderCount: number;
  grossSpent: number;
  discount: number;
  netSpent: number;
  refunded: number;
  netMargin: number;
  lastOrderAt: string;
}

export interface AccountsReturn {
  id: string;
  orderRef: string;
  name: string | null;
  email: string;
  phone: string | null;
  resolution: string;
  status: string;
  reason: string;
  value: number;
  createdAt: string;
}

export interface AccountsPayment {
  id: string;
  orderRef: string;
  name: string | null;
  email: string;
  phone: string | null;
  method: string;
  amount: number;
  status: string;
  paid: boolean;
  razorpayPaymentId: string | null;
  createdAt: string;
}

export interface AdminAccounts {
  summary: AccountsSummary;
  customers: AccountsCustomer[];
  payments: AccountsPayment[];
  returns: AccountsReturn[];
}

export async function adminGetAccounts(): Promise<AdminAccounts> {
  const { data } = await api.get<ApiList<AdminAccounts>>("/admin/accounts");
  return data.data;
}

export interface AdminSubscriber {
  email: string;
  joinedAt: string;
}

export async function adminListSubscribers(): Promise<AdminSubscriber[]> {
  const { data } = await api.get<ApiList<AdminSubscriber[]>>("/admin/subscribers");
  return data.data ?? [];
}

export interface AdminContact {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  handled?: boolean;
  created_at: string;
}

export async function adminListContacts(): Promise<AdminContact[]> {
  const { data } = await api.get<ApiList<AdminContact[]>>("/admin/contacts");
  return data.data ?? [];
}

export async function adminSetContactHandled(id: string, handled: boolean): Promise<void> {
  await api.patch(`/admin/contacts/${id}`, { handled });
}

export async function adminDeleteContact(id: string): Promise<void> {
  await api.delete(`/admin/contacts/${id}`);
}

/* ---- Chat messages (storefront chat widget) ----------------------------- */

export type ChatStatus = "new" | "read" | "replied" | "closed";

export const CHAT_STATUSES: ChatStatus[] = ["new", "read", "replied", "closed"];

export interface AdminChatMessage {
  id: string;
  /** Null when an anonymous visitor didn't supply one. */
  name: string | null;
  /** Null when an anonymous visitor didn't supply one. */
  email: string | null;
  message: string;
  status: ChatStatus;
  createdAt: string;
}

export async function adminListChatMessages(): Promise<AdminChatMessage[]> {
  const { data } = await api.get<ApiList<AdminChatMessage[]>>("/admin/chat");
  return data.data ?? [];
}

export async function adminSetChatStatus(id: string, status: ChatStatus): Promise<void> {
  await api.patch(`/admin/chat/${id}`, { status });
}

export async function adminDeleteChatMessage(id: string): Promise<void> {
  await api.delete(`/admin/chat/${id}`);
}

export interface AdminReturnItem {
  product_handle: string;
  title: string;
  size: string;
  price: number;
  quantity: number;
}

export type AdminReturnStatus =
  | "requested"
  | "approved"
  | "rejected"
  | "refunded"
  | "replaced"
  | "completed";

export interface AdminReturn {
  id: string;
  orderId: string;
  orderRef: string;
  customerName: string | null;
  email: string;
  phone: string | null;
  reason: string;
  resolution: "refund" | "replacement";
  status: AdminReturnStatus;
  createdAt: string;
  items: AdminReturnItem[];
}

export async function adminListReturns(): Promise<AdminReturn[]> {
  const { data } = await api.get<ApiList<AdminReturn[]>>("/admin/returns");
  return data.data ?? [];
}

export async function adminUpdateReturnStatus(id: string, status: AdminReturnStatus) {
  const { data } = await api.patch(`/admin/returns/${id}`, { status });
  return data as { ok: boolean; message: string };
}

/** Applies a status to many returns at once (parallel single-updates). */
export async function adminBulkUpdateReturnStatus(ids: string[], status: AdminReturnStatus) {
  const results = await Promise.allSettled(ids.map((id) => adminUpdateReturnStatus(id, status)));
  const failed = results.filter((r) => r.status === "rejected").length;
  return { ok: failed === 0, updated: ids.length - failed, failed };
}

export async function adminDeleteReturn(id: string): Promise<void> {
  await api.delete(`/admin/returns/${id}`);
}

/** Uploads an image file to Supabase Storage via the backend; returns its URL. */
/* ---- Inventory ---------------------------------------------------------- */

export type ProductStatus = "active" | "draft" | "archived";

export interface InventoryItem {
  id: string;
  handle: string;
  title: string;
  sku: string;
  stock: number;
  status: ProductStatus;
  price: number;
  currency: string;
}

/** One open low-stock alert (backend: one per product while stock < threshold). */
export interface StockAlert {
  id: string;
  product_handle: string;
  product_title: string | null;
  stock: number;
  threshold: number;
  created_at: string;
  updated_at: string;
  acknowledged_at: string | null;
  resolved_at: string | null;
}
export interface StockAlertsResult {
  threshold: number;
  available: boolean;
  alerts: StockAlert[];
}

function apiError(err: unknown, fallback: string): Error {
  const message = (err as { response?: { data?: { error?: string } } })?.response?.data?.error;
  return new Error(message || fallback);
}

export async function adminListStockAlerts(): Promise<StockAlertsResult> {
  try {
    const { data } = await api.get<{ ok: boolean; data: StockAlertsResult }>("/admin/stock-alerts");
    return data.data;
  } catch (err) {
    throw apiError(err, "Couldn't load stock alerts.");
  }
}

export async function adminAcknowledgeStockAlert(id: string): Promise<StockAlert> {
  try {
    const { data } = await api.post<{ ok: boolean; data: StockAlert }>(`/admin/stock-alerts/${id}/acknowledge`);
    return data.data;
  } catch (err) {
    throw apiError(err, "Couldn't acknowledge the alert.");
  }
}

export async function adminSetLowStockThreshold(threshold: number): Promise<StockAlertsResult> {
  try {
    const { data } = await api.put<{ ok: boolean; data: StockAlertsResult }>("/admin/stock-alerts/threshold", { threshold });
    return data.data;
  } catch (err) {
    throw apiError(err, "Couldn't save the threshold.");
  }
}

export async function adminListInventory(): Promise<InventoryItem[]> {
  const { data } = await api.get<ApiList<InventoryItem[]>>("/admin/inventory");
  return data.data ?? [];
}

export async function adminUpdateInventory(
  handle: string,
  patch: { stock?: number; sku?: string; status?: ProductStatus },
) {
  const { data } = await api.patch(`/admin/inventory/${handle}`, patch);
  return data as { ok: boolean; message: string };
}

/* ---- Collections -------------------------------------------------------- */

export interface AdminCollection {
  handle: string;
  title: string;
  subtitle: string;
  description: string;
  image: string;
  productCount: number;
}

export interface AdminCollectionPayload {
  title: string;
  handle?: string;
  subtitle: string;
  description: string;
  image: string;
}

export async function adminListCollections(): Promise<AdminCollection[]> {
  const { data } = await api.get<ApiList<AdminCollection[]>>("/admin/collections");
  return data.data ?? [];
}

export async function adminCreateCollection(payload: AdminCollectionPayload) {
  const { data } = await api.post("/admin/collections", payload);
  return data as { ok: boolean; message: string; data: { handle: string } };
}

export async function adminUpdateCollection(handle: string, payload: AdminCollectionPayload) {
  const { data } = await api.put(`/admin/collections/${handle}`, payload);
  return data as { ok: boolean; message: string };
}

export async function adminDeleteCollection(handle: string) {
  const { data } = await api.delete(`/admin/collections/${handle}`);
  return data as { ok: boolean; message: string };
}

/** Fetches the product handles currently in a collection (via the public endpoint). */
export async function adminGetCollectionProducts(handle: string): Promise<string[]> {
  const { data } = await api.get<{ ok: boolean; data: { products: { handle: string }[] } }>(
    `/collections/${handle}`,
  );
  return (data.data.products ?? []).map((p) => p.handle);
}

/** The collection handles a product currently belongs to (for the product form). */
export async function adminGetProductCollections(handle: string): Promise<string[]> {
  const { data } = await api.get<ApiList<string[]>>(`/admin/products/${handle}/collections`);
  return data.data ?? [];
}

export async function adminSetCollectionProducts(handle: string, productHandles: string[]) {
  const { data } = await api.put(`/admin/collections/${handle}/products`, { productHandles });
  return data as { ok: boolean; message: string };
}

export async function adminUploadImage(file: File): Promise<string> {
  const form = new FormData();
  form.append("file", file);
  const { data } = await api.post<ApiList<{ url: string; path: string }>>(
    "/admin/upload",
    form,
    // Let the browser set the multipart boundary.
    { headers: { "Content-Type": undefined } },
  );
  return data.data.url;
}

/* ── Notifications ─────────────────────────────────────────────────────────
   Derived server-side from real orders, customers, messages, returns and
   catalogue changes — see notifications.controller.ts. Nothing is generated
   client-side, so an empty feed means nothing has happened yet. */

export type AdminNotificationType =
  | "order.new"
  | "order.status"
  | "customer.new"
  | "customer.online"
  | "visitor.new"
  | "contact.new"
  | "chat.new"
  | "return.new"
  | "product.change"
  | "collection.change";

export interface AdminNotification {
  id: string;
  type: AdminNotificationType;
  title: string;
  message: string;
  href: string | null;
  createdAt: string;
  read: boolean;
}

export interface NotificationFeed {
  notifications: AdminNotification[];
  unread: number;
}

const EMPTY_FEED: NotificationFeed = { notifications: [], unread: 0 };

export async function adminGetNotifications(): Promise<NotificationFeed> {
  try {
    const { data } = await api.get<ApiList<NotificationFeed>>("/admin/notifications");
    return data.data ?? EMPTY_FEED;
  } catch {
    // A failed poll must not blank the bell — the caller keeps what it has.
    return EMPTY_FEED;
  }
}

/** Marks one notification read, or every notification when `id` is omitted. */
export async function adminMarkNotificationsRead(id?: string): Promise<NotificationFeed> {
  const { data } = await api.post<ApiList<NotificationFeed>>(
    "/admin/notifications/read",
    id ? { id } : {},
  );
  return data.data ?? EMPTY_FEED;
}

/* ── Live customer presence ────────────────────────────────────────────────
   Which signed-in shoppers are on the store right now. Presence only — an
   account with no active session never appears here. */

export interface OnlineCustomers {
  phones: string[];
  /** phone -> when this session started, for "online since". */
  since: Record<string, string>;
}

const NOBODY_ONLINE: OnlineCustomers = { phones: [], since: {} };

/**
 * How often presence should be re-checked. The server treats a heartbeat as
 * live for 40s, so this is frequent enough that a dot clears within one window.
 */
export const PRESENCE_POLL_MS = 15_000;

/**
 * Last ten digits, so matching does not depend on formatting. A customer record
 * and a heartbeat both carry the number but not always identically —
 * "+919998009904", "9998009904" and "+91 99980 09904" are one person.
 */
export function normalisePhone(phone: string): string {
  return String(phone ?? "").replace(/\D/g, "").slice(-10);
}

export async function adminGetOnlineCustomers(): Promise<OnlineCustomers> {
  try {
    const { data } = await api.get<ApiList<OnlineCustomers>>("/admin/live/customers");
    return data.data ?? NOBODY_ONLINE;
  } catch {
    // A failed poll leaves the dots as they were rather than blanking them.
    return NOBODY_ONLINE;
  }
}
