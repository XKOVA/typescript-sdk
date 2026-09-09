export interface MemberSessionProjection {
  readonly signed_in: true;
  readonly account_holder_id: string;
  readonly email: string | null;
  readonly expires_at: string;
}

export interface MemberAuthLaunchInput {
  readonly return_path: string;
}

export interface MemberAuthLaunchResponse {
  readonly authorization_url: string;
}

export interface MemberEnrollmentProjection {
  readonly product: string;
  readonly status: 'not_opened' | 'setup_required' | 'opening' | 'active' | 'requires_review';
  readonly terms_version: string | null;
  readonly accepted_at: string | null;
  readonly credit: {
    readonly amount: string;
    readonly token_deployment_id: string;
    readonly status: 'pending' | 'submitted' | 'settled' | 'requires_review';
    readonly transaction_hash: string | null;
  } | null;
}

export interface MemberProfileProjection {
  readonly account_holder_id: string;
  readonly first_name: string | null;
  readonly last_name: string | null;
  readonly display_name: string | null;
  readonly email: string | null;
  readonly avatar_url: string | null;
}

export interface MemberBalance {
  readonly asset: string;
  readonly available: string;
  readonly current: string;
  readonly as_of: string;
}

export interface MemberTransaction {
  readonly id: string;
  readonly direction: 'sent' | 'received' | 'internal';
  readonly amount: string;
  readonly asset: string;
  readonly status: string;
  readonly occurred_at: string;
}

export interface MemberTransactionPage {
  readonly data: readonly MemberTransaction[];
  readonly next_cursor: string | null;
}

export interface MemberConsent {
  readonly id: string;
  readonly purpose: string;
  readonly status: 'granted' | 'denied' | 'withdrawn' | 'expired';
  readonly updated_at: string;
}

export interface MemberDataExport {
  readonly id: string;
  readonly status: 'pending' | 'ready' | 'expired' | 'failed';
  readonly created_at: string;
  readonly expires_at: string | null;
  readonly download_url?: string | null;
}

export interface MemberVerificationProjection {
  readonly status: string;
  readonly required_actions?: readonly string[];
  readonly handoff_url?: string | null;
}

export interface MemberWallet {
  readonly id: string;
  readonly address: string;
  readonly chain: { readonly kind: 'evm' | 'xrpl'; readonly ref: string };
  readonly monitoring_status: string;
}

export interface MemberWalletReadiness {
  readonly status: 'not_registered' | 'provisioning' | 'ready';
  readonly wallets: readonly MemberWallet[];
}

/** Setup is advisory. Each action still needs current policy and fresh proof. */
export interface MemberActionReadiness {
  readonly authorization_method: 'hosted_passkey' | 'external_oidc';
  readonly setup_status:
    | 'passkey_required'
    | 'recovery_acknowledgement_required'
    | 'recovery_required'
    | 'ready'
    | 'externally_managed';
  readonly action_authorization_enabled: boolean;
  readonly requires_fresh_proof: true;
  readonly provider_status: 'not_checked';
}

export interface MemberWalletProvisioning {
  readonly status:
    | 'pending'
    | 'processing'
    | 'reconciling'
    | 'retry'
    | 'ready'
    | 'paused'
    | 'manual_review'
    | 'cancelled';
}

export interface AccountCenterHandoffInput {
  readonly intent: 'security' | 'sessions' | 'wallet_readiness';
  readonly return_path: string;
}

export interface AccountCenterHandoffResponse {
  readonly handoff_url: string;
  readonly expires_at: string;
}

export type MemberActionResourceType = 'payment' | 'escrow' | 'approval_request';
export type MemberActionName = 'sign' | 'create' | 'cancel' | 'attest';

export interface MemberActionLaunchInput {
  readonly resource_type: MemberActionResourceType;
  readonly resource_id: string;
  readonly action: MemberActionName;
  readonly return_path: string;
}

export interface MemberActionLaunchResponse {
  readonly authorization_url: string;
  readonly expires_at: string;
}
