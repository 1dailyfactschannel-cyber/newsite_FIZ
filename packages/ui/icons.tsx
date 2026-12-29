"use client";
import {
  Activity,
  Bell,
  BookOpen,
  Box,
  Building2,
  ClipboardList,
  Cloud,
  CreditCard,
  FileText,
  Globe,
  Headphones,
  History,
  LayoutDashboard,
  LifeBuoy,
  Monitor,
  Newspaper,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Store,
  Users,
  Wallet,
  Wrench,
} from "lucide-react";
import { PageLink } from "./navigation";
export const icons = {
  Activity,
  Box,
  Building2,
  ClipboardList,
  Cloud,
  FileText,
  Headphones,
  LayoutDashboard,
  LifeBuoy,
  Newspaper,
  Package,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  SlidersHorizontal,
  Users,
  Wallet,
  Wrench,
  BookOpen,
  CreditCard,
  History,
  Bell,
  Monitor,
  Store,
  Globe,
};

export type IconName = keyof typeof icons;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  const Component = icons[name];
  return <Component size={size} strokeWidth={1.8} />;
}

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <PageLink href="/" className={"brand " + (light ? "brand-light" : "")}>
      <span className="brand-mark">
        <span />
        <span />
        <span />
      </span>
      <span>
        POS<span className="brand-accent">CORE</span>
        <small>Платформа бизнеса</small>
      </span>
    </PageLink>
  );
}
