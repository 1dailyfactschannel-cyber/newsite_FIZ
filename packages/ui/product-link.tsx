import { Info } from "lucide-react";
import type { CatalogProduct } from "../contracts/catalog-items";

export function ProductLink({ product, query }: { product: CatalogProduct; query: string }) {
  const title = "Характеристики · " + product.name;
  return (
    <a
      className="spec-link"
      href={"/catalog/" + product.id + query}
      target="_blank"
      rel="noopener"
      aria-label={title}
      title={title}
    >
      <Info size={19} />
    </a>
  );
}
