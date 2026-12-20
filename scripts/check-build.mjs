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
// Git can convert the SVG to CRLF on Windows without changing the embedded Base64.
// Ignore line-ending style and any final newline added by an editor.
const normalizeEol = (text) => text.replace(/\r\n?/g, "\n").replace(/\n+$/, "");
const hero = normalizeEol(
  readFileSync(new URL("../public/hero.svg", import.meta.url), "utf8"),
);
const embedded = html.matchAll(
  /data:image\/svg\+xml;base64,([A-Za-z0-9+/]+=*)/g,
);
assert.ok(
  Array.from(embedded).some(
    ([, data]) =>
      normalizeEol(Buffer.from(data, "base64").toString("utf8")) === hero,
  ),
  "Ilustrasi vanilla belum diperbarui",
);
console.log("Modul produksi, sintaks vanilla, dan ilustrasi Lootin siap.");
