"use client";
import { useCore } from "../../packages/api-client";
import { Checkout } from "../../packages/ui/order-tools";

// Mounting a new order always loads the identical storefront catalog endpoint.
// Customer records and the order list stay in the separately authorized portal.
export function CustomerCheckout({ onClose, onCreated }: { onClose: () => void; onCreated: () => void }) {
  const catalog = useCore("website");
  return <Checkout core={catalog} onClose={onClose} onCreated={onCreated} />;
}
