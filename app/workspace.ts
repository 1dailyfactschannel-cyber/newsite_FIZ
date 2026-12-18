import { cookies } from "next/headers";
import { passwordUnlocked } from "@/apps/core-api/infrastructure/password";
import { getChatGPTUser } from "./chatgpt-auth";

export async function workspaceId() {
  const user = await getChatGPTUser();
  if(user && !await passwordUnlocked(user.userId,(await cookies()).get("pc_unlock")?.value)) return null;
  return user?.userId ?? (process.env.NODE_ENV === "development" ? "local-preview" : null);
}
