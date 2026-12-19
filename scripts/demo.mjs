// End-to-end proof on Stellar testnet: fund organizer + 3 friends,
// each pays their share with a memo code, verify all three on-chain.
import * as StellarSdk from '@stellar/stellar-sdk';
import { splitShares, xlmToStroops, stroopsToXlm, memoFor, fundTestnetAccount, payShare, findSharePayment, explorerTx } from '../lib.mjs';

const organizer = StellarSdk.Keypair.random();
const friends = ['Ana', 'Bimo', 'Citra'].map((name) => ({ name, kp: StellarSdk.Keypair.random() }));
console.log('organizer', organizer.publicKey());
await Promise.all([organizer, ...friends.map((f) => f.kp)].map((kp) => fundTestnetAccount(kp.publicKey())));
console.log('funded via friendbot');

const splitId = 'demo' + Date.now().toString(16).slice(-4);
const shares = splitShares(xlmToStroops('30'), friends.length);
for (let i = 0; i < friends.length; i++) {
  const memo = memoFor(splitId, i);
  const { hash } = await payShare({
    secret: friends[i].kp.secret(), destination: organizer.publicKey(),
    amountXlm: stroopsToXlm(shares[i]), memo,
  });
  console.log(`${friends[i].name} paid ${stroopsToXlm(shares[i])} XLM memo=${memo} tx=${explorerTx(hash)}`);
  const found = await findSharePayment({ organizer: organizer.publicKey(), memo, minStroops: shares[i] });
  if (!found || found.hash !== hash) throw new Error(`verification failed for ${friends[i].name}`);
  console.log(`  verified on-chain ✓ from ${found.from}`);
}
console.log('SETTLED: all shares verified on Stellar testnet');
