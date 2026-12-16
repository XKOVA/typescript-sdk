import { describe, expect, it } from 'vitest';
import { XKOVAClient } from './client';

function setup(statuses: string[], override: Record<string, unknown> = {}) {
  const calls: Array<{ path: string; method: string }> = [];
  let reads = 0;
  const client = XKOVAClient.forTenant({
    baseUrl: 'https://sandbox-api.xkova.com',
    apiKey: 'fixture-key',
    fetchImpl: async (input, init = {}) => {
      const path = new URL(String(input)).pathname;
      calls.push({ path, method: init.method ?? 'GET' });
      if (init.method === 'POST')
        return Response.json({ operation_id: 'op-one', customer_token_id: 'token-one' });
      if (path.includes('/operations/'))
        return Response.json({
          id: 'op-one',
          customer_token_id: 'token-one',
          kind: 'mint',
          status: statuses[Math.min(reads++, statuses.length - 1)],
          ...override,
        });
      return Response.json({ id: 'token-one', status: 'active' });
    },
  });
  return { client, calls };
}

function deploymentSetup(
  statuses: string[],
  options: {
    tokenOverride?: Record<string, unknown>;
    createResponse?: Record<string, unknown>;
    onCreate?: () => void;
    onRead?: () => void;
    readResponse?: () => Response;
  } = {},
) {
  const calls: Array<{ path: string; method: string; idempotency: string | null }> = [];
  let reads = 0;
  const client = XKOVAClient.forTenant({
    baseUrl: 'https://sandbox-api.xkova.com',
    apiKey: 'fixture-key',
    fetchImpl: async (input, init = {}) => {
      const path = new URL(String(input)).pathname;
      calls.push({
        path,
        method: init.method ?? 'GET',
        idempotency: new Headers(init.headers).get('Idempotency-Key'),
      });
      if (init.method === 'POST') {
        options.onCreate?.();
        return Response.json(
          options.createResponse ?? { operation_id: 'op-one', customer_token_id: 'token-one' },
        );
      }
      if (path.includes('/operations/'))
        return Response.json(
          {
            code: 'not_found',
            message: 'Deployment operation is not readable',
            correlation_id: 'fixture',
          },
          { status: 404 },
        );
      expect(path).toBe('/v1/tokenization/tokens/token-one');
      options.onRead?.();
      return (
        options.readResponse?.() ??
        Response.json({
          id: 'token-one',
          status: statuses[Math.min(reads++, statuses.length - 1)],
          ...options.tokenOverride,
        })
      );
    },
  });
  return { client, calls };
}

