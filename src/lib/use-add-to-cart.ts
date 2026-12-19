"use client";

import { useCallback } from "react";
import type { Product } from "@/types";
import { useCart } from "@/lib/cart-context";
import { useAuth } from "@/lib/auth/auth-context";
import { trackCartAdd } from "@/services/analytics";
import { trackPixelAddToCart } from "@/lib/meta-pixel";

/**
 * The one way a product goes into the cart: the cart line, the first-party
 * add-to-cart record and the Meta pixel event, together. Shared by the product
 * form (AddToCartForm) and Shop the Look so the two can never drift apart.
 *
 * Guests add freely — the cart lives in local storage — and sign-in is asked
 * for only at checkout (components/checkout/CheckoutGate.tsx).
 */
export function useAddToCart() {
  const { addItem, closeCart } = useCart();
  const { user } = useAuth();

  return useCallback(
    (
      product: Product,
      size: string,
      quantity = 1,
      { openDrawer = true }: { openDrawer?: boolean } = {},
    ) => {
      addItem({
        productHandle: product.handle,
        title: product.title,
        image: product.images[0]?.src ?? "",
        price: product.price,
        currency: product.currency,
        size,
        fit: product.fit,
        quantity,
      });
      // addItem opens the cart drawer. Shop the Look shows its own bag
      // animation instead; both state updates land in the same render, so
      // the drawer never appears.
      if (!openDrawer) closeCart();
      // Recorded the moment it's added — independent of whether an order ever
      // follows. Price is the price right now, so history can't be rewritten.
      trackCartAdd(
        product.handle,
        { phone: user?.phone },
        { size, quantity, price: product.price, currency: product.currency },
      );
      trackPixelAddToCart({
        id: product.handle,
        name: product.title,
        quantity,
        price: product.price,
        currency: product.currency,
      });
    },
    [addItem, closeCart, user?.phone],
  );
}
