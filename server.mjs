// SplitOrbit server: tiny JSON API + static page. No database — splits are
// kept in data.json, payment truth always comes from Horizon.
import http from 'node:http';
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import * as StellarSdk from '@stellar/stellar-sdk';
import { splitShares, xlmToStroops, stroopsToXlm, memoFor, fundTestnetAccount, payShare, findSharePayment, explorerTx } from './lib.mjs';

const PORT = process.env.PORT || 8080;
const DATA = new URL('./data.json', import.meta.url);
const SECRETS = new URL('./.demo-secrets.json', import.meta.url); // testnet-only demo keys, gitignored

const load = (url, fallback) => existsSync(url) ? JSON.parse(readFileSync(url, 'utf8')) : fallback;
const save = (url, v) => writeFileSync(url, JSON.stringify(v, null, 2));
let splits = load(DATA, {});
let demoSecrets = load(SECRETS, {});

const json = (res, code, body) => { res.writeHead(code, { 'content-type': 'application/json' }); res.end(JSON.stringify(body)); };
const readBody = (req) => new Promise((resolve) => { let b = ''; req.on('data', (c) => b += c); req.on('end', () => resolve(b ? JSON.parse(b) : {})); });

function createSplit({ title, totalXlm, organizer, names }) {
  if (!StellarSdk.StrKey.isValidEd25519PublicKey(organizer)) throw new Error('invalid organizer address');
  if (!Array.isArray(names) || names.length < 1 || names.length > 50) throw new Error('1-50 participants');
  const id = randomBytes(4).toString('hex');
  const shares = splitShares(xlmToStroops(totalXlm), names.length);
  const split = {
    id, title: String(title || 'Group split').slice(0, 80), totalXlm: String(totalXlm),
    organizer, createdAt: new Date().toISOString(),
    participants: names.map((name, i) => ({
      name: String(name).slice(0, 40), shareStroops: shares[i],
      shareXlm: stroopsToXlm(shares[i]), memo: memoFor(id, i),
    })),
  };
  splits[id] = split; save(DATA, splits);
  return split;
}

async function statusOf(split) {
  const participants = [];
  for (const p of split.participants) {
    const payment = await findSharePayment({ organizer: split.organizer, memo: p.memo, minStroops: p.shareStroops });
    participants.push({ ...p, paid: !!payment, payment: payment && { ...payment, explorer: explorerTx(payment.hash) } });
  }
  const paidCount = participants.filter((p) => p.paid).length;
  return { ...split, participants, paidCount, settled: paidCount === participants.length };
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, 'http://localhost');
    if (req.method === 'GET' && url.pathname === '/') {
      res.writeHead(200, { 'content-type': 'text/html' });
      return res.end(readFileSync(new URL('./public/index.html', import.meta.url)));
    }
    if (req.method === 'POST' && url.pathname === '/api/split') {
      return json(res, 201, createSplit(await readBody(req)));
    }
    // One-click demo: fresh organizer + 3 friends, all friendbot-funded on
    // testnet, so judges can watch real payments settle in under a minute.
    if (req.method === 'POST' && url.pathname === '/api/demo') {
      const organizer = StellarSdk.Keypair.random();
      const friends = ['Ana', 'Bimo', 'Citra'].map((name) => ({ name, kp: StellarSdk.Keypair.random() }));
      await Promise.all([organizer, ...friends.map((f) => f.kp)].map((kp) => fundTestnetAccount(kp.publicKey())));
      const split = createSplit({ title: 'Dinner in Batu', totalXlm: '30', organizer: organizer.publicKey(), names: friends.map((f) => f.name) });
      demoSecrets[split.id] = friends.map((f) => f.kp.secret());
      save(SECRETS, demoSecrets);
      return json(res, 201, { ...split, demo: true, friendAddresses: friends.map((f) => f.kp.publicKey()) });
    }
    if (req.method === 'POST' && url.pathname === '/api/pay') {
      const { splitId, idx, secret } = await readBody(req);
      const split = splits[splitId];
      if (!split) return json(res, 404, { error: 'split not found' });
      const p = split.participants[idx];
      if (!p) return json(res, 404, { error: 'participant not found' });
      const key = secret || demoSecrets[splitId]?.[idx];
      if (!key) return json(res, 400, { error: 'provide a testnet secret key, or use the demo split' });
      const result = await payShare({ secret: key, destination: split.organizer, amountXlm: p.shareXlm, memo: p.memo });
      return json(res, 200, { ...result, explorer: explorerTx(result.hash) });
    }
    const m = url.pathname.match(/^\/api\/status\/([a-f0-9]+)$/);
    if (req.method === 'GET' && m) {
      const split = splits[m[1]];
      if (!split) return json(res, 404, { error: 'split not found' });
      return json(res, 200, await statusOf(split));
    }
    json(res, 404, { error: 'not found' });
  } catch (e) {
    json(res, 400, { error: e.response?.data?.extras?.result_codes?.operations?.join(',') || e.message });
  }
});

server.listen(PORT, () => console.log(`SplitOrbit on http://localhost:${PORT}`));
