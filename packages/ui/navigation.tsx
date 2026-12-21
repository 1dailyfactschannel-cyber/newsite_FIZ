import type { ComponentPropsWithoutRef } from "react";
import { ViewportMode } from "./viewport-mode";

// Cross-page navigation deliberately uses native document requests. Each front
// owns its entry point; navigation does not depend on the RSC client router.
export function PageLink({
  href,
  ...props
}: ComponentPropsWithoutRef<"a"> & { href: string }) {
  return <a href={href} {...props} />;
}

const fronts = [
  { href: "/", label: "Сайт" },
  { href: "/lk", label: "Личный кабинет" },
  { href: "/admin", label: "Главная админка" },
  { href: "/service", label: "Сервисный центр" },
] as const;

export function Switcher({ active }: { active: string }) {
  return (
    <div className="switcher">
      <span className="demo-label">
        <span className="live-dot" /> Демостенд
      </span>
      <nav className="front-tabs" aria-label="Интерфейсы платформы">
        {fronts.map((front) => (
          <PageLink
            key={front.href}
            href={front.href}
            aria-current={active === front.href ? "page" : undefined}
          >
            {front.label}
          </PageLink>
        ))}
      </nav>
      <div className="switcher-meta"><ViewportMode/><span className="demo-version">v0.5</span></div>
    </div>
  );
}

export function SignInLink({ next, children = "Войти через ChatGPT" }: {
  next: string;
  children?: React.ReactNode;
}) {
  return (
    <PageLink className="btn primary" target="_top"
      href={"/auth/start?next=" + encodeURIComponent(next)}>
      {children}
    </PageLink>
  );
}
