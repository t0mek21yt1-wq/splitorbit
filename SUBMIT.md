# Bahan submit DoraHacks — Stellar Hacks: Full Orbit
Deadline: 29 Des 2026 20:00 UTC (30 Des 03:00 WIB). JANGAN submit final sebelum parent/user setuju.

## Judul proyek
SplitOrbit — group bills, settled on Stellar

## Deskripsi singkat (EN, siap tempel)
SplitOrbit splits a group bill and settles it on Stellar. The organizer
creates a split; each friend gets an exact share (computed in stroops so
shares sum perfectly) and a unique memo code. Friends pay from any Stellar
wallet, and SplitOrbit verifies every payment on-chain via Horizon — a
share only shows "paid" when the payment exists on the ledger, with a
stellar.expert link as the receipt. One-click demo creates funded testnet
accounts so judges can watch a full split settle in under a minute.

## Yang perlu diisi saat submit
- Repo publik GitHub (akun t0mek21yt1-wq): BELUM dipush — butuh login browser parent.
- Demo: jalankan `npm install && npm start`, buka localhost:8080, klik One-click demo.
  (Belum ada hosting publik; opsi: Cloudflare Pages/Workers tidak cocok untuk server Node ini,
  perlu host Node gratis atau cukup instruksi run lokal + bukti tx testnet.)
- Screenshot: screenshot.png di repo.
- Bukti testnet: 3 tx settled di README.

## Checklist syarat (dari halaman event)
- [x] Produk jalan (server + demo CLI terverifikasi 19 Des 2026)
- [x] Deploy testnet (tx nyata, lihat README)
- [x] README jelas + cara run
- [ ] Repo publik open-source (tunggu push)
- [ ] Submit DoraHacks sebelum 29 Des 20:00 UTC
