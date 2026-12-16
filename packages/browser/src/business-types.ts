/** Public, browser-safe customer BFF contracts. No platform credentials or actor selectors. */
import type { LifecycleStatus } from './lifecycles.generated';
import type { XKOVAMemberDrawerTarget } from './drawer';

export interface MemberRecipientContext {
  me: {
    holder_id: string;
    wallet_id: string;
    wallet_address: `0x${string}`;
    email: string | null;
    label: string;
  };
  peers: Array<{ id: string; label: string; email: string; wallet_address: `0x${string}` }>;
  token: { deployment_id: string; contract_ref: `0x${string}`; decimals: number; symbol: string };
}
export interface MemberContact {
  id: string;
  display_name: string;
  /** The saved email, readable by the member who owns the contact. Null when none is readable. */
  email: string | null;
  /**
   * True when the contact has an email on file. It is also true for an older
   * contact whose saved email cannot be read back (`email` is null); ask the
   * member to enter it again in that case.
   */
  email_on_file: boolean;
  email_hash: string | null;
  wallet_address: string | null;
  pending_resolution: boolean;
  last_sent_at: string | null;
}
export interface MemberContactInput {
  display_name: string;
  email?: string;
  wallet_address?: string;
  notes?: string;
}
/** Changed fields of a saved contact. Omitted fields stay unchanged. */
export interface MemberContactUpdate {
  display_name?: string;
  email?: string;
  wallet_address?: string;
  notes?: string;
}
export interface MemberPaymentInput {
  recipient_address: string;
  amount: string;
}
/** The member's own bank accounts at the institution that fiat moves through. */
export type MemberBankAccountType = 'checking' | 'savings';
export type MemberActionDraftInput =
  | { kind: 'send'; amount: string; recipient_address: string }
  | { kind: 'escrow'; amount: string; recipient_ref: string }
  | { kind: 'withdraw'; amount: string; destination: MemberBankAccountType }
  | { kind: 'request'; request_id: string };
export interface MemberActionDraft {
  reference: string;
  review: MemberActionDraftInput;
  expires_at: string;
  resource?: { type: 'payment' | 'escrow'; id: string };
}
export interface MemberDraftAuthorization {
  authorization_url: string;
  authorization_expires_at: string;
  resource: { type: 'payment' | 'escrow'; id: string };
  /** Present only when the page asked for a presentation and got the redirect. */
  presentation?: 'redirect';
  /** Why an `embedded` request was served as a redirect (for example `embedding_disabled`). */
  presentation_reason?: string;
}
/**
 * The embedded branch of a draft or payment authorization, returned only when
 * the page asked with `{ presentation: 'embedded' }` and the action may use
 * the XKOVA panel. Pass `drawer` unchanged to `openXKOVAMemberAction` from
 * `@xkova/browser/drawer`. After `redirect_required`, ask again with
 * `{ presentation: 'redirect' }`.
 */
export interface MemberDraftEmbeddedAuthorization {
  presentation: 'embedded';
  drawer: XKOVAMemberDrawerTarget;
  /** The page path (and query) to return to once the action finished. */
  return_path: string;
  resource: { type: 'payment' | 'escrow'; id: string };
}
/** Either authorization branch; the result of a call that passed `presentation`. */
export type MemberDraftAuthorizationStart =
  | MemberDraftAuthorization
  | MemberDraftEmbeddedAuthorization;
