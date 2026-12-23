# FieldMerge

A public Studionet maintenance inbox. A volunteer can report a broken park lamp without knowing its ticket number. The contract, not the browser, selects the site's live tickets and appends the report to one unambiguous match or keeps it separate. This addresses duplicate triage, not proof that a lamp is physically broken.

[Application](https://klopp78.github.io/fieldmerge-genlayer/) · [Intelligent Contract](contracts/field_merge.py)

## Finalized Studionet demonstration

One operator, one site (elm-park-23), three synthetic reports, no transfers. Not organic usage.
Read the [merged report](https://klopp78.github.io/fieldmerge-genlayer/#cbc51ab254817fd824ea465f00d3b41ef3c0b23f71e1de6d3fa7646c2fedafdf) without a wallet.

- [Contract](https://explorer-studio.genlayer.com/address/0x8944a5B23cEfd85ae283B204761F00492153E867) and [deployment](https://explorer-studio.genlayer.com/tx/0x346738ed5d302107c3c84b7a997571e326e7edc1a7c271b8c807efb14cd6241a)
- [New lamp ticket](https://explorer-studio.genlayer.com/tx/0x627599f39a26826d5f67eabb894814277731ff5cd7ee4416ea3ad0b527dbf88a)
- [Same lamp and fault: merged](https://explorer-studio.genlayer.com/tx/0x78cb7eac9e447c4f5ea61c473ca7e3433f28511f54054dfdc90561ee4be775fe)
- [Distinct bench issue: new ticket](https://explorer-studio.genlayer.com/tx/0x45157611ee34488ca2c8f8d60d2f3c0e658cc7ada6a2dd4896bf7fd40092ef19)

After npm ci run `node verify.mjs` with Node 22. This checks the source (LF-normalized, trailing whitespace trimmed), finality, execution, sender-derived IDs, raw call arguments, zero report transfer amounts, candidate commitments, history links and separate ticket IDs against [the manifest](public/deployment.json). No signing wallet required. Expiry stops new merges but preserves history.

## Try a synthetic example

Use an unused lowercase site code (e.g. park- plus a random suffix). Connect OKX or an injected browser wallet on Studionet 61999. Transactions cost test fees only. Use **New report** three times for the same code, waiting for each finalized readback:

1. North gate: lamp 7 stays dark after dusk.
2. Light number seven at the north entrance no longer comes on at night.
3. South entrance: bench 24 has a split seat.

Expect a new ticket, a merged observation if asset and fault match, then a separate ticket. Model outputs may vary. Inspect each comparison, previous observation and ticket count. Only the opening wallet can close a ticket. Closing ends future matching, not a claim of verified repair. No private information: reports are public and permanent.

## Decision boundary

Candidate snapshots are immutable opening reports at that exact site, open for 24 hours from network time. The first report needs no model. For nonempty sets validators recompute all pairs and a canonical SHA-256 input commitment. A single SAME/SAME match without a competing plausible unknown appends to that ticket. Malformed results, unclear matches or multiple hits retain a separate review ticket; definite differences start a new ticket. Review tickets also remain searchable candidates. A consensus failure is not a successful filing.

The registry accepts self-reported text. It cannot identify a physical asset, authenticate location, ensure the truth of an observation, or prevent model manipulation. It does not use off-chain facts for dispatch or payment. Site codes are public, unowned and can be crowded out (six simultaneous tickets per code, 100 entries per ticket); use scoped pilot zones. A fresh nonce is a new observation, not a unique reporter. The UI reads 12 reports per page, stores pending transaction identifiers locally and checks finality, sender, destination and the nonce-derived report independently of concurrent filings.

## Reproduce

Node 22: npm ci, npm test, npm run build. Python 3.12 on Linux: pip install -r requirements-test.txt then GENVM_VERSION=v0.6.0-rc19 pytest tests -q and genvm-lint lint contracts/field_merge.py. Direct Mode mocks model responses, not storage or lifecycle actions. Deploy the contract without arguments and set public/deployment.json address before building. No wallet secrets belong in this repository.
