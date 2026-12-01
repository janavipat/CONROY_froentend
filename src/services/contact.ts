import type { ContactFormValues } from "@/types";
import { api } from "./api";

export interface SubmitResult {
  ok: boolean;
  message: string;
}

/**
 * Submits the contact form. Posts to the internal route handler
 * (`/api/contact`) which, in production, would forward to email/CRM.
 */
export async function submitContactForm(values: ContactFormValues): Promise<SubmitResult> {
  try {
    const { data } = await api.post<SubmitResult>("/contact", values);
    return data;
  } catch {
    // Never confirm a message that wasn't received.
    return { ok: false, message: "We couldn't send your enquiry just now. Please try again, or message us on WhatsApp." };
  }
}

export async function subscribeToNewsletter(email: string): Promise<SubmitResult> {
  try {
    const { data } = await api.post<SubmitResult>("/newsletter", { email });
    return data;
  } catch {
    return { ok: false, message: "We couldn't add you to the list just now. Please try again." };
  }
}
