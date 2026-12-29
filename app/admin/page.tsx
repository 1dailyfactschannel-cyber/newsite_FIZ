import "@/apps/admin-portal/crm/admin.css";
import "@/apps/admin-portal/operations/operations.css";
import "@/apps/admin-portal/crm/compact.css";
import OperatorWorkspace from "@/apps/admin-portal/operator-workspace";
import Admin from "@/apps/admin-portal";
import { requireRole } from "@/app/session";
export default async function Page() {
  const user = await requireRole("admin");
  return user.role === "operator" ? <OperatorWorkspace /> : <Admin />;
}
