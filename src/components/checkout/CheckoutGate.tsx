"use client";

import { createContext, Suspense, useCallback, useContext, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth/auth-context";
import { PhoneOtpAuth } from "@/components/auth/PhoneOtpAuth";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/utils/cn";

/**
 * Sign-in at the moment it is needed: checkout.
 *
 * Browsing and the cart are open to guests. Checkout asks for an account, so
 * the first time a signed-out shopper heads there, the existing WhatsApp OTP
 * form opens in a popup over the page they are on, and a successful sign-in
 * carries on to checkout. The cart lives in its own local storage, so nothing
 * in it is touched by signing in.
 *
 * No second authentication system: the popup is PhoneOtpAuth (the same form as
 * /account/login), and the checkout page keeps its own guard, as does the API.
 */

const CHECKOUT_PATH = "/checkout/payment";

interface CheckoutGate {
  /** Go to checkout, asking a signed-out shopper to sign in first. */
  goToCheckout: () => void;
}

const CheckoutGateContext = createContext<CheckoutGate | null>(null);

export function useCheckoutGate(): CheckoutGate {
  const ctx = useContext(CheckoutGateContext);
  if (!ctx) throw new Error("useCheckoutGate must be used inside CheckoutGateProvider");
  return ctx;
}

export function CheckoutGateProvider({ children }: { children: React.ReactNode }) {
  const { user, initializing } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [mode, setMode] = useState<"signin" | "signup">("signin");

  const goToCheckout = useCallback(() => {
    // Signed in: straight through. Still checking the session: the checkout
    // page waits for it and sends a signed-out visitor to sign in.
    if (user || initializing) {
      router.push(CHECKOUT_PATH);
      return;
    }
    setMode("signin");
    setOpen(true);
  }, [user, initializing, router]);

  // Signed in from the popup: continue to checkout.
  useEffect(() => {
    if (!open || !user) return;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setOpen(false);
    router.push(CHECKOUT_PATH);
  }, [open, user, router]);

  const value = useMemo(() => ({ goToCheckout }), [goToCheckout]);

  const tab = (active: boolean) =>
    cn(
      "-mb-px py-4 text-center font-display text-lg transition-colors",
      active ? "border-b-2 border-ink bg-white text-ink" : "bg-mist text-stone hover:text-ink",
    );

  return (
    <CheckoutGateContext.Provider value={value}>
      {children}
      <Modal open={open && !user} onClose={() => setOpen(false)} label="Sign in to check out" className="w-full max-w-md">
        <div className="max-h-[92vh] overflow-y-auto bg-white">
          <p className="px-12 pb-3 pt-6 text-center text-sm text-stone sm:px-8">
            Sign in to complete your order. Your bag is saved.
          </p>
          <div className="grid grid-cols-2 border-b border-line">
            <button type="button" className={tab(mode === "signin")} aria-pressed={mode === "signin"} onClick={() => setMode("signin")}>
              Sign In
            </button>
            <button type="button" className={tab(mode === "signup")} aria-pressed={mode === "signup"} onClick={() => setMode("signup")}>
              Create Account
            </button>
          </div>
          <div className="p-6 sm:p-8">
            <Suspense
              fallback={
                <div className="flex h-44 items-center justify-center text-sm text-stone">Loading…</div>
              }
            >
              {/* Keyed by mode so switching tabs starts that form fresh. */}
              <PhoneOtpAuth key={mode} mode={mode} />
            </Suspense>
          </div>
          <p className="px-6 pb-6 text-center text-xs leading-relaxed text-stone sm:px-8">
            By continuing you agree to CONROY&apos;s{" "}
            <Link href="/policy" className="text-ink underline-offset-2 hover:underline">
              Terms
            </Link>{" "}
            &amp;{" "}
            <Link href="/policy" className="text-ink underline-offset-2 hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </Modal>
    </CheckoutGateContext.Provider>
  );
}
