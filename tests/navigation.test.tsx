import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Switcher, PageLink } from "../packages/ui/navigation";

const routes = ["/", "/lk", "/admin", "/service"];

test("each front exposes all four independent document links without client routing", () => {
  for (const active of routes) {
    const html = renderToStaticMarkup(<Switcher active={active} />);
    const links = [...html.matchAll(/<a href="([^"]*)"([^>]*)>/g)];
    assert.deepEqual(links.map((link) => link[1]), routes);
    assert.deepEqual(
      links.filter((link) => link[2].includes('aria-current="page"')).map((link) => link[1]),
      [active],
    );
  }
});

test("shared page links retain URL fragments and encoded query parameters", () => {
  const href = "/news?article=release%2F1#details";
  assert.match(renderToStaticMarkup(<PageLink href={href}>Новость</PageLink>), /href="\/news\?article=release%2F1#details"/);
});
