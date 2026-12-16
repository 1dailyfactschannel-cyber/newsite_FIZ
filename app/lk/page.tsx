import CustomerPortal from "@/apps/customer-portal";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ customer?: string; order?: string }>;
}) {
  const { customer, order } = await searchParams;
  return <CustomerPortal initialCustomer={customer} initialOrder={order} />;
}
