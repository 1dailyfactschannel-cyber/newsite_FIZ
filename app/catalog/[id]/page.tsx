import { notFound } from "next/navigation";
import { Catalog } from "@/apps/website/catalog";

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { id } = await params;
  if (!/^[a-z0-9-]{1,80}$/.test(id)) notFound();
  const query = await searchParams;
  const selection = new URLSearchParams();
  for (const key of ["product", "plan", "qty", "extras", "bank"]) {
    const value = query[key];
    if (typeof value === "string") selection.set(key, value);
  }
  return <Catalog focus={id} selection={selection.toString()} />;
}
