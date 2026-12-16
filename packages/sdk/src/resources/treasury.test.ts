import { describe, expect, it } from 'vitest';

import { XKOVAClient } from '../client';
import { XKOVAApiError } from '../errors';
import { isHeldApproval } from '../held-approval';
import type { components } from '../generated/types';

describe('customer treasury transport', () => {
  it('preserves explicit signer-removal acknowledgement and existing mutation options without choosing acknowledgement', async () => {
    const calls: Array<{ url: URL; init: RequestInit }> = [];
    const signal = new AbortController().signal;
    const retainedKey = crypto.randomUUID();
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_treasury',
      fetchImpl: async (input, init = {}) => {
        calls.push({ url: new URL(String(input)), init });
        return Response.json({
          status: 'pending_approval',
          pending_approval_request_id: 'apr_controlled',
        });
      },
    });
    const options = { idempotencyKey: retainedKey, signal };
    await client.treasury.deleteSigner('vault/one', 'staff/two', options);
    await client.treasury.deleteSigner('vault/one', 'staff/two', options, {
      acknowledged_unsafe: false,
    });
    await client.treasury.deleteSigner('vault/one', 'staff/two', options, {
      acknowledged_unsafe: true,
    });
    expect(calls.map((call) => call.url.searchParams.get('acknowledged_unsafe'))).toEqual([
      null,
      'false',
      'true',
    ]);
    for (const call of calls) {
      expect(call.url.pathname).toBe('/v1/treasury/wallets/vault%2Fone/signers/staff%2Ftwo');
      expect(call.init.method).toBe('DELETE');
      expect(call.init.body).toBeUndefined();
      expect(call.init.signal).toBe(signal);
      expect(new Headers(call.init.headers).get('idempotency-key')).toBe(retainedKey);
    }
  });
  it('retains pagination, query encoding and raw CSV responses', async () => {
    const calls: URL[] = [];
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_treasury',
      fetchImpl: async (input) => {
        const url = new URL(String(input));
        calls.push(url);
        return url.pathname.endsWith('.csv')
          ? new Response('id,amount\ntransfer-1,1\n', { headers: { 'content-type': 'text/csv' } })
          : Response.json({ data: [], has_more: false, next_cursor: null });
      },
    });
    await client.treasury.listTransfers('vault/one', { cursor: 'next+/=', limit: 5 });
    await client.treasury.listNftHoldings('vault/one', { cursor: 'nft+/=', limit: 2 });
    await client.treasury.walletTransactions('vault/one', { cursor: 'history+/=', limit: 3 });
    expect(calls[0]!.pathname).toBe('/v1/treasury/wallets/vault%2Fone/transfers');
    expect(calls[0]!.searchParams.get('cursor')).toBe('next+/=');
    expect(calls[0]!.searchParams.get('limit')).toBe('5');
    expect(calls[1]!.searchParams.get('cursor')).toBe('nft+/=');
    expect(calls[2]!.pathname).toBe('/v1/treasury/wallets/vault%2Fone/transactions');
    expect(calls[2]!.searchParams.get('cursor')).toBe('history+/=');
    expect(calls[2]!.searchParams.get('limit')).toBe('3');
    expect(await client.treasury.tax1099Csv({ year: 2026 })).toBe('id,amount\ntransfer-1,1\n');
  });

  it('preserves a governance hold without a second write or invented staff identity', async () => {
    const calls: RequestInit[] = [];
    const held = { status: 'pending_approval', pending_approval_request_id: 'apr_pending' };
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_treasury',
      fetchImpl: async (_input, init = {}) => {
        calls.push(init);
        return Response.json(held);
      },
    });
    const result = await client.treasury.createCounterparty(
      { display_name: 'Test counterparty' },
      { idempotencyKey: 'same-reviewed-counterparty' },
    );
    expect(isHeldApproval(result)).toBe(true);
    expect(calls).toHaveLength(1);
    expect(new Headers(calls[0]!.headers).get('idempotency-key')).toBe('same-reviewed-counterparty');
    for (const name of ['cookie', 'x-end-user-id', 'x-oidc-id-token', 'x-staff-id']) {
      expect(new Headers(calls[0]!.headers).has(name)).toBe(false);
    }
  });

  it('surfaces a real API denial without retrying the financial action', async () => {
    let attempts = 0;
    const client = XKOVAClient.forTenant({
      baseUrl: 'https://sandbox-api.xkova.com',
      apiKey: 'xkv_test_treasury',
      fetchImpl: async () => {
        attempts += 1;
        return Response.json(
          { code: 'treasury_role_denied', message: 'Treasury role required.', correlation_id: 'test' },
          { status: 403 },
        );
      },
    });
    await expect(client.treasury.executeTransfer('transfer-1')).rejects.toMatchObject({
      code: 'treasury_role_denied', status: 403,
    } satisfies Partial<XKOVAApiError>);
    expect(attempts).toBe(1);
  });
});

/** Compile-time regression: required filters cannot become default empty queries. */
function rejectIncompleteTreasuryQueries(client: XKOVAClient): void {
  // @ts-expect-error The catalog requires the selected chain.
  void client.treasury.listAssets();
  // @ts-expect-error A tax summary requires its reporting year.
  void client.treasury.tax1099Summary();
  // @ts-expect-error A CSV tax report requires its reporting year.
  void client.treasury.tax1099Csv();
  // @ts-expect-error Transaction exports require a bounded date range.
  void client.treasury.taxTransactionsCsv();
}
void rejectIncompleteTreasuryQueries;

/** Compile-time consumer regression: array callbacks infer transfer rows without casts. */
async function consumeTreasuryTransferPage(client: XKOVAClient): Promise<void> {
  const page = await client.treasury.listTransfers('vault-1');
  const transfer: components['schemas']['TreasuryTransfer'] | undefined = page.data.find(
    (row) => row.state === 'drafted',
  );
  const ids: string[] = page.data.map((row) => row.id);
  const cursor: string | null = page.next_cursor;
  const hasMore: boolean = page.has_more;
  const typedPage: components['schemas']['TreasuryTransferList'] = page;
  // @ts-expect-error Transfer rows do not have arbitrary fields.
  page.data.map((row) => row.not_a_transfer_field);
  // @ts-expect-error A transfer page always includes its typed data array.
  const missingData: components['schemas']['TreasuryTransferList'] = { next_cursor: null, has_more: false };
  void [transfer, ids, cursor, hasMore, typedPage, missingData];
}
void consumeTreasuryTransferPage;
