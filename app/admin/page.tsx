import Admin from "@/apps/admin-portal";
import { requireRole } from "@/packages/api-client/server-session";
export default async function Page() { await requireRole("admin"); return <Admin />; }
