import type { ComponentPropsWithoutRef } from "react";
import { roleForPath } from "../contracts/identity";
import { ViewportMode } from "./viewport-mode";

// Cross-page navigation deliberately uses native document requests. Each front
// owns its entry point; navigation does not depend on the RSC client router.
export function PageLink({ href, ...props }: ComponentPropsWithoutRef<"a"> & { href: string }) {
  return <a href={href} {...props} />;
}

export function Switcher({ active }: { active: string }) {
  return (
    <div className="switcher">
      <nav className="front-tabs" aria-label="Навигация">
        <PageLink href="/" aria-current={active === "/" ? "page" : undefined}>
          Сайт
        </PageLink>
        {active === "/" && <PageLink href="/lk">Личный кабинет</PageLink>}
      </nav>
      <div className="switcher-meta">
        <ViewportMode />
        {active !== "/" && (
          <form method="post" action="/api/auth/logout">
            <input type="hidden" name="role" value={roleForPath(active)} />
            <button className="btn secondary" type="submit">
              Выйти
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
export function SignInLink({ next, children = "Войти" }: { next: string; children?: React.ReactNode }) {
  return (
    <PageLink className="btn primary" target="_top" href={"/auth/start?next=" + encodeURIComponent(next)}>
      {children}
    </PageLink>
  );
}
