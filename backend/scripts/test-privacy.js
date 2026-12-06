// Offline check of pseudonymize() on a fictional private loan (fixtures/privacy/private-loan.md).
// Every personal value must be gone from the text the AI would receive, and each real value
// must get exactly one alias however it is written (the "two different accounts" bug).
import { readFileSync } from "node:fs";
import { getJurisdiction } from "../src/jurisdictions/index.js";
import { pseudonymize } from "../src/pseudonymize.js";

const text = readFileSync(new URL("../fixtures/privacy/private-loan.md", import.meta.url), "utf8");
const p = pseudonymize(text, getJurisdiction("hu").pii);
let fails = 0;
const check = (ok, label) => { console.log(`${ok ? "OK  " : "FAIL"} ${label}`); if (!ok) fails++; };

const secrets = [
  "Szabó Péter", "Kovács Anna", "Tóth Erzsébet", "Nagy Mária", "Kiss János", "Horváth Éva",
  "1975. április 3.", "1991.03.12.", "123456AB", "654321CD", "8312345670", "123 4567", "987-6543",
  "11773016", "1177 3016", "Piac utca", "Példa tér", "Bem tér",
];
for (const s of secrets) check(!p.text.includes(s), `hidden: ${s}`);

const count = (type) => p.summary.find((s) => s.type === type)?.count || 0;
// Borrower's account appears as 3x8 and 2x8 digits, the lender's as spaced and unspaced IBAN.
check(count("BANK_ACCOUNT") === 2, `2 distinct bank accounts (got ${count("BANK_ACCOUNT")})`);
check(count("PERSON") === 6, `6 people: 2 parties, 2 mothers, 2 witnesses (got ${count("PERSON")})`);
check(count("DATE_OF_BIRTH") === 2, `2 birth dates (got ${count("DATE_OF_BIRTH")})`);
check(count("PHONE") === 2, `2 phone numbers (got ${count("PHONE")})`);
const restored = p.restore(p.text);
check(["Kovács Anna", "Tóth Erzsébet"].every((s) => restored.includes(s)), "restore() puts real values back");
// The contract's legal content must survive for the analysis.
check(p.text.includes("Kölcsönadó") && p.text.includes("Debreceni Járásbíróság"), "roles and court name kept");

console.log(fails ? `\n${fails} check(s) failed` : "\nAll privacy checks passed");
process.exit(fails ? 1 : 0);
