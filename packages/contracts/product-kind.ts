import { products, type Order } from "./index";
export const isPhysical = (order: Order) =>
  order.productKind
    ? order.productKind === "physical"
    : !/softpos|android/i.test(order.product) && order.product !== products.find((p) => p.id === "softpos")?.name;
