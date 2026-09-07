import type { operations } from '../generated/types';
import type { XKOVAClient, XKOVAMutationOptions, XKOVARequestControl } from '../client';

export type OpId = keyof operations;
type SuccessStatus = 200 | 201 | 202 | 203 | 204 | 205 | 206 | 207 | 208 | 226;
type ResponseBody<T> = T extends { content: infer Content }
  ? Content extends { 'application/json': infer Body }
    ? Body
    : Content extends { 'image/svg+xml': unknown }
      ? string
      : Content extends { 'text/csv': unknown }
        ? string
        : unknown
  : void;

export type Ok<Op extends OpId> = operations[Op] extends { responses: infer Responses }
  ? ResponseBody<Responses[keyof Responses & SuccessStatus]>
  : never;

export type ReqBody<Op extends OpId> = operations[Op] extends {
  requestBody: { content: { 'application/json': infer Body } };
}
  ? Body
  : operations[Op] extends { requestBody?: { content: { 'application/json': infer Body } } }
    ? Body
    : never;

export type Query<Op extends OpId> = operations[Op] extends { parameters: { query?: infer Params } }
  ? NonNullable<Params>
  : Record<string, never>;

type QueryRecord = Record<string, string | number | boolean | null | undefined | readonly string[]>;

export abstract class Resource {
  constructor(protected readonly client: XKOVAClient) {}

  protected getJson<Op extends OpId>(path: `/${string}`, query?: QueryRecord, control: XKOVARequestControl = {}, headers?: Record<string, string>): Promise<Ok<Op>> {
    return this.client.requestJson<Ok<Op>>({ method: 'GET', path, ...(query !== undefined && { query }), ...(headers !== undefined && { headers }), ...(control.signal !== undefined && { signal: control.signal }) });
  }

  protected getText<Op extends OpId>(path: `/${string}`, query?: QueryRecord, control: XKOVARequestControl = {}, accept = 'text/plain, */*'): Promise<Ok<Op>> {
    return this.client.requestText({ method: 'GET', path, accept, ...(query !== undefined && { query }), ...(control.signal !== undefined && { signal: control.signal }) }) as Promise<Ok<Op>>;
  }

  protected postJson<Op extends OpId, Body = ReqBody<Op>>(path: `/${string}`, body?: Body, opts: XKOVAMutationOptions = {}, query?: QueryRecord, headers?: Record<string, string>): Promise<Ok<Op>> {
    return this.client.requestJson<Ok<Op>, Body>({ method: 'POST', path, ...(body !== undefined && { body }), ...(query !== undefined && { query }), ...(headers !== undefined && { headers }), ...(opts.idempotencyKey !== undefined && { idempotencyKey: opts.idempotencyKey }), ...(opts.signal !== undefined && { signal: opts.signal }) });
  }

  protected putJson<Op extends OpId, Body = ReqBody<Op>>(path: `/${string}`, body: Body, opts: XKOVAMutationOptions = {}, query?: QueryRecord, headers?: Record<string, string>): Promise<Ok<Op>> {
    return this.client.requestJson<Ok<Op>, Body>({ method: 'PUT', path, body, ...(query !== undefined && { query }), ...(headers !== undefined && { headers }), ...(opts.idempotencyKey !== undefined && { idempotencyKey: opts.idempotencyKey }), ...(opts.signal !== undefined && { signal: opts.signal }) });
  }

  protected patchJson<Op extends OpId, Body = ReqBody<Op>>(path: `/${string}`, body: Body, opts: XKOVAMutationOptions = {}, query?: QueryRecord, headers?: Record<string, string>): Promise<Ok<Op>> {
    return this.client.requestJson<Ok<Op>, Body>({ method: 'PATCH', path, body, ...(query !== undefined && { query }), ...(headers !== undefined && { headers }), ...(opts.idempotencyKey !== undefined && { idempotencyKey: opts.idempotencyKey }), ...(opts.signal !== undefined && { signal: opts.signal }) });
  }

  protected deleteJson<Op extends OpId>(path: `/${string}`, opts: XKOVAMutationOptions = {}, query?: QueryRecord, headers?: Record<string, string>): Promise<Ok<Op>> {
    return this.client.requestJson<Ok<Op>>({ method: 'DELETE', path, ...(query !== undefined && { query }), ...(headers !== undefined && { headers }), ...(opts.idempotencyKey !== undefined && { idempotencyKey: opts.idempotencyKey }), ...(opts.signal !== undefined && { signal: opts.signal }) });
  }

  protected enc(value: string): string { return encodeURIComponent(value); }
}
