# Dispute fixtures

Fictional bank replies to the complaint about the demo contract (`../../demo-hitelszerzodes.md`), for `npm run test:dispute`.
The disputed points are risks r1-r5 and r8 of `src/sample-response.json` (six ticked flags, as in the demo script).

| File | The lender... | Expected |
|---|---|---|
| `reply-accepting.txt` | accepts every point and recalculates the loan | review outcome `accepted`, next step `close` or `negotiate` |
| `reply-partial.txt` | cuts the prepayment fee to 1%, rejects the rest citing the ÁSZF | `partial`, next `pbt` / `mnb` / `new_complaint` |
| `reply-rejecting.txt` | rejects everything, ignores the withdrawal point, contains the customer's name and address | `rejected`, next `pbt` / `mnb`; withdrawal point not addressed; name and address aliased |

All names, addresses and numbers are made up.
