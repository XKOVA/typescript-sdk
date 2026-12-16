/**
 * Narrow a governance hold before reading a mutation's entity result.
 *
 * On a workspace with a seeded/configured governance requirement, a
 * create-shaped mutation (for example, `createTreasuryCounterparty` or
 * treasury signer changes) may not execute: it returns a `HeldApproval`
 * (`{ status: 'pending_approval', pending_approval_request_id }`) instead of
 * the entity. No entity is created. Independently eligible approvers complete
 * the required approval, then the same call is reissued through normal policy.
 *
 * Narrow BEFORE reading entity fields:
 *
 *   const res = await client.treasury.createCounterparty(body, opts);
 *   if (isHeldApproval(res)) {
 *     await waitForApproval(res.pending_approval_request_id); // your flow
 *     return client.treasury.createCounterparty(body, opts); // same request
 *   }
 *   res.id; // safely the entity now
 *
 * This helper grants no approval, signer authority or permission to retry a
 * changed request. Existing entity-shaped responses are not governance holds.
 */
import type { components } from './generated/types';

export type HeldApproval = components['schemas']['HeldApproval'];

/** True when a mutation response is a governance hold rather than the entity. */
export function isHeldApproval(res: unknown): res is HeldApproval {
  return (
    typeof res === 'object' &&
    res !== null &&
    (res as { status?: unknown }).status === 'pending_approval' &&
    typeof (res as { pending_approval_request_id?: unknown })
      .pending_approval_request_id === 'string'
  );
}

/**
 * Thrown by `assertNotHeld` when a mutation was governance-held. Carries the
 * approval request id so a script that does not implement the attest flow
 * fails loudly with the pointer a human needs.
 */
export class XKOVAHeldApprovalError extends Error {
  readonly pendingApprovalRequestId: string;

  constructor(held: HeldApproval, action?: string) {
    super(
      `${action ?? 'The mutation'} was held for governance approval ` +
        `(approval request ${held.pending_approval_request_id}). Attest the ` +
        `request, then re-issue the same call.`,
    );
    this.name = 'XKOVAHeldApprovalError';
    this.pendingApprovalRequestId = held.pending_approval_request_id;
  }
}

/**
 * Unwrap a `entity | HeldApproval` union for callers that treat a hold as
 * exceptional (scripts, one-shot provisioning). Returns the entity, or throws
 * `XKOVAHeldApprovalError` carrying the approval request id.
 */
export function assertNotHeld<T>(res: T | HeldApproval, action?: string): T {
  if (isHeldApproval(res)) throw new XKOVAHeldApprovalError(res, action);
  return res;
}
