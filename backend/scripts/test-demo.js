// Sends the demo contract to the running backend and prints a short summary.
import { readFileSync } from "node:fs";
const port = process.env.PORT || 3001;
const text = readFileSync(new URL("../demo-hitelszerzodes.md", import.meta.url), "utf8");
const res = await fetch(`http://localhost:${port}/api/analyze`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({ text }),
});
const body = await res.json();
if (!res.ok) { console.error(res.status, body); process.exit(1); }
const a = body.analysis;
console.log(`source=${a._source} risk=${a.overall_risk} risks=${a.risks.length}`);
for (const r of a.risks) {
  const found = text.includes(r.quote);
  console.log(`${found ? "OK  " : "MISS"} [${r.severity}] ${r.title} -> "${r.quote}"`);
}
console.log("privacy:", JSON.stringify(body.privacy.replaced));
const leaked = ["Kovács Anna", "8412345678", "Példa tér"].filter((v) => body.privacy.aiSawText.includes(v));
console.log(leaked.length ? `LEAK: ${leaked.join(", ")}` : "No personal data in the text sent to the AI");
const cited = a.risks.filter((r) => r.legal_basis?.length).length;
console.log(`legal basis: ${cited}/${a.risks.length} risks backed by verified law quotes; corpus=${body.meta?.corpus?.kind}; passages used=${body.meta?.sourcesUsed?.length}`);
