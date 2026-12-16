import {
  XKOVA_ERROR_CODES,
  XKOVA_ERROR_DETAIL_SCHEMAS,
  type HumanAuthorizationRequiredDetails,
  type StaffMpcProvisioningPendingDetails,
  type StepUpRequiredDetails,
  type TokenizationSafeNonceBlockedDetails,
  type WalletMonitoringNotReadyDetails,
  type XKOVAErrorCode,
  type XKOVAErrorDetailSchema,
  type XKOVAErrorDetailsByCode,
  type XKOVATypedErrorCode,
} from './generated/errors';

export {
  XKOVA_ERROR_CODES,
  type HumanAuthorizationRequiredDetails,
  type StaffMpcProvisioningPendingDetails,
  type StepUpRequiredDetails,
  type TokenizationSafeNonceBlockedDetails,
  type TreasuryTransferNonceBlockedDetails,
  type WalletMonitoringNotReadyDetails,
  type XKOVAErrorCode,
  type XKOVAErrorDetailsByCode,
  type XKOVATypedErrorCode,
} from './generated/errors';

/**
 * API error codes can grow between SDK releases, so `code` remains a string.
 * Narrow with `hasErrorCode` or a typed guard such as `isSafeNonceBlocked`,
 * which also checks the shape of `details` at runtime. Retain the correlation
 * ID when reporting a failure to support.
 */
export class XKOVAApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: Record<string, unknown> | undefined;
  readonly correlationId: string;
  readonly retryAfter: string | undefined;

  constructor(opts: {
    code: string;
    message: string;
    status: number;
    correlationId: string;
    details?: Record<string, unknown>;
    retryAfter?: string;
  }) {
    super(opts.message);
    this.name = 'XKOVAApiError';
    this.code = opts.code;
    this.status = opts.status;
    this.details = opts.details;
    this.correlationId = opts.correlationId;
    this.retryAfter = opts.retryAfter;
  }

  /**
   * Seconds to wait before retrying, from the `Retry-After` header (delay in
   * seconds or an HTTP date) or else `details.retry_after_seconds`. Undefined
   * when the response gave neither. This is guidance only; the SDK never
   * repeats a mutation on its own.
   */
  get retryAfterSeconds(): number | undefined {
    if (this.retryAfter !== undefined) {
      const value = this.retryAfter.trim();
      if (/^[0-9]+$/.test(value)) return Number(value);
      // Only an HTTP-date (IMF-fixdate, e.g. "Sat, 05 Dec 2026 20:30:00 GMT")
      // is read as a time. Date.parse is lenient: it accepts "-1" and other
      // malformed text as dates, which would turn a bad header into "retry now".
      const at = /^[A-Za-z]{3}, \d{2} [A-Za-z]{3} \d{4} \d{2}:\d{2}:\d{2} GMT$/.test(value)
        ? Date.parse(value)
        : Number.NaN;
      if (!Number.isNaN(at)) return Math.max(0, Math.ceil((at - Date.now()) / 1000));
    }
    const fromDetails = this.details?.['retry_after_seconds'];
    return typeof fromDetails === 'number' && Number.isFinite(fromDetails) && fromDetails >= 0
      ? fromDetails
      : undefined;
  }

  /**
   * Rejects malformed responses with a plain Error. A proxy error page has no
   * XKOVA error code, so callers must handle failures outside the API envelope.
   */
  static async fromResponse(res: Response): Promise<XKOVAApiError> {
    let body: unknown;
    try {
      body = await res.json();
    } catch {
      throw new Error(
        `XKOVAApiError.fromResponse: response body wasn't JSON (status ${res.status})`,
      );
    }
    if (!isErrorEnvelope(body)) {
      throw new Error(
        `XKOVAApiError.fromResponse: response body wasn't an XKOVA error envelope (status ${res.status})`,
      );
    }
    return new XKOVAApiError({
      code: body.code,
      message: body.message,
      status: res.status,
      correlationId: body.correlation_id,
      ...(res.headers.has('retry-after') && { retryAfter: res.headers.get('retry-after')! }),
      ...(body.details !== undefined && { details: body.details }),
    });
  }
}

