import { createHash } from 'node:crypto';
import type { XKOVAMemberResources } from './member-resources';
import type { ReqBody } from './resources/base';

export type XKOVAMemberIntentRequest =
  | { readonly operation: 'payment'; readonly body: ReqBody<'createPayment'> }
  | { readonly operation: 'escrow'; readonly body: ReqBody<'createEscrow'> }
  | {
      readonly operation: 'payment_request_approve';
      readonly id: string;
      readonly senderWalletId: string;
      readonly accountHolderId: string;
    };

export interface XKOVAMemberPreparedAction {
  readonly resourceType: 'payment' | 'escrow';
  readonly resourceId: string;
  readonly action: 'sign' | 'create';
  readonly claimUrl?: string;
}

export interface StoredXKOVAMemberActionIntent {
  readonly clientFingerprint: string;
  readonly sessionReference: string;
  readonly accountHolderId: string;
  readonly inputDigest: string;
  readonly creationIdempotencyKey: string;
  readonly request: XKOVAMemberIntentRequest;
  /** Safe application-owned form values, not credentials or authority. */
  readonly review: Readonly<Record<string, string>>;
  readonly reviewUri: string;
  readonly expiresAt: number;
  /** Retain through the application session so an expired reference cannot create again. */
  readonly retainUntil: number;
  readonly prepared?: XKOVAMemberPreparedAction;
}

/** Encrypt at rest, serialize per reference across replicas, and retain until retainUntil. */
export interface XKOVAMemberActionIntentStore {
  put(reference: string, value: StoredXKOVAMemberActionIntent): Promise<void>;
  get(reference: string): Promise<StoredXKOVAMemberActionIntent | null>;
  replace(reference: string, value: StoredXKOVAMemberActionIntent): Promise<void>;
  runExclusive<T>(reference: string, work: () => Promise<T>): Promise<T>;
}

export class XKOVAMemberIntentError extends Error {
  constructor(
    readonly code:
      | 'action_intent_unavailable'
      | 'action_intent_conflict'
      | 'action_intent_expired'
      | 'action_intent_invalid',
    readonly status: 404 | 409 | 410 | 422,
  ) {
    super(
      code === 'action_intent_conflict'
        ? 'This action has different reviewed input. Start a new review.'
        : code === 'action_intent_expired'
          ? 'This review expired. Check activity before starting another action.'
          : code === 'action_intent_invalid'
            ? 'The action reference is invalid. Check your device clock and start a new review.'
            : 'This action review is unavailable.',
    );
    this.name = 'XKOVAMemberIntentError';
  }
}

/** Obtain from `resolveActionIntents` so reviews use the current session. */
export class XKOVAMemberActionIntents {
  constructor(
    private readonly binding: {
      clientFingerprint: string;
      sessionReference: string;
      accountHolderId: string;
      applicationExpiresAt: number;
    },
    private readonly store: XKOVAMemberActionIntentStore,
    private readonly resources: XKOVAMemberResources,
  ) {}

  async create(input: {
    reference: string;
    browserOrigin: string;
    reviewUri: string;
    request: XKOVAMemberIntentRequest;
    review: Readonly<Record<string, string>>;
  }): Promise<StoredXKOVAMemberActionIntent> {
    const key = intentKey(input.reference);
    const expiresAt = referenceExpiresAt(input.reference);
    const location = new URL(input.reviewUri);
    if (
      location.origin !== input.browserOrigin ||
      location.username ||
      location.password ||
      location.hash ||
      (location.protocol !== 'https:' &&
        !(location.protocol === 'http:' && location.hostname === 'localhost'))
    )
      throw new TypeError('Action review requires the exact application origin');
    const snapshot = JSON.parse(
      canonicalJson({
        request: input.request,
        review: input.review,
        reviewUri: location.toString(),
      }),
    ) as Pick<StoredXKOVAMemberActionIntent, 'request' | 'review' | 'reviewUri'>;
    if (
      Object.keys(snapshot.review).length > 20 ||
      Object.entries(snapshot.review).some(
        ([name, value]) =>
          !/^[a-z][a-z0-9_]{0,63}$/.test(name) || typeof value !== 'string' || value.length > 1024,
      )
    )
      throw new TypeError('Action review must contain bounded text fields');
    const inputDigest = digest(canonicalJson(snapshot));
    return this.store.runExclusive(key, async () => {
      const existing = await this.store.get(key);
      if (existing) {
        this.assertBound(existing);
        if (existing.inputDigest !== inputDigest)
          throw new XKOVAMemberIntentError('action_intent_conflict', 409);
        return existing;
      }
      const intent: StoredXKOVAMemberActionIntent = {
        ...snapshot,
        ...this.binding,
        inputDigest,
        creationIdempotencyKey: `member-intent-${digest(`${this.binding.clientFingerprint}:${this.binding.sessionReference}:${input.reference}`)}`,
        expiresAt: Math.min(expiresAt, this.binding.applicationExpiresAt),
        retainUntil: this.binding.applicationExpiresAt,
      };
      await this.store.put(key, intent);
      return intent;
    });
  }

