import type { Customer, Order, Snapshot } from "../../../packages/contracts";
import type { Identity } from "../../../packages/contracts/identity";

/** New records use the authenticated account ID; email is only a legacy fallback.
 * Customer.email is the account's primary email, Order.email is the order contact. */
export function ownsCustomer(customer: Customer, user: Identity): boolean {
  return customer.accountId
    ? customer.accountId === user.id
    : customer.email.trim().toLowerCase() === user.email.toLowerCase();
}
export function ownsOrder(s: Snapshot, order: Order, user: Identity): boolean {
  return order.customerId
    ? s.customers.some((c) => c.id === order.customerId && ownsCustomer(c, user))
    : order.email.trim().toLowerCase() === user.email.toLowerCase();
}
export function customerForAccount(s: Snapshot, user: Identity): Customer | undefined {
  return (
    s.customers.find((c) => c.accountId === user.id) ?? s.customers.find((c) => !c.accountId && ownsCustomer(c, user))
  );
}
