export class MemberBffError extends Error {
  readonly status: number;
  readonly code: string | null;
  readonly correlationId: string | null;
  readonly retryAfter: string | null;
  readonly retryAfterSeconds: number | null;

  constructor(input: {
    message: string;
    status: number;
    code?: string | null;
    correlationId?: string | null;
    retryAfter?: string | null;
  }) {
    const value = input.retryAfter;
    const seconds =
      value && /^\d{1,10}$/.test(value)
        ? Number(value)
        : value && value.length < 65 && !/[\r\n]/u.test(value) && Number.isFinite(Date.parse(value))
          ? Math.max(0, Math.ceil((Date.parse(value) - Date.now()) / 1000))
          : null;
    super(
      input.status === 429 && seconds !== null
        ? `Too many requests. Try again in ${seconds < 60 ? `${seconds} seconds` : `${Math.ceil(seconds / 60)} minutes`}.`
        : input.message,
    );
    this.name = 'MemberBffError';
    this.status = input.status;
    this.code = input.code ?? null;
    this.correlationId = input.correlationId ?? null;
    this.retryAfter = seconds === null ? null : (value ?? null);
    this.retryAfterSeconds = seconds;
  }
}