  async read(reference: string): Promise<StoredXKOVAMemberActionIntent> {
    const value = await this.store.get(intentKey(reference));
    if (!value) throw new XKOVAMemberIntentError('action_intent_unavailable', 404);
    this.assertBound(value);
    return value;
  }

  /** Explicit user initiation only. No signing or execution, and no retry with a different key. */
  async prepare(
    reference: string,
  ): Promise<StoredXKOVAMemberActionIntent & { prepared: XKOVAMemberPreparedAction }> {
    return this.store.runExclusive(intentKey(reference), async () => {
      const value = await this.read(reference);
      if (value.prepared) return { ...value, prepared: value.prepared };
      const options = { idempotencyKey: value.creationIdempotencyKey };
      let prepared: XKOVAMemberPreparedAction;
      switch (value.request.operation) {
        case 'payment': {
          const resource = await this.resources.payments.create(value.request.body, options);
          prepared = { resourceType: 'payment', resourceId: resource.id, action: 'sign' };
          break;
        }
        case 'escrow': {
          const resource = await this.resources.escrows.create(value.request.body, options);
          prepared = {
            resourceType: 'escrow',
            resourceId: resource.escrow.id,
            action: 'create',
            claimUrl: resource.claim_url_short ?? resource.claim_url,
          };
          break;
        }
        case 'payment_request_approve': {
          const resource = await this.resources.paymentRequests.approve(
            value.request.id,
            {
              accountHolderId: value.request.accountHolderId,
              senderWalletId: value.request.senderWalletId,
            },
            options,
          );
          prepared = { resourceType: 'payment', resourceId: resource.id, action: 'sign' };
          break;
        }
      }
      const completed = { ...value, prepared };
      await this.store.replace(intentKey(reference), completed);
      return completed;
    });
  }

  private assertBound(value: StoredXKOVAMemberActionIntent): void {
    if (
      value.clientFingerprint !== this.binding.clientFingerprint ||
      value.sessionReference !== this.binding.sessionReference ||
      value.accountHolderId !== this.binding.accountHolderId
    )
      throw new XKOVAMemberIntentError('action_intent_unavailable', 404);
    if (value.expiresAt <= Date.now())
      throw new XKOVAMemberIntentError('action_intent_expired', 410);
  }
}

function intentKey(reference: string): string {
  if (!/^[A-Za-z0-9_-]{43}$/.test(reference))
    throw new XKOVAMemberIntentError('action_intent_invalid', 422);
  return digest(reference);
}
/**
 * A public review reference contains a six-byte creation time and 26 random bytes.
 * The time grants no authority. It caps replay to one hour, even after store loss,
 * strictly inside the API's 24-hour idempotency retention. Changing the time changes
 * the reference and is a new intent, never a retry of the old one.
 */
function referenceExpiresAt(reference: string): number {
  const bytes = Buffer.from(reference, 'base64url');
  if (bytes.length !== 32 || bytes.toString('base64url') !== reference)
    throw new XKOVAMemberIntentError('action_intent_invalid', 422);
  const createdAt = bytes.readUIntBE(0, 6);
  if (createdAt > Date.now() + 5 * 60_000)
    throw new XKOVAMemberIntentError('action_intent_invalid', 422);
  const expiresAt = createdAt + 60 * 60_000;
  if (expiresAt <= Date.now()) throw new XKOVAMemberIntentError('action_intent_expired', 410);
  return expiresAt;
}
function digest(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}
function canonicalJson(input: unknown): string {
  const ancestors = new Set<object>();
  let nodes = 0;
  const visit = (value: unknown, depth = 0): unknown => {
    if (++nodes > 4096 || depth > 32)
      throw new TypeError('Action intent input is too large or deeply nested');
    if (value === null || typeof value === 'boolean' || typeof value === 'string') return value;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
    if (typeof value === 'object') {
      if (ancestors.has(value)) throw new TypeError('Action intent input must not contain cycles');
      ancestors.add(value);
      try {
        if (Array.isArray(value)) return value.map((child) => visit(child, depth + 1));
        if (
          Object.getPrototypeOf(value) === null ||
          Object.getPrototypeOf(Object.getPrototypeOf(value)) === null
        )
          return Object.fromEntries(
            Object.entries(value)
              .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
              .map(([key, child]) => [key, visit(child, depth + 1)]),
          );
      } finally {
        ancestors.delete(value);
      }
    }
    throw new TypeError('Action intent input must contain only JSON values');
  };
  const serialized = JSON.stringify(visit(input));
  if (serialized.length > 16_384) throw new TypeError('Action intent input is too large');
  return serialized;
}
