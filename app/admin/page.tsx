import Admin from "@/apps/admin-portal";
import { requireRole } from "@/app/session";
export default async function Page() { await requireRole("admin"); return <Admin />; }
