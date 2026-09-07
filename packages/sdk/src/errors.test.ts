import { describe, expect, it } from 'vitest';

import { XKOVAApiError } from './errors';

describe('XKOVAApiError', () => {
  it('captures code, status, message, details, correlation id', () => {
    const err = new XKOVAApiError({
      code: 'validation_failed',
      message: 'amount is required',
      status: 422,
      correlationId: '00000000-0000-0000-0000-000000000abc',
      details: { field: 'amount' },
    });
    expect(err.name).toBe('XKOVAApiError');
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(XKOVAApiError);
    expect(err.code).toBe('validation_failed');
    expect(err.status).toBe(422);
    expect(err.message).toBe('amount is required');
    expect(err.details).toEqual({ field: 'amount' });
    expect(err.correlationId).toBe('00000000-0000-0000-0000-000000000abc');
  });

  it('details is undefined when omitted', () => {
    const err = new XKOVAApiError({
      code: 'unauthorized',
      message: 'no api key',
      status: 401,
      correlationId: 'abc',
    });
    expect(err.details).toBeUndefined();
  });

  it('fromResponse parses a well-formed XKOVA envelope', async () => {
    const res = new Response(
      JSON.stringify({
        code: 'idempotency_conflict',
        message: 'previously seen with a different body',
        correlation_id: 'corr-xyz',
        details: {
          first_seen_at: '2026-04-29T10:00:00Z',
          original_correlation_id: 'corr-orig',
        },
      }),
      { status: 409, headers: { 'content-type': 'application/json' } },
    );
    const err = await XKOVAApiError.fromResponse(res);
    expect(err.code).toBe('idempotency_conflict');
    expect(err.status).toBe(409);
    expect(err.correlationId).toBe('corr-xyz');
    expect(err.details).toMatchObject({
      first_seen_at: '2026-04-29T10:00:00Z',
    });
  });

  it('retains upstream Retry-After for BFFs and callers', async () => {
    const error = await XKOVAApiError.fromResponse(Response.json({
      code: 'service_unavailable', message: 'Temporarily unavailable', correlation_id: 'corr-retry',
    }, { status: 503, headers: { 'retry-after': '5' } }));
    expect(error.retryAfter).toBe('5');
  });

  it('fromResponse throws when body is not JSON', async () => {
    const res = new Response('<html>502 bad gateway</html>', {
      status: 502,
      headers: { 'content-type': 'text/html' },
    });
    await expect(XKOVAApiError.fromResponse(res)).rejects.toThrow(
      /wasn't JSON/,
    );
  });

  it('fromResponse throws when JSON is not an XKOVA envelope', async () => {
    const res = new Response(JSON.stringify({ unrelated: 'shape' }), {
      status: 500,
      headers: { 'content-type': 'application/json' },
    });
    await expect(XKOVAApiError.fromResponse(res)).rejects.toThrow(
      /wasn't an XKOVA error envelope/,
    );
  });
});
