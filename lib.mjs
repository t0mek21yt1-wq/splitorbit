// SplitOrbit core: split math + Stellar testnet payments + on-chain verification.
import * as StellarSdk from '@stellar/stellar-sdk';

export const HORIZON_URL = process.env.STELLAR_HORIZON_URL || 'https://horizon-testnet.stellar.org';
export const NETWORK_PASSPHRASE = process.env.STELLAR_NETWORK_PASSPHRASE || StellarSdk.Networks.TESTNET;
export const horizon = new StellarSdk.Horizon.Server(HORIZON_URL);

// Split a total (in stroops, 1 XLM = 10^7) into n shares; remainder goes
// one stroop at a time to the first participants so shares sum exactly.
export function splitShares(totalStroops, n) {
  if (!Number.isInteger(n) || n < 1) throw new Error('need at least 1 participant');
  const total = BigInt(totalStroops);
  if (total <= 0n) throw new Error('total must be positive');
  const base = total / BigInt(n);
  const rem = Number(total % BigInt(n));
  return Array.from({ length: n }, (_, i) => (base + (i < rem ? 1n : 0n)).toString());
}

export const xlmToStroops = (xlm) => {
  const s = String(xlm).trim();
  if (!/^\d+(\.\d{1,7})?$/.test(s)) throw new Error('amount must be a number with up to 7 decimals');
  const [whole, frac = ''] = s.split('.');
  return (BigInt(whole) * 10_000_000n + BigInt(frac.padEnd(7, '0'))).toString();
};

export const stroopsToXlm = (stroops) => {
  const v = BigInt(stroops);
  const whole = v / 10_000_000n;
  const frac = (v % 10_000_000n).toString().padStart(7, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : whole.toString();
};

// Memo codes fit Stellar's 28-byte text memo and uniquely tag a share.
export const memoFor = (splitId, idx) => `SO-${splitId}-${idx}`.slice(0, 28);

export async function fundTestnetAccount(publicKey) {
  return horizon.friendbot(publicKey).call();
}

export async function payShare({ secret, destination, amountXlm, memo }) {
  const kp = StellarSdk.Keypair.fromSecret(secret);
  const account = await horizon.loadAccount(kp.publicKey());
  const tx = new StellarSdk.TransactionBuilder(account, {
    fee: StellarSdk.BASE_FEE,
    networkPassphrase: NETWORK_PASSPHRASE,
  })
    .addOperation(StellarSdk.Operation.payment({
      destination,
      asset: StellarSdk.Asset.native(),
      amount: amountXlm,
    }))
    .addMemo(StellarSdk.Memo.text(memo))
    .setTimeout(120)
    .build();
  tx.sign(kp);
  const hash = tx.hash().toString('hex');
  try {
    const res = await horizon.submitTransaction(tx);
    return { hash: res.hash, from: kp.publicKey() };
  } catch (e) {
    // A slow network can time out after the tx already landed. The hash is
    // known before submission, so poll for it instead of resubmitting
    // (resubmitting would risk a double payment on sequence reuse).
    if (e.response) throw e;
    for (let i = 0; i < 12; i++) {
      await new Promise((r) => setTimeout(r, 5000));
      try {
        const found = await horizon.transactions().transaction(hash).call();
        if (found.successful) return { hash, from: kp.publicKey() };
        throw new Error('transaction failed on-chain');
      } catch (err) { if (err.message === 'transaction failed on-chain') throw err; }
    }
    throw e;
  }
}

// Verify a share on-chain: a native payment to the organizer carrying the
// share's memo code and at least the share amount. Returns the payment
// record or null. This is the source of truth — local state never marks
// a share paid on its own.
export async function findSharePayment({ organizer, memo, minStroops }) {
  const page = await horizon.payments().forAccount(organizer).order('desc').limit(100).call();
  for (const p of page.records) {
    if (p.type !== 'payment' || p.asset_type !== 'native' || p.to !== organizer) continue;
    if (BigInt(xlmToStroops(p.amount)) < BigInt(minStroops)) continue;
    const tx = await horizon.transactions().transaction(p.transaction_hash).call();
    if (tx.memo_type === 'text' && tx.memo === memo) {
      return { hash: p.transaction_hash, from: p.from, amount: p.amount, createdAt: p.created_at };
    }
  }
  return null;
}

export const explorerTx = (hash) => `https://stellar.expert/explorer/testnet/tx/${hash}`;
export const explorerAccount = (addr) => `https://stellar.expert/explorer/testnet/account/${addr}`;