describe('exact tokenization workflow completion', () => {
  it('rejects cancellation during the final mint token read without repeating the mutation', async () => {
    const cancellation = new AbortController();
    const methods: string[] = [];
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'fixture-key',
      fetchImpl: async (input, init = {}) => {
        methods.push(init.method ?? 'GET');
        if (init.method === 'POST')
          return Response.json({ operation_id: 'op-one', customer_token_id: 'token-one' });
        if (new URL(String(input)).pathname.includes('/operations/'))
          return Response.json({
            id: 'op-one',
            customer_token_id: 'token-one',
            kind: 'mint',
            status: 'confirmed',
          });
        cancellation.abort(new Error('Controlled final read cancellation'));
        return Response.json({ id: 'token-one', status: 'active' });
      },
    });
    await expect(
      client.workflows.tokenMint('token-one', {} as never, {
        idempotencyKey: 'one-cancelled-mint',
        signal: cancellation.signal,
        poll: { attempts: 1, intervalMs: 0 },
      }),
    ).rejects.toThrow('Controlled final read cancellation');
    expect(methods).toEqual(['POST', 'GET', 'GET']);
  });

  it('waits for the mint operation even when the token is already active', async () => {
    const { client, calls } = setup(['pending_sign', 'relayed', 'confirmed']);
    await expect(
      client.workflows.tokenMint('token-one', {} as never, {
        idempotencyKey: 'one-logical-mint',
        poll: { attempts: 3, intervalMs: 0 },
      }),
    ).resolves.toEqual({ id: 'token-one', status: 'active' });
    expect(calls.map((call) => call.method)).toEqual(['POST', 'GET', 'GET', 'GET', 'GET']);
    expect(calls.slice(1, -1).every((call) => call.path.endsWith('/operations/op-one'))).toBe(true);
  });

  it.each([
    ['reverted', 'failed'],
    ['failed', 'failed'],
    ['mined', 'unknown_status'],
    ['unrecognized_future_state', 'unknown_status'],
  ] as const)('does not report %s as completed or repeat the mutation', async (status, outcome) => {
    const { client, calls } = setup([status]);
    const pending = client.workflows.tokenMint('token-one', {} as never, {
      poll: { attempts: 3, intervalMs: 0 },
    });
    await expect(pending).rejects.toThrow('failed or unsupported');
    await expect(pending).rejects.toMatchObject({
      outcome,
      lifecycle: 'TokenizationOperationStatus',
      status,
    });
    expect(calls).toHaveLength(2);
    expect(calls.filter((call) => call.method === 'POST')).toHaveLength(1);
  });

  it.each([{ id: 'other' }, { customer_token_id: 'other' }, { kind: 'burn' }])(
    'rejects a different operation identity %j',
    async (override) => {
      const { client, calls } = setup(['confirmed'], override);
      await expect(
        client.workflows.tokenMint('token-one', {} as never, {
          poll: { attempts: 1, intervalMs: 0 },
        }),
      ).rejects.toThrow('different tokenization operation');
      expect(calls).toHaveLength(2);
    },
  );

  it('keeps exhaustion pending and never infers completion from the token row', async () => {
    const { client, calls } = setup(['relayed']);
    await expect(
      client.workflows.tokenMint('token-one', {} as never, {
        poll: { attempts: 2, intervalMs: 0 },
      }),
    ).rejects.toThrow('op-one remains pending');
    expect(calls).toHaveLength(3);
    expect(
      calls.every((call) => call.method === 'POST' || call.path.includes('/operations/')),
    ).toBe(true);
  });

  it('rejects invalid polling bounds and pre-cancellation before creating an operation', async () => {
    const { client, calls } = setup(['confirmed']);
    await expect(
      client.workflows.tokenMint('token-one', {} as never, { poll: { attempts: 0 } }),
    ).rejects.toThrow(TypeError);
    await expect(
      client.workflows.tokenMint('token-one', {} as never, { poll: { intervalMs: 2_147_483_648 } }),
    ).rejects.toThrow(TypeError);
    const controller = new AbortController();
    controller.abort();
    await expect(
      client.workflows.tokenMint('token-one', {} as never, { poll: { signal: controller.signal } }),
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it('cancels the off-ramp burn-address lookup before creating a request', async () => {
    const controller = new AbortController();
    let calls = 0;
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'fixture-key',
      fetchImpl: async (_input, init = {}) => {
        calls++;
        controller.abort();
        expect(init.signal?.aborted).toBe(true);
        return Response.json({ burn_address: 'fixture-address' });
      },
    });
    await expect(
      client.workflows.offRampInitiate('eip155:43113', {} as never, { signal: controller.signal }),
    ).rejects.toThrow();
    expect(calls).toBe(1);
  });

  it.each(['erc20', 'erc721', 'erc1155'] as const)(
    'observes the exact %s token while its deploy operation endpoint returns 404',
    async (standard) => {
      const { client, calls } = deploymentSetup(['pending_deploy', 'pending_deploy', 'active']);
      // Negative control models the API's deliberately hidden deployment operation.
      await expect(client.tokenization.getOperation('token-one', 'op-one')).rejects.toMatchObject({
        status: 404,
      });
      calls.length = 0;
      await expect(
        client.workflows.tokenDeploy(standard as 'erc20', {} as never, {
          idempotencyKey: 'logical-deployment',
          poll: { attempts: 3, intervalMs: 0 },
        }),
      ).resolves.toHaveProperty('id', 'token-one');
      expect(calls.map(({ path }) => path)).toEqual([
        `/v1/tokenization/${standard}`,
        '/v1/tokenization/tokens/token-one',
        '/v1/tokenization/tokens/token-one',
        '/v1/tokenization/tokens/token-one',
      ]);
      expect(calls.filter(({ method }) => method === 'POST')).toEqual([
        { path: `/v1/tokenization/${standard}`, method: 'POST', idempotency: 'logical-deployment' },
      ]);
    },
  );

  it.each([
    ['failed_terminal', 'failed'],
    ['deprecated', 'failed'],
    ['mined', 'unknown_status'],
    ['future_unknown', 'unknown_status'],
  ] as const)(
    'does not treat deployment status %s as active or recreate the token',
    async (status, outcome) => {
      const { client, calls } = deploymentSetup([status]);
      const pending = client.workflows.tokenDeploy('erc20', {} as never, {
        poll: { attempts: 3, intervalMs: 0 },
      });
      await expect(pending).rejects.toThrow(
        `deployment operation op-one reached a failed or unsupported status: ${status}`,
      );
      await expect(pending).rejects.toMatchObject({
        name: 'XKOVAWorkflowError',
        outcome,
        lifecycle: 'CustomerTokenStatus',
        status,
      });
      expect(calls.map(({ method }) => method)).toEqual(['POST', 'GET']);
      expect(calls.every(({ path }) => !path.includes('/operations/'))).toBe(true);
    },
  );

  // awaiting_admin_setup is reserved and not terminal: it waits for an outside admin action (halt).
  it.each(['failed_resumable', 'paused', 'awaiting_admin_setup'])(
    'ends the wait on halted deployment status %s instead of polling it',
    async (status) => {
      const { client, calls } = deploymentSetup([status]);
      await expect(
        client.workflows.tokenDeploy('erc20', {} as never, {
          poll: { attempts: 3, intervalMs: 0 },
        }),
      ).rejects.toMatchObject({
        name: 'XKOVAWorkflowError',
        outcome: 'halted',
        status,
        message: `token token-one for deployment operation op-one reached a halted status that needs an outside action before it can progress: ${status}`,
      });
      expect(calls.map(({ method }) => method)).toEqual(['POST', 'GET']);
    },
  );

  it('rejects a different customer token and retains the deployment operation identity', async () => {
    const { client, calls } = deploymentSetup(['active'], { tokenOverride: { id: 'other-token' } });
    await expect(client.workflows.tokenDeploy('erc20', {} as never)).rejects.toThrow(
      'different customer token for deployment operation op-one',
    );
    expect(calls.map(({ method }) => method)).toEqual(['POST', 'GET']);
  });

  it('retains exact deployment identities when its observation window is exhausted', async () => {
    const { client, calls } = deploymentSetup(['pending_deploy']);
    const pending = client.workflows.tokenDeploy('erc20', {} as never, {
      poll: { attempts: 2, intervalMs: 0 },
    });
    await expect(pending).rejects.toThrow(
      'token token-one for deployment operation op-one remains pending',
    );
    await expect(pending).rejects.toMatchObject({ outcome: 'pending', status: 'pending_deploy' });
    expect(calls.map(({ method }) => method)).toEqual(['POST', 'GET', 'GET']);
    expect(calls.every(({ path }) => !path.includes('/operations/'))).toBe(true);
  });

  it('rejects invalid polling and pre-cancellation without creating a deployment', async () => {
    const { client, calls } = deploymentSetup(['active']);
    await expect(
      client.workflows.tokenDeploy('erc20', {} as never, { poll: { attempts: 0 } }),
    ).rejects.toThrow(TypeError);
    await expect(
      client.workflows.tokenDeploy('erc20', {} as never, { poll: { intervalMs: 2_147_483_648 } }),
    ).rejects.toThrow(TypeError);
    const cancellation = new AbortController();
    cancellation.abort();
    await expect(
      client.workflows.tokenDeploy('erc20', {} as never, { signal: cancellation.signal }),
    ).rejects.toThrow();
    expect(calls).toHaveLength(0);
  });

  it.each(['create', 'read', 'interval'] as const)(
    'cancels deployment during %s without recreation',
    async (phase) => {
      const cancellation = new AbortController();
      let observed!: () => void;
      const firstRead = new Promise<void>((resolve) => {
        observed = resolve;
      });
      const { client, calls } = deploymentSetup(
        phase === 'read' ? ['active'] : ['pending_deploy'],
        {
          onCreate: () => {
            if (phase === 'create') cancellation.abort();
          },
          onRead: () => {
            observed();
            if (phase === 'read') cancellation.abort();
          },
        },
      );
      const pending = client.workflows.tokenDeploy('erc20', {} as never, {
        signal: cancellation.signal,
        poll: { attempts: 3, intervalMs: 30_000 },
      });
      if (phase === 'interval') {
        await firstRead;
        cancellation.abort();
      }
      await expect(pending).rejects.toThrow();
      expect(calls.map(({ method }) => method)).toEqual(
        phase === 'create' ? ['POST'] : ['POST', 'GET'],
      );
    },
  );

  it('does not recreate a deployment when the creation acknowledgement is lost', async () => {
    const { client, calls } = deploymentSetup(['active'], {
      onCreate: () => {
        throw new TypeError('Controlled lost response');
      },
    });
    await expect(client.workflows.tokenDeploy('erc20', {} as never)).rejects.toThrow(
      'Controlled lost response',
    );
    expect(calls.map(({ method }) => method)).toEqual(['POST']);
  });

  it.each([
    { operation_id: '', customer_token_id: 'token-one' },
    { operation_id: 'op-one', customer_token_id: '' },
  ])(
    'rejects a malformed deployment acknowledgement without another write: %j',
    async (createResponse) => {
      const { client, calls } = deploymentSetup(['active'], { createResponse });
      await expect(client.workflows.tokenDeploy('erc20', {} as never)).rejects.toThrow(
        'expected string field',
      );
      expect(calls.map(({ method }) => method)).toEqual(['POST']);
    },
  );

  it('propagates a deployment read failure without polling or creating again', async () => {
    const { client, calls } = deploymentSetup(['active'], {
      readResponse: () =>
        Response.json(
          { code: 'service_unavailable', message: 'Read unavailable', correlation_id: 'fixture' },
          { status: 503 },
        ),
    });
    await expect(client.workflows.tokenDeploy('erc20', {} as never)).rejects.toMatchObject({
      status: 503,
    });
    expect(calls.map(({ method }) => method)).toEqual(['POST', 'GET']);
  });
});
