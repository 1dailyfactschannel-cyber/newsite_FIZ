import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const roots = ["app", "apps", "packages", "db", "worker", "lib"];
const walk = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const file = path.join(dir, entry.name);
    return entry.isDirectory()
      ? walk(file)
      : /\.(?:[cm]?ts|tsx|[cm]?js|jsx|css)$/.test(file) && !file.endsWith(".d.ts")
        ? [file]
        : [];
  });
const files = roots.filter((dir) => fs.existsSync(dir)).flatMap(walk);
const MAX_LINES = 500,
  TARGET_LINES = 300,
  MAX_BYTES = 40_000,
  MIN_DUPLICATE_TOKENS = 50;
const failures = [],
  warnings = [],
  bodies = new Map();
let longest = 0;
for (const file of files) {
  const source = fs.readFileSync(file, "utf8");
  const lines = source.trimEnd().split(/\r?\n/).length;
  longest = Math.max(longest, lines);
  if (lines > MAX_LINES) failures.push(file + " exceeds " + MAX_LINES + " lines (" + lines + ")");
  else if (lines > TARGET_LINES) warnings.push(file + " (" + lines + " lines)");
  if (Buffer.byteLength(source) > MAX_BYTES) failures.push(file + " exceeds " + MAX_BYTES + " bytes");
  if (file.endsWith(".css")) continue;
  const ast = ts.createSourceFile(file, source, ts.ScriptTarget.Latest, true);
  function visit(node) {
    if (node.kind === ts.SyntaxKind.AnyKeyword)
      failures.push(file + ":" + (ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1) + " explicit any");
    if (ts.isFunctionLike(node) && node.body && ts.isBlock(node.body)) {
      // Exact substantial function bodies only: comments/formatting do not hide copied logic.
      const scanner = ts.createScanner(ts.ScriptTarget.Latest, true, ts.LanguageVariant.JSX, node.body.getText(ast));
      const tokens = [];
      while (scanner.scan() !== ts.SyntaxKind.EndOfFileToken) tokens.push(scanner.getTokenText());
      if (tokens.length > MIN_DUPLICATE_TOKENS) {
        const key = JSON.stringify(tokens);
        const loc = file + ":" + (ast.getLineAndCharacterOfPosition(node.getStart(ast)).line + 1);
        bodies.set(key, [...(bodies.get(key) ?? []), loc]);
      }
    }
    ts.forEachChild(node, visit);
  }
  visit(ast);
  if (/@ts-(?:ignore|nocheck)\b/.test(source)) failures.push(file + " contains TypeScript suppression");
}
for (const locations of bodies.values())
  if (locations.length > 1) failures.push("Duplicate function body: " + locations.join(" / "));
if (warnings.length)
  console.log("Decomposition candidates (> " + TARGET_LINES + " lines):\n" + warnings.map((w) => "  " + w).join("\n"));
if (failures.length) {
  console.error(failures.join("\n"));
  process.exitCode = 1;
} else
  console.log(
    "Code quality: OK (" +
      files.length +
      " files; largest " +
      longest +
      " lines; no exact substantial duplicate function bodies)",
  );
