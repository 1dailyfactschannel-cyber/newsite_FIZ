import ServicePortal from "@/apps/service-portal";
import { requireRole } from "@/app/session";
export default async function Page() {
  await requireRole("service");
  return <ServicePortal />;
}
