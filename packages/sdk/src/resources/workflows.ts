/**
 * Workflow helpers call resource methods and poll their results. Member
 * signing requires a separate authorization through `@xkova/sdk/member-bff`.
 */
import type { XKOVAClient, XKOVAMutationOptions } from '../client';
import { XKOVAWorkflowError } from '../errors';
import { statusOutcome, type LifecycleName } from '../generated/lifecycles';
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

const OPERATION_LIFECYCLE = 'TokenizationOperationStatus' satisfies LifecycleName;
const TOKEN_LIFECYCLE = 'CustomerTokenStatus' satisfies LifecycleName;

/**
 * Decide one observation from the generated lifecycle metadata: success returns, an in-progress
 * value keeps polling, and every other value stops with a typed outcome. An unknown value is never
 * treated as success or failure; it stops so the caller observes the resource before acting.
 */
function observe(lifecycle: LifecycleName, status: string, subject: string): boolean {
  const outcome = statusOutcome(lifecycle, status);
  if (outcome === 'succeeded') return true;
  if (outcome === 'in_progress') return false;
  if (outcome === 'halted')
    throw new XKOVAWorkflowError(
      `${subject} reached a halted status that needs an outside action before it can progress: ${status}`,
      { outcome: 'halted', lifecycle, status },
    );
  throw new XKOVAWorkflowError(`${subject} reached a failed or unsupported status: ${status}`, {
    outcome: outcome === 'failed' ? 'failed' : 'unknown_status',
    lifecycle,
    status,
  });
}

export class WorkflowClient {
  constructor(private readonly client: XKOVAClient) {}

  /**
   * Submit deployment once and observe the exact customer token until active.
   * The returned operation ID is diagnostic; deployment operations are not
   * available through the operation read API.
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
    const poll = pollOptions(opts.poll, opts.signal);
    validatePoll(poll);
    if (!['erc20', 'erc721', 'erc1155'].includes(standard)) {
      throw new TypeError('Unsupported token standard');
    }
    poll.signal?.throwIfAborted();
    const mutation = { ...opts, ...(poll.signal !== undefined && { signal: poll.signal }) };
    const t = this.client.tokenization;
    const deployed =
      standard === 'erc20'
        ? await t.deployErc20(body as ReqBody<'deployCustomerErc20'>, mutation)
        : standard === 'erc721'
          ? await t.deployErc721(body as ReqBody<'deployCustomerErc721'>, mutation)
          : await t.deployErc1155(body as ReqBody<'deployCustomerErc1155'>, mutation);
    const tokenId = readString(deployed, 'customer_token_id');
    const operationId = readString(deployed, 'operation_id');
    return pollEntity(() => t.retrieve(tokenId, poll), poll, tokenId, operationId);
  }

  /** Submit once and observe the exact mint operation. Required human signing remains separate. */
  async tokenMint(
    tokenId: string,
    body: ReqBody<'mintCustomerToken'>,
    opts: XKOVAMutationOptions & { poll?: PollOptions } = {},
  ): Promise<Ok<'getCustomerToken'>> {
    const poll = pollOptions(opts.poll, opts.signal);
    validatePoll(poll);
    poll.signal?.throwIfAborted();
    const minted = await this.client.tokenization.mint(tokenId, body, {
      ...opts,
      ...(poll.signal !== undefined && { signal: poll.signal }),
    });
    const operationId = readString(minted, 'operation_id');
    await pollOperation(this.client, tokenId, operationId, 'mint', poll);
    poll.signal?.throwIfAborted();
    const token = await this.client.tokenization.retrieve(tokenId, poll);
    poll.signal?.throwIfAborted();
    if (readString(token, 'id') !== tokenId)
      throw new Error('API returned a different customer token');
    return token;
  }

  /**
   * Resolve the registered burn address and create the caller's burn-backed
   * request. This helper does not submit a transaction or establish settlement;
   * poll `client.ramps.getOffRamp(id)` for the resulting request's state.
   */
  async offRampInitiate(
    chainRef: string,
    body: ReqBody<'createOffRampRequest'>,
    opts: XKOVAMutationOptions = {},
  ): Promise<{
    request: Ok<'createOffRampRequest'>;
    burnAddress: Ok<'getOffRampBurnAddress'>;
  }> {
    opts.signal?.throwIfAborted();
    const burnAddress = await this.client.ramps.offRampBurnAddress({ chain_ref: chainRef }, opts);
    opts.signal?.throwIfAborted();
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

function validatePoll(poll: PollOptions): void {
  const { attempts, intervalMs } = { ...DEFAULT_POLL, ...poll };
  if (
    !Number.isSafeInteger(attempts) ||
    attempts < 1 ||
    !Number.isFinite(intervalMs) ||
    intervalMs < 0 ||
    intervalMs > 2_147_483_647
  ) {
    throw new TypeError('Polling requires positive attempts and a nonnegative interval');
  }
}

async function pollOperation(
  client: XKOVAClient,
  tokenId: string,
  operationId: string,
  kind: 'mint',
  poll: PollOptions,
): Promise<void> {
  const { attempts, intervalMs, signal } = { ...DEFAULT_POLL, ...poll };
  let status: string | null = null;
  for (let i = 0; i < attempts; i++) {
    signal?.throwIfAborted();
    const operation = await client.tokenization.getOperation(tokenId, operationId, poll);
    signal?.throwIfAborted();
    if (
      readString(operation, 'id') !== operationId ||
      readString(operation, 'customer_token_id') !== tokenId ||
      readString(operation, 'kind') !== kind
    ) {
      throw new Error('API returned a different tokenization operation');
    }
    status = readString(operation, 'status');
    if (observe(OPERATION_LIFECYCLE, status, `operation ${operationId}`)) return;
    if (i + 1 < attempts) await sleep(intervalMs, signal);
  }
  throw new XKOVAWorkflowError(
    `operation ${operationId} remains pending after ${attempts} attempts; observe it before submitting another mutation`,
    { outcome: 'pending', lifecycle: OPERATION_LIFECYCLE, status },
  );
}

async function pollEntity<T>(
  fetchOne: () => Promise<T>,
  poll: PollOptions | undefined,
  tokenId: string,
  operationId: string,
): Promise<T> {
  const { attempts, intervalMs, signal } = { ...DEFAULT_POLL, ...poll };
  let last: T | undefined;
  let status: string | null = null;
  for (let i = 0; i < attempts; i++) {
    signal?.throwIfAborted();
    last = await fetchOne();
    signal?.throwIfAborted();
    if (readString(last, 'id') !== tokenId)
      throw new Error(
        `API returned a different customer token for deployment operation ${operationId}`,
      );
    status = readString(last, 'status');
    if (
      observe(TOKEN_LIFECYCLE, status, `token ${tokenId} for deployment operation ${operationId}`)
    )
      return last;
    if (i + 1 < attempts) await sleep(intervalMs, signal);
  }
  throw new XKOVAWorkflowError(
    `token ${tokenId} for deployment operation ${operationId} remains pending after ${attempts} attempts; observe that customer token before submitting another mutation`,
    { outcome: 'pending', lifecycle: TOKEN_LIFECYCLE, status },
  );
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    const aborted = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', aborted);
      resolve();
    }, ms);
    signal?.addEventListener('abort', aborted, { once: true });
  });
}