/** The presentation a page may ask its server for. */
export interface MemberAuthorizationPresentationOptions {
  presentation: 'embedded' | 'redirect';
}
export interface MemberPaymentQuote {
  quote_id: string;
  gross_amount: string;
  net_amount: string;
  fee_snapshot: Array<{ beneficiary: string; computed_amount: string }>;
  compliance_decision: 'allow' | 'review' | 'block';
}
export interface MemberPaymentStatus {
  id: string;
  /** Granular payment status (`PaymentStatus`). A newer API can add values. */
  status: LifecycleStatus<'PaymentStatus'>;
  /** Collapsed status (`StatusCanonical`). `success` is provisional: a chain reorganization can move it to `failed`. */
  status_canonical: LifecycleStatus<'StatusCanonical'>;
  chain: { kind: string; ref: string };
  tx_ref: string | null;
  failure_reason_code: string | null;
  failure_reason_detail: string | null;
}
export interface MemberPaymentRecovery {
  payment: MemberPaymentStatus;
  state:
    | 'awaiting_approval'
    | 'approval_expired'
    | 'on_hold'
    | 'processing'
    | 'completed'
    | 'cancelled'
    | 'failed';
  can_continue: boolean;
  can_cancel: boolean;
}
export interface MemberPaymentRequest {
  notification_status?: 'queued' | 'sent' | 'failed' | 'cancelled';
  id: string;
  amount: string;
  state: string;
  memo?: string | null;
  created_at: string;
}
export interface MemberPaymentRequestInput {
  payer_email?: string;
  payer_account_holder_id?: string;
  amount: string;
  memo?: string;
}
export type MemberSandboxDepositScenario =
  | 'success'
  | 'scenario-a-pre-issuance-fail'
  | 'scenario-b-awaiting-institution-credit'
  | 'x-partner-outage';
export interface MemberFundingRequest {
  id: string;
  state: LifecycleStatus<'FundingRequestState'>;
  /** Fiat debited from the member's bank account. */
  amount: string;
  /** Partner fee in fiat units from the conversion quote; null until the request is quoted. */
  fee: string | null;
  /** Stablecoin the partner delivers for `amount`; null until the request is quoted. */
  stablecoin_amount: string | null;
  failure_reason_code: string | null;
}
export interface MemberWithdrawalSettlement {
  id: string;
  state: LifecycleStatus<'OffRampRequestState'>;
  amount: string;
  currency: string;
  failure_reason_code: string | null;
}
export interface MemberBankBalance {
  currency: string;
  available_balance: string;
  current_balance: string;
}
export interface MemberBankTransfer {
  transfer_ref: string;
  amount: string;
  currency: string;
  status: string;
  from_account: 'savings' | 'checking' | 'other';
  to_account: 'savings' | 'checking' | 'other';
  memo: string | null;
  occurred_at: string;
}
export interface MemberDigitalBalance {
  wallet_id: string | null;
  wallet_address: `0x${string}`;
  chain_id: number;
  token_address: string;
  token_symbol: string | null;
  decimals: number | null;
  balance: string;
  last_updated_block: string;
}
/** How far the balances on one chain reach. A null block means that chain is unknown right now. */
export interface MemberDigitalBalanceFreshness {
  chain_id: number;
  through_block: string | null;
}
/**
 * A chain whose `through_block` is null has no entries in `balances`. A token missing from
 * `balances` has a zero balance only on a chain with a non-null block, so never total or show an
 * unknown chain as zero.
 */
export interface MemberDigitalBalances {
  balances: MemberDigitalBalance[];
  data_freshness: MemberDigitalBalanceFreshness[];
}
export interface MemberPaymentActivity {
  payment_id: string;
  status: LifecycleStatus<'PaymentStatus'>;
  status_canonical: LifecycleStatus<'StatusCanonical'>;
  direction: 'sent' | 'received';
  gross_amount: string;
  net_amount: string;
  token_symbol: string | null;
  chain_ref: string;
  to_address: string;
  tx_ref: string | null;
  created_at: string;
}
export type MemberPolicyType = 'tos' | 'privacy' | 'marketing';
export interface MemberConsentState {
  current_policies: Array<{
    policy_type: MemberPolicyType;
    version: string;
    url: string;
    required: boolean;
    marketing_consent_text: string | null;
  }>;
  missing_consents: Array<{ policy_type: MemberPolicyType; version: string; url: string }>;
  consents_current: boolean;
}
export interface MemberConsentAcceptance {
  accepted: Array<{ policy_type: MemberPolicyType; version: string; source: 'end_user_web' }>;
}
export interface MemberVerificationContext {
  required: boolean;
  verification_url: string | null;
}
