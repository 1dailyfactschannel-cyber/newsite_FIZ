import { notFound } from "next/navigation";
import { Catalog } from "@/apps/website/catalog";
import { products } from "@/packages/contracts";
export default async function Page({params,searchParams}:{
  params: Promise<{id:string}>;
  searchParams: Promise<Record<string,string|string[]|undefined>>;
}) {
  const {id} = await params;
  const product = products.find(p=>p.id===id);
  if (!product) notFound();
  const query = await searchParams;
  const selection = new URLSearchParams();
  for (const key of ["product","plan","qty","extras","bank"]) {
    const value = query[key];
    if(typeof value==="string") selection.set(key,value);
  }
  return <Catalog focus={product.id} selection={selection.toString()} />;
}
