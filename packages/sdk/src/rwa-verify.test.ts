import { createHash } from 'node:crypto';
import { hashTypedData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { describe, expect, it } from 'vitest';

import { verifyConsistency, verifyInclusion, verifySth } from './rwa-verify';

// Fixed RFC-6962 vectors for a seven-leaf tree, with leaf i = utf8 "v<i>".
const GOLDEN = {
  root7: '793644bbfcbf5d6c40916b713e9347a6b02c24426070812167a35509eeef2c13',
  root4: 'fdce0f55e64c8f004a2b84a0511599eb26a6bbf649c9f729e68d3221d65a85d8',
  inclusion3: [
    '68d79a809706c5d382139a68f39ce2fd869804117fda4981154f93acd2176b76',
    '28e09b3457bc5d02b746c632e70b3044881fcf7cc85d53ec7d9e259c0b6263d7',
    'e9d7b2df2d0166a0aedecca02fc86a7b3c489f2a0f21d9ce642a44fa8850d11d',
  ],
  consistency4to7: ['e9d7b2df2d0166a0aedecca02fc86a7b3c489f2a0f21d9ce642a44fa8850d11d'],
};

// leaf i = utf8 "v<i>"; leafData passed to the verifier is that raw data as hex.
const leafHex = (i: number) => Buffer.from(`v${i}`).toString('hex');
const flip = (hex: string) => {
  const b = Buffer.from(hex, 'hex');
  b[0] = (b[0] ?? 0) ^ 0x01;
  return b.toString('hex');
};

describe('verifyInclusion (RFC-6962, golden vector)', () => {
  it('accepts the genuine inclusion proof for index 3 in the size-7 tree', () => {
    expect(
      verifyInclusion({
        leafData: leafHex(3),
        leafIndex: 3,
        treeSize: 7,
        proof: GOLDEN.inclusion3,
        root: GOLDEN.root7,
      }),
    ).toBe(true);
  });

  it('rejects a one-byte-flipped proof node', () => {
    const bad = [...GOLDEN.inclusion3];
    bad[0] = flip(bad[0]!);
    expect(
      verifyInclusion({ leafData: leafHex(3), leafIndex: 3, treeSize: 7, proof: bad, root: GOLDEN.root7 }),
    ).toBe(false);
  });

  it('rejects a flipped root, a wrong leaf, and a wrong index', () => {
    expect(
      verifyInclusion({ leafData: leafHex(3), leafIndex: 3, treeSize: 7, proof: GOLDEN.inclusion3, root: flip(GOLDEN.root7) }),
    ).toBe(false);
    expect(
      verifyInclusion({ leafData: leafHex(4), leafIndex: 3, treeSize: 7, proof: GOLDEN.inclusion3, root: GOLDEN.root7 }),
    ).toBe(false);
    expect(
      verifyInclusion({ leafData: leafHex(3), leafIndex: 2, treeSize: 7, proof: GOLDEN.inclusion3, root: GOLDEN.root7 }),
    ).toBe(false);
  });

  it('rejects out-of-range index', () => {
    expect(
      verifyInclusion({ leafData: leafHex(3), leafIndex: 7, treeSize: 7, proof: GOLDEN.inclusion3, root: GOLDEN.root7 }),
    ).toBe(false);
  });

  it.each([
    { leafData: '0', root: GOLDEN.root7, proof: GOLDEN.inclusion3 },
    { leafData: 'zz', root: GOLDEN.root7, proof: GOLDEN.inclusion3 },
    { leafData: leafHex(3), root: '00', proof: GOLDEN.inclusion3 },
    { leafData: leafHex(3), root: GOLDEN.root7, proof: ['gg', ...GOLDEN.inclusion3.slice(1)] },
    { leafData: leafHex(3), root: GOLDEN.root7, proof: ['00', ...GOLDEN.inclusion3.slice(1)] },
  ])('rejects malformed or truncated hex without throwing', ({ leafData, root, proof }) => {
    expect(verifyInclusion({ leafData, leafIndex: 3, treeSize: 7, proof, root })).toBe(false);
  });
});

describe('verifyConsistency (RFC-6962, golden vector)', () => {
  it('accepts the genuine 4 -> 7 consistency proof', () => {
    expect(
      verifyConsistency({
        first: 4,
        second: 7,
        proof: GOLDEN.consistency4to7,
        firstRoot: GOLDEN.root4,
        secondRoot: GOLDEN.root7,
      }),
    ).toBe(true);
  });

  it('rejects a tampered earlier root (append-only break)', () => {
    expect(
      verifyConsistency({
        first: 4,
        second: 7,
        proof: GOLDEN.consistency4to7,
        firstRoot: flip(GOLDEN.root4),
        secondRoot: GOLDEN.root7,
      }),
    ).toBe(false);
  });

  it('rejects a tampered later root + a tampered proof node', () => {
    expect(
      verifyConsistency({ first: 4, second: 7, proof: GOLDEN.consistency4to7, firstRoot: GOLDEN.root4, secondRoot: flip(GOLDEN.root7) }),
    ).toBe(false);
    const badProof = [flip(GOLDEN.consistency4to7[0]!)];
    expect(
      verifyConsistency({ first: 4, second: 7, proof: badProof, firstRoot: GOLDEN.root4, secondRoot: GOLDEN.root7 }),
    ).toBe(false);
  });

  it('first === second with empty proof verifies iff the roots match', () => {
    expect(
      verifyConsistency({ first: 7, second: 7, proof: [], firstRoot: GOLDEN.root7, secondRoot: GOLDEN.root7 }),
    ).toBe(true);
    expect(
      verifyConsistency({ first: 7, second: 7, proof: [], firstRoot: GOLDEN.root7, secondRoot: GOLDEN.root4 }),
    ).toBe(false);
  });

  it.each([
    { firstRoot: '0', secondRoot: GOLDEN.root7, proof: GOLDEN.consistency4to7 },
    { firstRoot: GOLDEN.root4, secondRoot: 'xy', proof: GOLDEN.consistency4to7 },
    { firstRoot: GOLDEN.root4, secondRoot: GOLDEN.root7, proof: ['00'] },
  ])('rejects malformed or truncated roots and proof nodes', ({ firstRoot, secondRoot, proof }) => {
    expect(verifyConsistency({ first: 4, second: 7, proof, firstRoot, secondRoot })).toBe(false);
  });

  // Compute the four-leaf root independently to catch an incorrect fixture.
  it('the golden root4 is structurally the size-4 tree of v0..v3', () => {
    const H = (pfx: number, ...parts: Buffer[]) => {
      const h = createHash('sha256').update(Buffer.from([pfx]));
      for (const p of parts) h.update(p);
      return h.digest();
    };
    const L = (i: number) => H(0x00, Buffer.from(`v${i}`));
    const root4 = H(0x01, H(0x01, L(0), L(1)), H(0x01, L(2), L(3)));
    expect(root4.toString('hex')).toBe(GOLDEN.root4);
  });
});

describe('verifySth (EIP-712 TreeHead signature)', () => {
  // Deterministic test signer. The signer's TreeHead
  // golden digest (0xbc19…) is over (treeSize 7, root7, ts, chainId 43113).
  const ACCT = privateKeyToAccount(
    '0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80',
  );
  const STH = { treeSize: 7, rootHash: `0x${GOLDEN.root7}`, timestampMs: 1_700_000_000_000, chainId: 43113 };
  const digestOf = (s: typeof STH) =>
    hashTypedData({
      domain: { name: 'XKOVA TransparencyLog', version: '1', chainId: s.chainId, verifyingContract: '0x0000000000000000000000000000000000000000' },
      types: { TreeHead: [
        { name: 'treeSize', type: 'uint256' },
        { name: 'rootHash', type: 'bytes32' },
        { name: 'timestampMs', type: 'uint256' },
      ] },
      primaryType: 'TreeHead',
      message: { treeSize: BigInt(s.treeSize), rootHash: s.rootHash as `0x${string}`, timestampMs: BigInt(s.timestampMs) },
    });

  it('accepts an STH signed by the expected signer; the pinned digest matches the signer golden', async () => {
    expect(digestOf(STH)).toBe('0xbc199e5800920136a0a4d6432ae295be82a6fcd876f3d8083f8cd14d2848fc02');
    const signature = await ACCT.sign({ hash: digestOf(STH) });
    expect(await verifySth({ ...STH, signature, expectedSigner: ACCT.address })).toBe(true);
  });

  it('rejects an STH whose signature recovers to a different key', async () => {
    const signature = await ACCT.sign({ hash: digestOf(STH) });
    expect(
      await verifySth({ ...STH, signature, expectedSigner: '0x0000000000000000000000000000000000000001' }),
    ).toBe(false);
  });

  it('rejects a tampered root / treeSize (digest no longer recovers to the signer)', async () => {
    const signature = await ACCT.sign({ hash: digestOf(STH) });
    expect(
      await verifySth({ ...STH, rootHash: `0x${GOLDEN.root4}`, signature, expectedSigner: ACCT.address }),
    ).toBe(false);
    expect(await verifySth({ ...STH, treeSize: 8, signature, expectedSigner: ACCT.address })).toBe(false);
  });

  it('returns false (not throws) on a malformed signature', async () => {
    expect(await verifySth({ ...STH, signature: '0xdeadbeef', expectedSigner: ACCT.address })).toBe(false);
  });
});
