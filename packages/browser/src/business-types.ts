/** Public, browser-safe customer BFF contracts. No platform credentials or actor selectors. */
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
  status: string;
  status_canonical: 'queued' | 'pending' | 'success' | 'failed';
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
  state: 'pending_compliance' | 'pending_issuance' | 'settled' | 'failed';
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
  state:
    | 'pending_compliance'
    | 'pending_burn'
    | 'awaiting_institution_credit'
    | 'settled'
    | 'failed';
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
export interface MemberPaymentActivity {
  payment_id: string;
  status: string;
  status_canonical: 'queued' | 'pending' | 'success' | 'failed';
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
