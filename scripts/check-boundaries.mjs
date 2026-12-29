import fs from "node:fs";
import path from "node:path";
import ts from "typescript";
const paths = ["apps", "packages", "app"];
const fronts = ["website", "customer-portal", "admin-portal", "service-portal"];
function walk(dir) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .flatMap((e) =>
      e.isDirectory()
        ? walk(path.join(dir, e.name))
        : /\.tsx?$/.test(e.name)
          ? [path.join(dir, e.name)]
          : [],
    );
}
const files = paths.flatMap(walk);
const imports = new Map();
for (const f of files) {
  const ast = ts.createSourceFile(
    f,
    fs.readFileSync(f, "utf8"),
    ts.ScriptTarget.Latest,
    true,
  );
  const isBrowserLayer = /^(apps\/(customer-portal|admin-portal|service-portal)\/|packages\/)/.test(f);
  if (isBrowserLayer && ast.statements.some(statement => ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && /^(next|next\/)/.test(statement.moduleSpecifier.text))) {
    throw new Error("Next.js import in Vite/shared layer: " + f);
  }
  const edges = ast.statements
    .filter((s) => ts.isImportDeclaration(s) || ts.isExportDeclaration(s))
    .map((s) => s.moduleSpecifier)
    .filter((s) => s && ts.isStringLiteral(s))
    .map((s) => s.text)
    .filter((s) => s.startsWith(".") || s.startsWith("@/"))
    .map((s) =>
      s.startsWith("@/")
        ? s.slice(2)
        : path.normalize(path.join(path.dirname(f), s)),
    );
  imports.set(
    f,
    edges.flatMap((e) =>
      [
        e,
        e + ".ts",
        e + ".tsx",
        path.join(e, "index.ts"),
        path.join(e, "index.tsx"),
      ]
        .filter((x) => files.includes(x))
        .slice(0, 1),
    ),
  );
  for (const e of edges) {
    const front = fronts.find((x) => f.startsWith("apps/" + x + "/"));
    if (
      (front || f.startsWith("packages/") || f.startsWith("app/")) &&
      (e.startsWith("db") || e.startsWith("apps/core-api"))
    )
      throw new Error("Forbidden UI/core import: " + f + " -> " + e);
    if (
      front &&
      fronts.some((x) => x !== front && e.startsWith("apps/" + x + "/"))
    )
      throw new Error("Cross-front import: " + f + " -> " + e);
    if (
      f.startsWith("apps/core-api/domain/") &&
      (e.startsWith("db") ||
        e.includes("/infrastructure/") ||
        e.includes("/presentation/") ||
        e.includes("/application/"))
    )
      throw new Error("Domain depends outward: " + f + " -> " + e);
  }
}
const visited = new Set(),
  stack = new Set();
function visit(f) {
  if (stack.has(f)) throw new Error("Circular dependency: " + f);
  if (visited.has(f)) return;
  stack.add(f);
  for (const d of imports.get(f) || []) visit(d);
  stack.delete(f);
  visited.add(f);
}
files.forEach(visit);
console.log(
  "Architecture boundaries and cycles: OK (" + files.length + " source files)",
);
