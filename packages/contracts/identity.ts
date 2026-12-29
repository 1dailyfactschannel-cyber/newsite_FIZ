export type Role = "admin" | "customer" | "service";
export type Identity = { id: string; email: string; role: Role; mustChange: boolean };
