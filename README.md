# SplitOrbit 🪐

**Group bills, settled on Stellar.** Split a bill with friends; everyone pays
their share as a real Stellar payment carrying a unique memo code, and
SplitOrbit verifies each payment on-chain via Horizon. No screenshots of
bank transfers, no "trust me, I paid" — the ledger is the receipt.

Built for **Stellar Hacks: Full Orbit** (Dec 2026).

![SplitOrbit](screenshot.png)

## Why Stellar

- Payments settle in ~5 seconds for a fraction of a cent, so splitting a
  $12 lunch three ways actually makes sense.
- Text memos give every share a unique, human-readable code
  (`SO-<split>-<n>`) that ties a payment to a person and a bill.
- Horizon makes verification trivial: the app never trusts local state,
  it re-reads payments from the network every time.

## How it works

1. Organizer creates a split: title, total in XLM, participant names.
   Shares are computed in stroops (1 XLM = 10⁷ stroops) so they always
   sum exactly to the total — remainder stroops go one each to the first
   participants.
2. Each participant gets an exact share amount and a memo code.
3. They pay from any Stellar wallet (or one click in the demo) to the
   organizer's address with that memo.
4. SplitOrbit polls Horizon for native payments to the organizer and
   matches memo + amount. A share only shows **paid** when the payment
   exists on-chain, with a link to the transaction on stellar.expert.
5. When every share is verified, the split is **Settled**.

## Run it

```bash
npm install
npm start          # http://localhost:8080
```

Then hit **One-click demo**: it creates a fresh organizer + 3 friends on
Stellar **testnet**, funds them via Friendbot, and lets you pay each share
and watch it verify on-chain. Zero cost, real transactions.

End-to-end proof without the UI:

```bash
npm run demo       # funds 4 accounts, pays 3 shares, verifies all on-chain
npm test           # split-math unit tests
```

## Live testnet evidence

A settled demo split (organizer
`GCQLM5PBN427QZ6EXRGY7BSOZHS7V34GGDOWVDU6MINX5OBA7LG2JWNB`, 30 XLM,
3 × 10 XLM shares):

- Ana: https://stellar.expert/explorer/testnet/tx/3b8fd23e45d76447ee368b60dc5b9e1916ed91b471cc9f37befb02cc51d4f70e
- Bimo: https://stellar.expert/explorer/testnet/tx/19ec1a53703c8babd99034c89552291172d2cba282c4009b349f846b7fcb4d59
- Citra: https://stellar.expert/explorer/testnet/tx/dcd079fc7ae610c7cce54b04998d1942125b41b21ae652c3a6d7bec3cd5b3525

## Architecture

- `lib.mjs` — split math (stroop-exact), payment submission with
  timeout-safe verification (hash is known pre-submission, so a slow
  network never causes a double payment), Horizon payment matching.
- `server.mjs` — tiny dependency-light JSON API + static page. Splits in
  `data.json`; demo testnet keys in `.demo-secrets.json` (gitignored).
- `public/index.html` — single-page UI with animated orbit canvas.
- `scripts/demo.mjs` — CLI end-to-end proof. `test/` — unit tests.

Configuration via env: `STELLAR_HORIZON_URL`,
`STELLAR_NETWORK_PASSPHRASE`, `PORT`. Pointing at mainnet is a config
change, not a rewrite (demo/Friendbot features are testnet-only).

## Roadmap

- SEP-7 payment links + QR per share
- Multi-asset splits (USDC) with path payments so friends pay in whatever
  they hold and the organizer receives one asset
- Soroban escrow mode: shares lock until everyone pays, then release —
  nobody fronts the bill alone

## License

MIT
