import ServicePortal from "@/apps/service-portal";
import { requireRole } from "@/packages/api-client/server-session";
export default async function Page() { await requireRole("service"); return <ServicePortal />; }
