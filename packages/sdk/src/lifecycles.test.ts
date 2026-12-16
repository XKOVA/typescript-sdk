import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  isHalted,
  isKnownStatus,
  isProvisionalSuccess,
  isSuccess,
  isTerminal,
  LIFECYCLES,
  statusOutcome,
  statusPresentation,
} from './index';

describe('generated public lifecycle metadata', () => {
  it('carries only public fields', () => {
    for (const metadata of Object.values(LIFECYCLES)) {
      expect(Object.keys(metadata).sort()).toEqual(
        ['halted', 'presentation', 'states', 'success', 'terminal'].sort(),
      );
      for (const list of [metadata.terminal, metadata.success, metadata.halted])
        for (const state of list) expect(metadata.states).toContain(state);
    }
    const source = readFileSync(new URL('./generated/lifecycles.ts', import.meta.url), 'utf8');
    expect(source).not.toMatch(/\b(liveness|storage|preconditions|effects|owner|permission)\b\s*:/);
    expect(source).not.toMatch(/apps\/|packages\//);
  });
  it('ships the same module in the browser companion', () => {
    expect(readFileSync(new URL('./generated/lifecycles.ts', import.meta.url), 'utf8')).toBe(
      readFileSync(new URL('../../browser/src/lifecycles.generated.ts', import.meta.url), 'utf8'),
    );
  });
  it('never treats an unknown value as success or terminal', () => {
    expect(isKnownStatus('PaymentStatus', 'settling_v2')).toBe(false);
    expect(isTerminal('PaymentStatus', 'settling_v2')).toBe(false);
    expect(isSuccess('PaymentStatus', 'settling_v2')).toBe(false);
    expect(statusOutcome('PaymentStatus', 'settling_v2')).toBe('unknown');
    expect(statusPresentation('PaymentStatus', 'settling_v2')).toBeUndefined();
  });
  it('classifies known values from the declared lifecycle', () => {
    expect(statusOutcome('TokenizationOperationStatus', 'confirmed')).toBe('succeeded');
    expect(statusOutcome('TokenizationOperationStatus', 'reverted')).toBe('failed');
    expect(statusOutcome('TokenizationOperationStatus', 'relayed')).toBe('in_progress');
    expect(statusOutcome('CustomerTokenStatus', 'paused')).toBe('halted');
    expect(isHalted('CustomerTokenStatus', 'pending_deploy')).toBe(false);
    expect(isProvisionalSuccess('PaymentStatus', 'confirmed')).toBe(true);
    expect(isProvisionalSuccess('TreasuryTransferState', 'confirmed')).toBe(false);
    expect(statusPresentation('PaymentStatus', 'confirmed')).toMatchObject({
      label: 'Completed',
      tone: 'success',
    });
  });
  it('does not report a reserved value as terminal, and lists explicit halts', () => {
    // Reserved values were once marked terminal only to satisfy the declaration format; a waiter
    // then read a queued export or a distribution that was still being funded as failed.
    expect(statusOutcome('DataExportState', 'queued')).toBe('in_progress');
    expect(isTerminal('RwaDistributionState', 'funding')).toBe(false);
    expect(isTerminal('CertifiedFlowStatus', 'stale')).toBe(false);
    expect(statusOutcome('CustomerTokenStatus', 'awaiting_admin_setup')).toBe('halted');
    expect(statusOutcome('WalletMonitoringStatus', 'halted')).toBe('halted');
    expect(statusOutcome('WorkspaceStatus', 'archived')).toBe('halted');
    expect(statusOutcome('TenantStatus', 'read_only')).toBe('halted');
    expect(statusOutcome('VerificationGateStatus', 'rejected')).toBe('halted');
    expect(statusOutcome('VerificationGateStatus', 'not_required')).toBe('succeeded');
  });
});
