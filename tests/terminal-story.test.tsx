import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

test("terminal benefits and onboarding use distinct layouts and preserve existing navigation", () => {
  const home = readFileSync("apps/website/home.tsx", "utf8");
  const story = readFileSync("apps/website/terminal-story.tsx", "utf8");
  const styles = readFileSync("apps/website/terminal-story.css", "utf8");
  assert.match(home, /<TerminalStory\s*\/>/);
  assert.match(story, /id="advantages"/);
  assert.match(story, /id="service"/);
  assert.match(story, /<ol className="terminal-steps" id="process">/);
  assert.match(story, /href="\/catalog\/pos3"/);
  assert.match(story, /href="#configure"/);
  assert.match(story, /href="\/lk"/);
  assert.match(styles, /grid-template-columns:\s*repeat\(4,\s*minmax\(0,\s*1fr\)\)/);
  assert.match(styles, /@media\s*\(max-width:\s*700px\)/);
});
