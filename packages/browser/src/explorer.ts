import { CHAIN_EXPLORERS } from './chain-explorers.generated';

/** Public display metadata only. Unknown networks render a plain transaction reference. */
export function transactionExplorerUrl(
  chainRef: string | null | undefined,
  transactionRef: string | null | undefined,
): string | null {
  if (
    !chainRef ||
    !/^[1-9][0-9]*$/.test(chainRef) ||
    !transactionRef ||
    !/^0x[0-9a-fA-F]{64}$/.test(transactionRef)
  )
    return null;
  const base = CHAIN_EXPLORERS[chainRef];
  return base ? `${base}/tx/${transactionRef}` : null;
}
