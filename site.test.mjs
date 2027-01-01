import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync, statSync} from "node:fs";

const here = (filename) => new URL(filename, import.meta.url);
const read = (filename) => readFileSync(here(filename), "utf-8");

test("public entry page loads its required local assets", () => {
  const page = read("index.html");
  for (const filename of ["favicon.svg", "style.css", "script.js"]) {
    assert.ok(statSync(here(filename)).isFile(), filename);
    assert.ok(page.includes(`"./${filename}"`), `Missing reference to ${filename}`);
  }
  assert.match(page, /<script\b[^>]*\btype="module"[^>]*\bsrc="\.\/script\.js"[^>]*>/);
});

test("browser modules reference the public calculation and storage code", () => {
  const script = read("script.js");
  for (const filename of ["engine.mjs", "history.mjs", "dashboard.mjs"]) {
    assert.ok(statSync(here(filename)).isFile(), filename);
    assert.ok(script.includes(`"./${filename}"`), `Missing import of ${filename}`);
  }
});
