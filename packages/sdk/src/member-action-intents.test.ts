import { describe, it, expect, vi } from 'vitest';
import {
  XKOVAMemberActionIntents,
  type StoredXKOVAMemberActionIntent,
  type XKOVAMemberActionIntentStore,
  type XKOVAMemberIntentRequest,
} from './member-action-intents';
import type { XKOVAMemberResources } from './member-resources';

function referenceAt(time = Date.now()): string {
  const bytes = Buffer.alloc(32, 42);
  bytes.writeUIntBE(time, 0, 6);
  return bytes.toString('base64url');
}

function fixture() {
  const records = new Map<string, StoredXKOVAMemberActionIntent>();
  let tail = Promise.resolve();
  let loseWrite = false;
  const store: XKOVAMemberActionIntentStore = {
    put: async (key, row) => {
      if (records.has(key)) throw new Error('duplicate');
      records.set(key, row);
    },
    get: async (key) => records.get(key) ?? null,
    replace: async (key, row) => {
      if (loseWrite) {
        loseWrite = false;
        throw new Error('lost store acknowledgement');
      }
      records.set(key, row);
    },
    runExclusive: async (_key, work) => {
      const previous = tail;
      let release!: () => void;
      tail = new Promise<void>((resolve) => {
        release = resolve;
      });
      await previous;
      try {
        return await work();
      } finally {
        release();
      }
    },
  };
  const binding = {
    clientFingerprint: 'fingerprint',
    sessionReference: 's'.repeat(43),
    accountHolderId: 'holder',
    applicationExpiresAt: Date.now() + 86_400_000,
  };
  const outputs = new Map<string, { id: string }>();
  const create = vi.fn(async (_body, options) => {
    let resource = outputs.get(options.idempotencyKey);
    if (!resource) {
      resource = { id: `pay_${outputs.size + 1}` };
      outputs.set(options.idempotencyKey, resource);
    }
    return resource;
  });
  const resources = { payments: { create } } as unknown as XKOVAMemberResources;
  const manager = new XKOVAMemberActionIntents(binding, store, resources);
  const input = {
    reference: referenceAt(),
    browserOrigin: 'https://app.example',
    reviewUri: 'https://app.example/withdraw',
    request: { operation: 'payment', body: { gross_amount: '5.00' } } as XKOVAMemberIntentRequest,
    review: { kind: 'withdraw', amount: '5.00' },
  };
  return {
    manager,
    records,
    store,
    binding,
    resources,
    input,
    create,
    outputs,
    loseNextWrite: () => {
      loseWrite = true;
    },
  };
}

