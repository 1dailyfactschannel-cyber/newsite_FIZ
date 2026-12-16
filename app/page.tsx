import Website from "@/apps/website";
import { products, extras } from "@/packages/contracts";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const product = products.find((item) => item.id === params.product);
  const quantity = Number(params.qty);
  const selected = typeof params.extras === "string" ? params.extras.split(",") : [];
  const checkout = product && typeof params.plan === "string" ? {
    product: product.id,
    bankId: typeof params.bank==="string"?params.bank:undefined,
    plan: params.plan,
    quantity: Number.isInteger(quantity) && quantity > 0 && quantity <= 100 ? quantity : 1,
    selected: extras.filter((x) => selected.includes(x.id)).map((x) => x.id),
  } : null;
  return <Website initialCheckout={checkout} />;
}
