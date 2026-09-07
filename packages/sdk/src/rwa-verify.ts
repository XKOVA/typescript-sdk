/**
 * Verify RWA transparency proofs offline. Inclusion checks a metadata version
 * against a tree head; consistency checks that a later tree only appended data.
 * Verify the tree head's signature separately against a trusted signer address.
 *
 * RFC 6962 domain separation: leaf = SHA-256(0x00 || data),
 * node = SHA-256(0x01 || left || right).
 */
import { createHash } from 'node:crypto';

import { hashTypedData, recoverAddress } from 'viem';

const LEAF_PREFIX = Buffer.from([0x00]);
const NODE_PREFIX = Buffer.from([0x01]);

function hashLeaf(data: Buffer): Buffer {
  return createHash('sha256').update(LEAF_PREFIX).update(data).digest();
}

function hashNode(left: Buffer, right: Buffer): Buffer {
  return createHash('sha256').update(NODE_PREFIX).update(left).update(right).digest();
}

function fromHex(h: string, expectedBytes?: number): Buffer {
  const raw = h.startsWith('0x') ? h.slice(2) : h;
  if (!/^(?:[0-9a-fA-F]{2})*$/.test(raw)) {
    throw new Error('invalid hex');
  }
  const value = Buffer.from(raw, 'hex');
  if (expectedBytes !== undefined && value.length !== expectedBytes) {
    throw new Error(`expected ${expectedBytes} bytes`);
  }
  return value;
}

export interface VerifyInclusionInput {
  /** Raw leaf data as hex: the metadata version's `chain_leaf`. */
  readonly leafData: string;
  /** 0-based index of the leaf in the tree (its `version_seq`). */
  readonly leafIndex: number;
  /** Number of leaves in the tree the STH committed to (`tree_size`). */
  readonly treeSize: number;
  /** Audit path, leaf→root, as hex node hashes. */
  readonly proof: readonly string[];
  /** The signed tree head's `root_hash` (hex). */
  readonly root: string;
}

/**
 * Checks the leaf and audit path against the root using RFC 6962 section 2.1.1.
 * This does not authenticate the root; verify its signed tree head separately.
 */
export function verifyInclusion(input: VerifyInclusionInput): boolean {
  const { leafIndex, treeSize } = input;
  if (!Number.isInteger(leafIndex) || !Number.isInteger(treeSize)) return false;
  if (leafIndex < 0 || leafIndex >= treeSize) return false;

  try {
    let fn = leafIndex;
    let sn = treeSize - 1;
    let r = hashLeaf(fromHex(input.leafData));
    for (const pHex of input.proof) {
      if (sn === 0) return false;
      const p = fromHex(pHex, 32);
      if ((fn & 1) === 1 || fn === sn) {
        r = hashNode(p, r);
        if ((fn & 1) === 0) {
          do {
            fn >>= 1;
            sn >>= 1;
          } while ((fn & 1) === 0 && fn !== 0);
        }
      } else {
        r = hashNode(r, p);
      }
      fn >>= 1;
      sn >>= 1;
    }
    return sn === 0 && r.equals(fromHex(input.root, 32));
  } catch {
    return false;
  }
}

export interface VerifyConsistencyInput {
  /** Size of the earlier tree (the earlier STH's `tree_size`). */
  readonly first: number;
  /** Size of the later tree (the later STH's `tree_size`). */
  readonly second: number;
  /** Consistency proof, hex node hashes. */
  readonly proof: readonly string[];
  /** The earlier STH's `root_hash` (hex). */
  readonly firstRoot: string;
  /** The later STH's `root_hash` (hex). */
  readonly secondRoot: string;
}

/**
 * Checks that the earlier tree is a prefix of the later tree using RFC 6962
 * section 2.1.2. Retain an earlier trusted tree head to detect rewritten history.
 */
export function verifyConsistency(input: VerifyConsistencyInput): boolean {
  const { first, second } = input;
  if (!Number.isInteger(first) || !Number.isInteger(second)) return false;
  if (first < 1 || first > second) return false;
  try {
    const firstRoot = fromHex(input.firstRoot, 32);
    const secondRoot = fromHex(input.secondRoot, 32);
    if (first === second) return input.proof.length === 0 && firstRoot.equals(secondRoot);

    const isPow2 = (first & (first - 1)) === 0;
    const proof = (isPow2 ? [input.firstRoot, ...input.proof] : input.proof).map((hex) =>
      fromHex(hex, 32),
    );
    if (proof.length === 0) return false;

    let fn = first - 1;
    let sn = second - 1;
    while ((fn & 1) === 1) {
      fn >>= 1;
      sn >>= 1;
    }
    let fr = proof[0]!;
    let sr = proof[0]!;
    for (let i = 1; i < proof.length; i++) {
      const c = proof[i]!;
      if (sn === 0) return false;
      if ((fn & 1) === 1 || fn === sn) {
        fr = hashNode(c, fr);
        sr = hashNode(c, sr);
        if ((fn & 1) === 0) {
          do {
            fn >>= 1;
            sn >>= 1;
          } while ((fn & 1) === 0 && fn !== 0);
        }
      } else {
        sr = hashNode(sr, c);
      }
      fn >>= 1;
      sn >>= 1;
    }
    return sn === 0 && fr.equals(firstRoot) && sr.equals(secondRoot);
  } catch {
    return false;
  }
}

const TREE_HEAD_TYPES = {
  TreeHead: [
    { name: 'treeSize', type: 'uint256' },
    { name: 'rootHash', type: 'bytes32' },
    { name: 'timestampMs', type: 'uint256' },
  ],
} as const;

const TRANSPARENCY_LOG_VERIFYING_CONTRACT =
  '0x0000000000000000000000000000000000000000' as const;

export interface VerifyTreeHeadInput {
  readonly treeSize: number;
  /** The STH root hash (hex, 0x-prefixed 32 bytes). */
  readonly rootHash: string;
  readonly timestampMs: number;
  readonly chainId: number;
  /** The STH signature (hex). */
  readonly signature: string;
  /** The address the signature is expected to recover to (the trusted signer). */
  readonly expectedSigner: string;
}

/**
 * Checks the EIP-712 signature against `expectedSigner`. Obtain that address
 * from a trusted source, not from the proof being verified.
 */
export async function verifySth(input: VerifyTreeHeadInput): Promise<boolean> {
  try {
    const root = input.rootHash.startsWith('0x') ? input.rootHash : `0x${input.rootHash}`;
    const sig = input.signature.startsWith('0x') ? input.signature : `0x${input.signature}`;
    const digest = hashTypedData({
      domain: {
        name: 'XKOVA TransparencyLog',
        version: '1',
        chainId: input.chainId,
        verifyingContract: TRANSPARENCY_LOG_VERIFYING_CONTRACT,
      },
      types: TREE_HEAD_TYPES,
      primaryType: 'TreeHead',
      message: {
        treeSize: BigInt(input.treeSize),
        rootHash: root as `0x${string}`,
        timestampMs: BigInt(input.timestampMs),
      },
    });
    const recovered = await recoverAddress({ hash: digest, signature: sig as `0x${string}` });
    return recovered.toLowerCase() === input.expectedSigner.toLowerCase();
  } catch {
    return false;
  }
}