describe('durable member action intents', () => {
  it.each(['localhost', '127.0.0.1'])('retains local review URLs on %s', async (host) => {
    const f = fixture();
    const browserOrigin = `http://${host}:3004`;
    const reviewUri = `${browserOrigin}/send?intent=${f.input.reference}`;
    const result = await f.manager.create({ ...f.input, browserOrigin, reviewUri });
    expect(result.reviewUri).toBe(reviewUri);
    expect(f.create).not.toHaveBeenCalled();
  });

  it.each(['http://localhost.example.test', 'http://127.0.0.1.example.test', 'http://192.168.1.1'])(
    'rejects remote HTTP reviews before storing them: %s',
    async (browserOrigin) => {
      const f = fixture();
      await expect(
        f.manager.create({ ...f.input, browserOrigin, reviewUri: `${browserOrigin}/send` }),
      ).rejects.toThrow('exact application origin');
      expect(f.records.size).toBe(0);
      expect(f.create).not.toHaveBeenCalled();
    },
  );

  it('saves a review without creating or signing and deduplicates repeated draft creation', async () => {
    const f = fixture();
    const draft = await f.manager.create(f.input);
    expect(await f.manager.create(f.input)).toEqual(draft);
    expect(f.create).not.toHaveBeenCalled();
    expect(draft.expiresAt).toBeLessThanOrEqual(Date.now() + 3_600_000);
    expect(draft.retainUntil).toBe(f.binding.applicationExpiresAt);
    expect(f.records.size).toBe(1);
  });

  it('serializes concurrent user initiations to one created resource', async () => {
    const f = fixture();
    await f.manager.create(f.input);
    const results = await Promise.all([
      f.manager.prepare(f.input.reference),
      f.manager.prepare(f.input.reference),
    ]);
    expect(results[0]!.prepared).toEqual(results[1]!.prepared);
    expect(f.create).toHaveBeenCalledTimes(1);
    expect(f.outputs.size).toBe(1);
  });

  it('reconciles an ambiguous resource/store acknowledgement with the exact body and same creation key', async () => {
    const f = fixture();
    await f.manager.create(f.input);
    f.loseNextWrite();
    await expect(f.manager.prepare(f.input.reference)).rejects.toThrow('lost store');
    expect((await f.manager.prepare(f.input.reference)).prepared.resourceId).toBe('pay_1');
    expect(f.create.mock.calls[0]).toEqual(f.create.mock.calls[1]);
    expect(f.outputs.size).toBe(1);
  });

  it('rejects changed payload before any resource call and preserves the original review', async () => {
    const f = fixture();
    await f.manager.create(f.input);
    await expect(
      f.manager.create({ ...f.input, review: { kind: 'withdraw', amount: '50.00' } }),
    ).rejects.toMatchObject({ code: 'action_intent_conflict', status: 409 });
    expect((await f.manager.read(f.input.reference)).review.amount).toBe('5.00');
    expect(f.create).not.toHaveBeenCalled();
  });

  it.each(['sessionReference', 'accountHolderId', 'clientFingerprint'] as const)(
    'denies another %s before disclosing review or creating a resource',
    async (field) => {
      const f = fixture();
      await f.manager.create(f.input);
      const other = new XKOVAMemberActionIntents(
        { ...f.binding, [field]: 'other' },
        f.store,
        f.resources,
      );
      await expect(other.read(f.input.reference)).rejects.toMatchObject({ status: 404 });
      await expect(other.prepare(f.input.reference)).rejects.toMatchObject({ status: 404 });
      await expect(other.create(f.input)).rejects.toMatchObject({ status: 404 });
      expect(f.create).not.toHaveBeenCalled();
    },
  );

  it('retains an expired reference and refuses to resurrect it as a new action', async () => {
    const f = fixture();
    await f.manager.create(f.input);
    const [key, value] = [...f.records.entries()][0]!;
    f.records.set(key, { ...value, expiresAt: Date.now() - 1 });
    await expect(f.manager.read(f.input.reference)).rejects.toMatchObject({ status: 410 });
    await expect(f.manager.prepare(f.input.reference)).rejects.toMatchObject({ status: 410 });
    await expect(f.manager.create(f.input)).rejects.toMatchObject({ status: 410 });
    expect(f.records.size).toBe(1);
    expect(f.create).not.toHaveBeenCalled();
  });

  it('rejects unsafe references, redirect origins, and non-JSON or excessive input', async () => {
    const f = fixture();
    await expect(f.manager.create({ ...f.input, reference: '../other' })).rejects.toMatchObject({
      code: 'action_intent_invalid',
      status: 422,
    });
    await expect(
      f.manager.create({ ...f.input, reviewUri: 'https://evil.example/withdraw' }),
    ).rejects.toThrow('exact application origin');
    await expect(
      f.manager.create({ ...f.input, review: { amount: 'x'.repeat(20_000) } }),
    ).rejects.toThrow('too large');
    expect(f.records.size).toBe(0);
  });

  it('refuses to recreate an old reference after complete store loss and bounds future clocks', async () => {
    const f = fixture();
    await f.manager.create(f.input);
    f.records.clear();
    await expect(
      f.manager.create({ ...f.input, reference: referenceAt(Date.now() - 86_400_000) }),
    ).rejects.toMatchObject({ code: 'action_intent_expired' });
    await expect(
      f.manager.create({ ...f.input, reference: referenceAt(Date.now() + 600_000) }),
    ).rejects.toMatchObject({ code: 'action_intent_invalid' });
    expect(f.records.size).toBe(0);
    expect(f.create).not.toHaveBeenCalled();
  });

  it('rejects cyclic and excessively deep payloads before storing or creating', async () => {
    const f = fixture();
    const cyclic: Record<string, unknown> = {};
    cyclic.self = cyclic;
    await expect(
      f.manager.create({ ...f.input, request: cyclic as unknown as XKOVAMemberIntentRequest }),
    ).rejects.toThrow('cycles');
    let deep: unknown = 'leaf';
    for (let index = 0; index < 40; index += 1) deep = { child: deep };
    await expect(
      f.manager.create({ ...f.input, request: deep as XKOVAMemberIntentRequest }),
    ).rejects.toThrow('deeply nested');
    expect(f.records.size).toBe(0);
  });
});
