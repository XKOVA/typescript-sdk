/**
 * API error codes can grow between SDK releases, so `code` remains a string.
 * Branch on it before narrowing `details` with a runtime guard. Retain the
 * correlation ID when reporting a failure to support.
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
