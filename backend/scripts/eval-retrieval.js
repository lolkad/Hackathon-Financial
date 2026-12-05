// Checks that retrieval finds the right law sections for typical loan-contract clauses.
//   node scripts/eval-retrieval.js [hu]
// Each case lists the sections a lawyer would cite; a case passes if any of them is retrieved.
// "rank" is where the first expected section comes for that clause alone; "pipeline" checks the
// full set of passages the analysis sends to the AI for the demo contract.
import { readFileSync } from "node:fs";
import { retrieve } from "../src/rag/index.js";
import { getJurisdiction } from "../src/jurisdictions/index.js";
import { retrieveForContract } from "../src/analyze.js";

const code = process.argv[2] || "hu";
const j = getJurisdiction(code);

const CASES = {
  hu: [
    { q: "A Hitelező havonta 2 490 Ft szerződéskezelési díjat számít fel, amelyet a havi törlesztőrészlet nem tartalmaz, és amely a THM számításánál nem került figyelembevételre.", expect: ["thm-3", "thm-4-p1", "fhtv-17/A"] },
    { q: "A kölcsön igénybevételének feltétele a Hitelező által kijelölt partner hitelfedezeti biztosításának megkötése, havi 3 900 Ft díj ellenében.", expect: ["thm-3"] },
    { q: "A Hitelező jogosult az ügyleti kamatot bármikor, egyoldalúan, indoklás nélkül megemelni. Az emelésről az Adóst a Hitelező a honlapján közzétett hirdetménnyel tájékoztatja.", expect: ["fhtv-17/B", "ptk-6:104-p1"] },
    { q: "Előtörlesztés esetén a Hitelező az előtörlesztett összeg 5 %-ának megfelelő előtörlesztési díjat számít fel, a hátralévő futamidőtől függetlenül.", expect: ["fhtv-24"] },
    { q: "Késedelmes fizetés esetén az Adós a késedelmes összeg után évi 60 % késedelmi kamatot köteles fizetni, továbbá minden felszólító levélért 5 000 Ft díjat.", expect: ["fhtv-17/F"] },
    { q: "A Hitelező jogosult a szerződést azonnali hatállyal felmondani, ha az Adós bármely törlesztőrészlettel 3 napot meghaladó késedelembe esik. Felmondás esetén a teljes tartozás egy összegben esedékessé válik.", expect: ["ptk-6:387", "ptk-6:104-p1", "ptk-6:104-p2"] },
    { q: "Az Adós a szerződés aláírásától számított 3 napon belül indoklás nélkül elállhat a szerződéstől.", expect: ["fhtv-21"] },
    { q: "Az Adós a kölcsön biztosítékaként hozzájárul, hogy a Hitelező a munkabéréből közvetlenül, előzetes értesítés nélkül levonást kezdeményezzen.", expect: ["ptk-6:102", "ptk-6:104-p1", "ptk-6:104-p2"] },
    { q: "Az Adós kijelenti, hogy az Általános Szerződési Feltételeket megismerte, azokat elfogadja. Az ÁSZF a Hitelező székhelyén tekinthető meg.", expect: ["ptk-6:78"] },
    { q: "Jogvita esetén a felek a Hitelező székhelye szerinti bíróság kizárólagos illetékességét kötik ki.", expect: ["ptk-6:104-p1", "ptk-6:104-p2"] },
    { q: "Teljes hiteldíj mutató (THM): 39,9 %", expect: ["fhtv-17/A"] },
    { q: "A Hitelező a panaszra 60 napon belül válaszol.", expect: ["hpt-288"] },
    { q: "Az ügyfél a Pénzügyi Békéltető Testülethez fordulhat.", expect: ["mnbtv-96", "mnbtv-97", "mnbtv-98", "mnbtv-99", "mnbtv-100", "mnbtv-101"] },
    { q: "Fizetési késedelem esetén a Hitelező az Adós adatait átadja a Központi Hitelinformációs Rendszernek.", expect: ["khr-11", "khr-12"] },
    { q: "A kölcsön visszafizetését kezes is biztosítja, aki készfizető kezesként felel.", expect: ["ptk-6:416", "ptk-6:419", "ptk-6:420"] },
    { q: "A kölcsönt jelzálogjog biztosítja az Adós lakóingatlanán.", expect: ["ptk-5:86", "ptk-5:87", "ptk-5:88"] },
  ],
}[code] || [];

let pass = 0;
const ranks = [];
for (const c of CASES) {
  const hits = retrieve(code, [c.q], { perQuery: 10, limit: 10 }).map((h) => h.id);
  const rank = hits.findIndex((id) => c.expect.includes(id)) + 1;
  if (rank && rank <= 5) pass++;
  ranks.push(rank || 99);
  console.log(`${rank && rank <= 5 ? "ok  " : "MISS"} rank ${rank || "-"}  ${c.q.slice(0, 60)}…  top: ${hits.slice(0, 4).join(", ")}`);
}
const mrr = ranks.reduce((s, r) => s + (r === 99 ? 0 : 1 / r), 0) / Math.max(1, ranks.length);
console.log(`\nclauses: ${pass}/${CASES.length} found in top 5, MRR ${mrr.toFixed(2)}`);

if (code === "hu") {
  const demo = readFileSync(new URL("../demo-hitelszerzodes.md", import.meta.url), "utf8");
  const got = new Set(retrieveForContract(demo, j).map((s) => s.id));
  const demoCases = CASES.slice(0, 10);
  const covered = demoCases.filter((c) => c.expect.some((id) => got.has(id))).length;
  console.log(`pipeline (demo contract): ${covered}/${demoCases.length} clauses have a relevant section among the ${got.size} passages sent to the AI`);
  console.log(`  passages: ${[...got].join(", ")}`);
}
