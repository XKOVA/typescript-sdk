import { describe, expect, it } from 'vitest';

import {
  assertNotHeld,
  isHeldApproval,
  XKOVAHeldApprovalError,
} from './held-approval';

const HELD = {
  status: 'pending_approval',
  pending_approval_request_id: 'apr_01J9X2QH8K3M4N5P6R7S8T9V0W',
};

describe('isHeldApproval', () => {
  it('narrows the HeldApproval arm of a create union', () => {
    expect(isHeldApproval(HELD)).toBe(true);
  });

  it('rejects entities (no pending_approval status)', () => {
    expect(isHeldApproval({ id: 'cpty_x', name: 'Acme' })).toBe(false);
  });

  it('rejects entities that CARRY a pending_approval_request_id but are not holds (the rotate echo)', () => {
    // A held mutation can echo the unchanged entity with the request id
    // set: it is an entity, not a HeldApproval; callers check the field.
    expect(
      isHeldApproval({
        id: 'key_x',
        status: 'active',
        pending_approval_request_id: HELD.pending_approval_request_id,
      }),
    ).toBe(false);
  });

  it('rejects primitives and null', () => {
    expect(isHeldApproval(null)).toBe(false);
    expect(isHeldApproval(undefined)).toBe(false);
    expect(isHeldApproval('pending_approval')).toBe(false);
  });

  it('rejects a pending_approval status with no request id (malformed)', () => {
    expect(isHeldApproval({ status: 'pending_approval' })).toBe(false);
  });
});

describe('assertNotHeld', () => {
  it('passes an entity through unchanged', () => {
    const entity = { id: 'cpty_x' };
    expect(assertNotHeld(entity)).toBe(entity);
  });

  it('throws XKOVAHeldApprovalError carrying the approval request id', () => {
    try {
      assertNotHeld(HELD as never, 'createTreasuryCounterparty');
      expect.unreachable('should have thrown');
    } catch (err) {
      expect(err).toBeInstanceOf(XKOVAHeldApprovalError);
      expect((err as XKOVAHeldApprovalError).pendingApprovalRequestId).toBe(
        HELD.pending_approval_request_id,
      );
      expect((err as Error).message).toContain('createTreasuryCounterparty');
      expect((err as Error).message).toContain(HELD.pending_approval_request_id);
    }
  });
});
