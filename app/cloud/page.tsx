import { Cloud } from "@/apps/website/extra-pages";
import { readSelection } from "@/apps/website/checkout-selection";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  return <Cloud initialCheckout={readSelection(await searchParams, "softpos")} />;
}
