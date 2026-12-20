// Resolve the web SDK config from the signed-in Firebase CLI, never from a screenshot.
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
const output = execFileSync(
  process.execPath,
  [
    "node_modules/firebase-tools/lib/bin/firebase.js",
    "apps:sdkconfig",
    "WEB",
    "--project",
    "lootin-marketplace",
    "--non-interactive",
    "--json",
  ],
  { encoding: "utf8" },
);
const cfg = JSON.parse(output).result?.sdkConfig;
if (!cfg?.apiKey || cfg.projectId !== "lootin-marketplace")
  throw Error("Konfigurasi web Lootin tidak ditemukan.");
writeFileSync("public/firebase-config.json", JSON.stringify(cfg));
console.log("Konfigurasi web Lootin siap.");
