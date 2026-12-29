import Website from "@/apps/website";
import { readSelection, selectionQuery } from "@/apps/website/checkout-selection";
import { redirect } from "next/navigation";

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  if (params.product === "softpos") redirect("/cloud?" + selectionQuery(params) + "#configure");
  return <Website initialCheckout={readSelection(params, "pos3")} />;
}
