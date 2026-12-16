import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "POSCORE — платформа бизнеса",
  description: "Кассы, платежи, управление бизнесом и сервис.",
};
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
