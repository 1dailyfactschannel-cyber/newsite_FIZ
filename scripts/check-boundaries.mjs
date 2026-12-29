import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const root = process.cwd();
const fronts = ["website", "customer-portal", "admin-portal", "service-portal"];
const roots = ["apps", "packages", "app", "db", "worker", "lib"];
const config = ts.readConfigFile("tsconfig.json", ts.sys.readFile);
const { options } = ts.parseJsonConfigFileContent(config.config, ts.sys, root);
const rel = (file) => path.relative(root, file).split(path.sep).join("/");
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const name = path.join(dir, entry.name);
    return entry.isDirectory()
      ? walk(name)
      : /\.(?:[cm]?ts|tsx|[cm]?js|jsx)$/.test(name) && !name.endsWith(".d.ts")
        ? [name]
        : [];
  });
const files = roots.filter((dir) => fs.existsSync(dir)).flatMap(walk);
const fileSet = new Set(files);
const graph = new Map();

function edges(ast) {
  const result = [];
  function add(node, typeOnly = false) {
    if (node && ts.isStringLiteralLike(node)) result.push({ specifier: node.text, typeOnly });
  }
  function visit(node) {
    if (ts.isImportDeclaration(node)) {
      const clause = node.importClause;
      const named = clause?.namedBindings;
      const typeOnly =
        clause?.isTypeOnly ||
        (!clause?.name &&
          named &&
          ts.isNamedImports(named) &&
          named.elements.length > 0 &&
          named.elements.every((x) => x.isTypeOnly));
      add(node.moduleSpecifier, Boolean(typeOnly));
    } else if (ts.isExportDeclaration(node)) {
      const typeOnly =
        node.isTypeOnly ||
        (node.exportClause &&
          ts.isNamedExports(node.exportClause) &&
          node.exportClause.elements.length > 0 &&
          node.exportClause.elements.every((x) => x.isTypeOnly));
      add(node.moduleSpecifier, Boolean(typeOnly));
    } else if (ts.isImportTypeNode(node) && ts.isLiteralTypeNode(node.argument)) {
      add(node.argument.literal, true);
    } else if (ts.isImportEqualsDeclaration(node) && ts.isExternalModuleReference(node.moduleReference)) {
      add(node.moduleReference.expression, node.isTypeOnly);
    } else if (
      ts.isCallExpression(node) &&
      (node.expression.kind === ts.SyntaxKind.ImportKeyword ||
        (ts.isIdentifier(node.expression) && node.expression.text === "require"))
    ) {
      add(node.arguments[0]);
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  return result;
}

const frontOf = (file) => fronts.find((name) => file.startsWith("apps/" + name + "/"));
const isCore = (file) => file.startsWith("apps/core-api/");
const isDb = (file) => file.startsWith("db/");
const isServer = (file) =>
  isCore(file) || isDb(file) || file.startsWith("worker/") || file.startsWith("app/api/") || file === "app/session.ts";
const isUI = (file) => !!frontOf(file) || file.startsWith("packages/ui/") || file.startsWith("packages/api-client/");
const isFramework = (specifier) => /^(?:react(?:-dom)?|next|vinext|drizzle-orm)(?:\/|$)/.test(specifier);
function check(from, to, specifier) {
  let reason;
  const front = frontOf(from);
  if ((front || from.startsWith("packages/")) && isServer(to)) reason = "UI/shared package cannot depend on server";
  if (front && frontOf(to) && front !== frontOf(to)) reason = "cross-front dependency";
  if (from.startsWith("packages/") && frontOf(to)) reason = "shared code cannot depend on frontend";
  if (from.startsWith("packages/contracts/") && (isUI(to) || isFramework(specifier)))
    reason = "contracts must stay framework-independent";
  if (isCore(from) && isUI(to)) reason = "core cannot depend on UI";
  if (
    from.startsWith("apps/core-api/domain/") &&
    (isDb(to) || isFramework(specifier) || (isCore(to) && !to.startsWith("apps/core-api/domain/")))
  )
    reason = "domain depends outward";
  if (
    from.startsWith("apps/core-api/application/") &&
    (isDb(to) ||
      isFramework(specifier) ||
      to.startsWith("apps/core-api/infrastructure/") ||
      to.startsWith("apps/core-api/presentation/"))
  )
    reason = "application depends outward";
  if (reason) throw new Error(reason + ": " + from + " -> " + specifier);
}

for (const file of files) {
  const ast = ts.createSourceFile(file, fs.readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const links = [];
  for (const { specifier, typeOnly } of edges(ast)) {
    const resolved = ts.resolveModuleName(specifier, path.resolve(file), options, ts.sys).resolvedModule
      ?.resolvedFileName;
    const target = resolved
      ? rel(resolved)
      : specifier.startsWith("@/")
        ? specifier.slice(2)
        : specifier.startsWith(".")
          ? path.normalize(path.join(path.dirname(file), specifier))
          : specifier;
    check(file, target, specifier);
    // Type-only references cannot form runtime cycles; their layer direction is still checked.
    if (!typeOnly && fileSet.has(target)) links.push(target);
  }
  graph.set(file, links);
}
const visited = new Set(),
  active = [];
function visit(file) {
  if (active.includes(file))
    throw new Error("Circular runtime dependency: " + [...active.slice(active.indexOf(file)), file].join(" -> "));
  if (visited.has(file)) return;
  active.push(file);
  for (const dep of graph.get(file) ?? []) visit(dep);
  active.pop();
  visited.add(file);
}
files.forEach(visit);
console.log("Architecture boundaries and runtime cycles: OK (" + files.length + " source files)");
