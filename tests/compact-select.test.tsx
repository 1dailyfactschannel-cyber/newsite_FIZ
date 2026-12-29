import { test } from "node:test";
import assert from "node:assert/strict";
import { renderToStaticMarkup } from "react-dom/server";
import { CompactSelect } from "../packages/ui/compact-select";

const options = [{ id: "one", name: "Анна" }, { id: "two", name: "Иван" }];
test("multi-select displays a compact summary and accessible operator label", () => {
  const html = renderToStaticMarkup(<CompactSelect label="Операторы" multiple options={options} value={["one","two"]} onChange={()=>{}}/>);
  assert.match(html,/aria-label="Операторы"/);
  assert.match(html,/role="combobox"/);
  assert.match(html,/Анна/);
  assert.match(html,/\+1/);
  assert.doesNotMatch(html,/<select/);
});
test("empty multi-select displays placeholder; unknown historic values remain visible", () => {
  const empty = renderToStaticMarkup(<CompactSelect label="Операторы" multiple options={options} value={[]} placeholder="Все операторы" onChange={()=>{}}/>);
  assert.match(empty,/Все операторы/);
  const old = renderToStaticMarkup(<CompactSelect label="Операторы" multiple options={options} value={["old"]} onChange={()=>{}}/>);
  assert.match(old,/old/);
});
