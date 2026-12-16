import { getChatGPTUser } from "./chatgpt-auth";

export async function workspaceId() {
  const user = await getChatGPTUser();
  return user?.userId ?? (process.env.NODE_ENV === "development" ? "local-preview" : null);
}