/** Object-storage stage failure, separate from the API's error namespace. */
export class XKOVAUploadError extends Error {
  readonly stage = 'avatar.object-storage';
  constructor(
    message: string,
    readonly upstreamStatus?: number,
  ) {
    super(message);
    this.name = 'XKOVAUploadError';
  }
}

/**
 * A workflow helper stopped observing a resource without a success result.
 *
 * - `failed`: the resource reached a terminal value that is not success.
 * - `halted`: the resource reached a value it does not leave without an outside action, such as a
 *   staff review or recovery. Waiting longer does not change it.
 * - `unknown_status`: the API returned a value this SDK release does not know. It is not a failure
 *   or a completion; observe the resource again before acting.
 * - `pending`: the polling window ended while the resource was still in progress.
 *
 * In every case the mutation was submitted once and is not repeated.
 */
export class XKOVAWorkflowError extends Error {
  readonly outcome: 'failed' | 'halted' | 'unknown_status' | 'pending';
  /** The lifecycle the status belongs to, for example `CustomerTokenStatus`. */
  readonly lifecycle: string;
  /** The last observed status, or null when none was read. */
  readonly status: string | null;
  constructor(
    message: string,
    details: {
      outcome: XKOVAWorkflowError['outcome'];
      lifecycle: string;
      status: string | null;
    },
  ) {
    super(message);
    this.name = 'XKOVAWorkflowError';
    this.outcome = details.outcome;
    this.lifecycle = details.lifecycle;
    this.status = details.status;
  }
}

interface ErrorEnvelope {
  code: string;
  message: string;
  correlation_id: string;
  details?: Record<string, unknown>;
}

function isErrorEnvelope(v: unknown): v is ErrorEnvelope {
  if (typeof v !== 'object' || v === null) return false;
  const o = v as Record<string, unknown>;
  return (
    typeof o['code'] === 'string' &&
    typeof o['message'] === 'string' &&
    typeof o['correlation_id'] === 'string'
  );
}

// ---------------------------------------------------------------------------
// Typed error codes and details. The code list, the details types and their
// runtime schemas are generated from the reviewed customer error catalog
// (src/generated/errors.ts); nothing here restates a field list.
// ---------------------------------------------------------------------------

const KNOWN_ERROR_CODES: ReadonlySet<string> = new Set(XKOVA_ERROR_CODES);

/** True when `code` is a customer error code this SDK release knows. */
export function isXKOVAErrorCode(code: unknown): code is XKOVAErrorCode {
  return typeof code === 'string' && KNOWN_ERROR_CODES.has(code);
}

/** An `XKOVAApiError` whose `code` is one of `C`. */
export type XKOVAApiErrorWithCode<C extends XKOVAErrorCode> = XKOVAApiError & { readonly code: C };

/** An `XKOVAApiError` whose `code` is `C` and whose `details` match the published schema. */
export type XKOVAApiErrorWithDetails<C extends XKOVATypedErrorCode> = C extends XKOVATypedErrorCode
  ? XKOVAApiError & { readonly code: C; readonly details: XKOVAErrorDetailsByCode[C] }
  : never;

/**
 * True when `error` is an `XKOVAApiError` with the given code (or one of the
 * given codes). It narrows `code` only; use a typed guard to narrow `details`.
 */
export function hasErrorCode<C extends XKOVAErrorCode>(
  error: unknown,
  code: C | readonly C[],
): error is XKOVAApiErrorWithCode<C> {
  if (!(error instanceof XKOVAApiError)) return false;
  const codes: readonly string[] = typeof code === 'string' ? [code] : code;
  return codes.includes(error.code);
}

/**
 * True when `error` has one of the given codes and its `details` match that
 * code's published schema: required fields are present and every present
 * field has the documented type. Extra fields and unknown enum values are
 * accepted, because XKOVA may add them in a minor release.
 */
export function hasErrorDetails<C extends XKOVATypedErrorCode>(
  error: unknown,
  code: C | readonly C[],
): error is XKOVAApiErrorWithDetails<C> {
  if (!hasErrorCode(error, code)) return false;
  const schema = XKOVA_ERROR_DETAIL_SCHEMAS[error.code as XKOVATypedErrorCode];
  return error.details !== undefined && matchesDetailSchema(error.details, schema);
}

