import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { Switcher, PageLink } from "../packages/ui/navigation";

const routes = ["/", "/lk", "/admin", "/service"];

test("public navigation does not advertise administrative portals; portals have logout", () => {
  for (const active of routes) {
    const html = renderToStaticMarkup(<Switcher active={active} />);
    assert.doesNotMatch(html, /href="\/admin"|href="\/service"/);
    if(active!=="/") assert.match(html,/action="\/api\/auth\/logout"/);
  }
});
test("shared page links retain URL fragments and encoded query parameters", () => {
  const href = "/news?article=release%2F1#details";
  assert.match(renderToStaticMarkup(<PageLink href={href}>Новость</PageLink>), /href="\/news\?article=release%2F1#details"/);
});
