import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { viewportForUserAgent } from "@/packages/ui/viewport-policy";
import "./globals.css";
export const metadata: Metadata = {
  title: "POSCORE — платформа бизнеса",
  description: "Кассы, платежи, управление бизнесом и сервис.",
};
// Set the initial layout viewport before Safari renders the page.
export async function generateViewport(): Promise<Viewport> {
  const userAgent = (await headers()).get("user-agent") ?? "";
  return viewportForUserAgent(userAgent);
}
export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru">
      <body>{children}</body>
    </html>
  );
}
