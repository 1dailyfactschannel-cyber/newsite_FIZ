export const deliveryStatuses = [
  "Подготовка",
  "Передано перевозчику",
  "В пути",
  "Доставлено",
  "Проблема доставки",
] as const;
export type DeliveryStatus = (typeof deliveryStatuses)[number];
export type ShipmentTracking = {
  movementId: string;
  revision: number;
  carrier: string;
  trackingNumber: string;
  status: DeliveryStatus;
  expectedOn: string;
  updatedAt: string;
};
