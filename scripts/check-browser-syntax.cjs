const fs = require("node:fs");
const vm = require("node:vm");
const html = fs.readFileSync("index.html", "utf8");
const scripts = [...html.matchAll(/<script\\b([^>]*)>([\\s\\S]*?)<\\/script>/gi)];
let checked = 0;
for (const match of scripts) {
  const attrs = match[1] || "";
  if (/type=["']application\\/(?:json|ld\\+json)["']/i.test(attrs)) continue;
  const source = match[2].trim();
  if (!source) continue;
  new vm.Script(source, { filename: "index.html:inline-script-" + (++checked) });
}
if (!checked) throw new Error("No inline JavaScript found in index.html");
console.log("Browser syntax checks passed for " + checked + " inline script(s).");