/**
 * The shared details of `tokenization_safe_nonce_blocked` and
 * `treasury_transfer_nonce_blocked`: one published schema covers both.
 */
export type SafeNonceBlockedDetails = TokenizationSafeNonceBlockedDetails;

/**
 * A build or transfer execution was refused because a lower Safe nonce cannot
 * be consumed yet. `details` names the blocking operations and transfers, the
 * nonces nothing holds, and the routes that cancel them.
 */
export function isSafeNonceBlocked(error: unknown): error is XKOVAApiError & {
  readonly code: 'tokenization_safe_nonce_blocked' | 'treasury_transfer_nonce_blocked';
  readonly details: SafeNonceBlockedDetails;
} {
  return hasErrorDetails(error, [
    'tokenization_safe_nonce_blocked',
    'treasury_transfer_nonce_blocked',
  ]);
}

/**
 * A protected action was frozen for review. Keep `details.authorization_token`
 * on the server, show `details.review`, and retry the same request with the
 * resulting grant.
 */
export function isHumanAuthorizationRequired(error: unknown): error is XKOVAApiError & {
  readonly code: 'human_authorization_required';
  readonly details: HumanAuthorizationRequiredDetails;
} {
  return hasErrorDetails(error, 'human_authorization_required');
}

/** The staff signing wallet is still being prepared; retry after `details.retry_after_seconds`. */
export function isStaffMpcProvisioningPending(error: unknown): error is XKOVAApiError & {
  readonly code: 'staff_mpc_provisioning_pending';
  readonly details: StaffMpcProvisioningPendingDetails;
} {
  return hasErrorDetails(error, 'staff_mpc_provisioning_pending');
}

/**
 * The wallet's transaction monitoring is not ready yet. Wait
 * `error.retryAfterSeconds` (the `Retry-After` header, equal to
 * `details.retry_after_seconds`) before retrying.
 */
export function isWalletMonitoringNotReady(error: unknown): error is XKOVAApiError & {
  readonly code: 'wallet_monitoring_not_ready';
  readonly details: WalletMonitoringNotReadyDetails;
} {
  return hasErrorDetails(error, 'wallet_monitoring_not_ready');
}

/**
 * A stronger or more recent proof is required. Every details field is
 * optional, and an API credential refusal carries no details.
 */
export function isStepUpRequired(error: unknown): error is XKOVAApiError & {
  readonly code: 'step_up_required';
  readonly details: StepUpRequiredDetails | undefined;
} {
  if (!hasErrorCode(error, 'step_up_required')) return false;
  return (
    error.details === undefined ||
    matchesDetailSchema(error.details, XKOVA_ERROR_DETAIL_SCHEMAS.step_up_required)
  );
}

function matchesType(value: unknown, type: string): boolean {
  switch (type) {
    case 'object':
      return typeof value === 'object' && value !== null && !Array.isArray(value);
    case 'array':
      return Array.isArray(value);
    case 'string':
      return typeof value === 'string';
    case 'integer':
      return Number.isInteger(value);
    case 'number':
      return typeof value === 'number' && Number.isFinite(value);
    case 'boolean':
      return typeof value === 'boolean';
    case 'null':
      return value === null;
    default:
      return false;
  }
}

function matchesDetailSchema(value: unknown, schema: XKOVAErrorDetailSchema): boolean {
  if (schema.type && !schema.type.some((type) => matchesType(value, type))) return false;
  if (Array.isArray(value)) {
    const items = schema.items;
    return items === undefined || value.every((item) => matchesDetailSchema(item, items));
  }
  if (typeof value !== 'object' || value === null) return true;
  const record = value as Record<string, unknown>;
  for (const name of schema.required ?? []) {
    if (record[name] === undefined) return false;
  }
  for (const [name, child] of Object.entries(schema.properties ?? {})) {
    if (record[name] !== undefined && !matchesDetailSchema(record[name], child)) return false;
  }
  return true;
}
