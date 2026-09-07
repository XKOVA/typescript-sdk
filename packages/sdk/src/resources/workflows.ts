/**
 * Workflow helpers call resource methods and poll their results. Member
 * signing requires a separate authorization through `@xkova/sdk/member-bff`.
 */
import type { XKOVAClient, XKOVAMutationOptions } from '../client';
import type { Ok, ReqBody } from './base';

export interface PollOptions {
  /** Max poll attempts before giving up (default 30). */
  attempts?: number;
  /** Delay between attempts in ms (default 2000). */
  intervalMs?: number;
  /** Cancels polling and any pending interval. */
  signal?: AbortSignal;
}

const DEFAULT_POLL = { attempts: 30, intervalMs: 2000 } as const;

const SUCCESS = new Set(['confirmed', 'completed', 'settled', 'succeeded', 'deployed', 'active']);
const FAILURE = new Set(['failed', 'reverted', 'cancelled', 'canceled', 'expired', 'rejected']);

export class WorkflowClient {
  constructor(private readonly client: XKOVAClient) {}

  /**
   * Deploy a token and wait for on-chain confirmation.
   * The deploy poller auto-registers the token on the payment router.
   */
  async tokenDeploy(
    standard: 'erc20',
    body: ReqBody<'deployCustomerErc20'>,
    opts?: XKOVAMutationOptions & { poll?: PollOptions },
  ): Promise<Ok<'getCustomerToken'>>;
  async tokenDeploy(
    standard: 'erc721',
    body: ReqBody<'deployCustomerErc721'>,
    opts?: XKOVAMutationOptions & { poll?: PollOptions },
  ): Promise<Ok<'getCustomerToken'>>;
  async tokenDeploy(
    standard: 'erc1155',
    body: ReqBody<'deployCustomerErc1155'>,
    opts?: XKOVAMutationOptions & { poll?: PollOptions },
  ): Promise<Ok<'getCustomerToken'>>;
  async tokenDeploy(
    standard: 'erc20' | 'erc721' | 'erc1155',
    body: unknown,
    opts: XKOVAMutationOptions & { poll?: PollOptions } = {},
  ): Promise<Ok<'getCustomerToken'>> {
    const t = this.client.tokenization;
    const deployed =
      standard === 'erc20'
        ? await t.deployErc20(body as ReqBody<'deployCustomerErc20'>, opts)
        : standard === 'erc721'
          ? await t.deployErc721(body as ReqBody<'deployCustomerErc721'>, opts)
          : await t.deployErc1155(body as ReqBody<'deployCustomerErc1155'>, opts);
    const tokenId = readString(deployed, 'customer_token_id');
    return pollEntity(() => t.retrieve(tokenId), pollOptions(opts.poll, opts.signal), 'token');
  }

  /** Mint to a holder and wait for confirmation. */
  async tokenMint(
    tokenId: string,
    body: ReqBody<'mintCustomerToken'>,
    opts: XKOVAMutationOptions & { poll?: PollOptions } = {},
  ): Promise<Ok<'getCustomerToken'>> {
    await this.client.tokenization.mint(tokenId, body, opts);
    return pollEntity(
      () => this.client.tokenization.retrieve(tokenId),
      pollOptions(opts.poll, opts.signal),
      'token',
    );
  }

  /**
   * Off-ramp: resolve the burn address and create the request. The member then
   * burns stablecoin to the returned address out-of-band; poll
   * `client.ramps.getOffRamp(id)` for settlement.
   */
  async offRampInitiate(
    chainRef: string,
    body: ReqBody<'createOffRampRequest'>,
    opts: XKOVAMutationOptions = {},
  ): Promise<{
    request: Ok<'createOffRampRequest'>;
    burnAddress: Ok<'getOffRampBurnAddress'>;
  }> {
    const burnAddress = await this.client.ramps.offRampBurnAddress({ chain_ref: chainRef });
    const request = await this.client.ramps.createOffRamp(body, opts);
    return { request, burnAddress };
  }
}

function pollOptions(poll: PollOptions | undefined, signal: AbortSignal | undefined): PollOptions {
  return { ...poll, ...(signal !== undefined && { signal }) };
}

function readString(obj: unknown, key: string): string {
  const v = (obj as Record<string, unknown> | null)?.[key];
  if (typeof v !== 'string' || v.length === 0) {
    throw new Error(`expected string field "${key}" on response`);
  }
  return v;
}

async function pollEntity<T>(
  fetchOne: () => Promise<T>,
  poll: PollOptions | undefined,
  label: string,
): Promise<T> {
  const { attempts, intervalMs, signal } = { ...DEFAULT_POLL, ...poll };
  let last: T | undefined;
  for (let i = 0; i < attempts; i++) {
    signal?.throwIfAborted();
    last = await fetchOne();
    const status = String((last as Record<string, unknown>)?.['status'] ?? '');
    if (SUCCESS.has(status)) return last;
    if (FAILURE.has(status)) {
      throw new Error(`${label} reached terminal failure status: ${status}`);
    }
    await sleep(intervalMs, signal);
  }
  throw new Error(
    `${label} did not reach a terminal status after ${attempts} attempts`,
  );
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const timer = setTimeout(resolve, ms);
    signal?.addEventListener(
      'abort',
      () => {
        clearTimeout(timer);
        reject(signal.reason);
      },
      { once: true },
    );
  });
}
