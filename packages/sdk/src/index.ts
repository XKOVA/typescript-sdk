/** Server-side TypeScript client for XKOVA customer API operations. */

export {
  XKOVAClient,
  XKOVA_IDENTITY_HEADERS,
  type XKOVAClientOptions,
  type XKOVAMutationOptions,
  type XKOVARequestControl,
} from './client';
export type {
  XKOVARequestSigner,
  XKOVARequestSignInput,
  XKOVARequestSigningAlgorithm,
} from './request-signing';
export { generateIdempotencyKey, withIdempotency } from './idempotency';
export { withRetry, type RetryPolicy } from './retry';
export {
  collectCursor,
  paginateCursor,
  type CursorPage,
  type PaginateCursorOptions,
} from './cursor';
export {
  XKOVAApiError,
  XKOVAUploadError,
  XKOVAWorkflowError,
  XKOVA_ERROR_CODES,
  hasErrorCode,
  hasErrorDetails,
  isHumanAuthorizationRequired,
  isSafeNonceBlocked,
  isStaffMpcProvisioningPending,
  isStepUpRequired,
  isWalletMonitoringNotReady,
  isXKOVAErrorCode,
  type HumanAuthorizationRequiredDetails,
  type SafeNonceBlockedDetails,
  type StaffMpcProvisioningPendingDetails,
  type StepUpRequiredDetails,
  type TokenizationSafeNonceBlockedDetails,
  type TreasuryTransferNonceBlockedDetails,
  type WalletMonitoringNotReadyDetails,
  type XKOVAApiErrorWithCode,
  type XKOVAApiErrorWithDetails,
  type XKOVAErrorCode,
  type XKOVAErrorDetailsByCode,
  type XKOVATypedErrorCode,
} from './errors';
export {
  LIFECYCLES,
  isHalted,
  isKnownStatus,
  isProvisionalSuccess,
  isSuccess,
  isTerminal,
  statusOutcome,
  statusPresentation,
  type KnownStatus,
  type LifecycleMetadata,
  type LifecycleName,
  type LifecyclePresentation,
  type LifecycleStatus,
  type LifecycleTone,
  type StatusOutcome,
} from './generated/lifecycles';
export {
  isHeldApproval,
  assertNotHeld,
  XKOVAHeldApprovalError,
  type HeldApproval,
} from './held-approval';
export { type PollOptions } from './resources/workflows';
export { type XKOVAMemberSessionContext } from './resources/account-holders';
export { verifyWebhookSignature, type VerifyWebhookSignatureResult } from './webhook';
export type * from './generated/webhook-events';
export {
  verifyInclusion,
  verifyConsistency,
  verifySth,
  type VerifyInclusionInput,
  type VerifyConsistencyInput,
  type VerifyTreeHeadInput,
} from './rwa-verify';
