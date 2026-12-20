import { readFileSync, readdirSync } from "node:fs";
import assert from "node:assert/strict";
import { Script } from "node:vm";

// Vite compilation alone does not catch initialization cycles between SDK chunks.
const assets = new URL("../dist/assets/", import.meta.url);
const files = readdirSync(assets);
for (const name of ["firebase", "firestore", "react", "vendor"]) {
  const file = files.find((f) => f.startsWith(name + "-") && f.endsWith(".js"));
  assert.ok(file, "Modul tidak ditemukan: " + name);
  await import(new URL(file, assets).href);
}

const html = readFileSync(
  new URL("../standalone/index.html", import.meta.url),
  "utf8",
);
const script = html.match(/<script>([\s\S]+?)<\/script>/);
assert.ok(script, "Skrip vanilla tidak ditemukan");
new Script(script[1], { filename: "standalone/index.html" });
const hero = readFileSync(
  new URL("../public/hero.svg", import.meta.url),
).toString("base64");
assert.ok(
  html.includes("data:image/svg+xml;base64," + hero),
  "Ilustrasi vanilla belum diperbarui",
);
console.log("Modul produksi, sintaks vanilla, dan ilustrasi Lootin siap.");
