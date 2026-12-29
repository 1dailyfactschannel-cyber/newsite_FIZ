import CustomerPortal from "@/apps/customer-portal";
import { requireRole } from "@/packages/api-client/server-session";
export default async function Page({searchParams}: {searchParams: Promise<{ order?: string }>}) {
  const user = await requireRole("customer");
  const { order } = await searchParams;
  return <CustomerPortal initialCustomer={user.email} initialOrder={order}/>;
}
