/** Generated from the XKOVA customer error catalog. Do not edit directly. */
/* eslint-disable */

/**
 * Every reviewed customer error code this SDK release knows. The API may add a code in a
 * minor release, so `XKOVAApiError.code` remains a string.
 */
export const XKOVA_ERROR_CODES = [
  "account_frozen",
  "asset_schema_fork_conflict",
  "attester_already_registered",
  "attester_revoked",
  "attester_scope_mismatch",
  "attester_signature_mismatch",
  "authorization_denied",
  "authorization_requires_approval",
  "chain_not_allowed",
  "compliance_blocked",
  "compliance_case_open",
  "conflict_state",
  "contacts_disabled",
  "core_banking_outage",
  "core_banking_timeout",
  "earned_beneficiary_unset",
  "email_domain_conflict",
  "email_domain_invalid",
  "email_domain_not_found",
  "feature_not_enabled",
  "first_use_required",
  "flow_not_certified",
  "funding_rejected",
  "human_authorization_invalid",
  "human_authorization_required",
  "idempotency_conflict",
  "insufficient_funds",
  "integration_gateway_error",
  "internal_error",
  "invalid_state",
  "member_auth_account_holder_inactive",
  "member_auth_origin_not_allowlisted",
  "member_auth_redirect_url_not_allowlisted",
  "member_auth_refresh_replay_detected",
  "member_auth_session_revoked",
  "member_auth_token_invalid",
  "member_experience_not_enabled",
  "member_experience_provider_mismatch",
  "member_experience_site_invalid",
  "member_experience_site_mismatch",
  "member_passkey_ceremony_expired",
  "member_passkey_enrolment_reauth_required",
  "member_passkey_not_recognized",
  "member_passkey_required",
  "member_passkey_verification_failed",
  "member_security_setup_required",
  "member_sign_in_code_expired",
  "member_sign_in_code_invalid",
  "member_sign_in_flow_unavailable",
  "member_sign_in_rate_limited",
  "member_step_up_binding_invalid",
  "not_a_treasury_signer",
  "not_found",
  "off_ramp_burn_unverified",
  "payload_too_large",
  "payment_expired",
  "permit_nonce_in_flight",
  "platform_fee_not_established",
  "production_access_denied",
  "ramp_profile_not_allowed",
  "rate_limited",
  "rebind_attestation_invalid",
  "rebind_invalid_state",
  "rebind_not_forward_only",
  "relayer_exposure_evidence_unavailable",
  "relayer_exposure_limit_reached",
  "request_content_digest_mismatch",
  "request_signature_coverage_invalid",
  "request_signature_expired",
  "request_signature_invalid",
  "request_signature_replayed",
  "request_signature_required",
  "request_signing_credential_inactive",
  "revenue_treasury_already_designated",
  "revenue_treasury_change_in_progress",
  "revenue_treasury_change_not_found",
  "revenue_treasury_change_state_invalid",
  "revenue_treasury_change_target_invalid",
  "revenue_treasury_in_use",
  "revenue_treasury_not_active",
  "revenue_treasury_required",
  "role_denied",
  "role_not_allowed_for_service_account",
  "rwa_document_hash_mismatch",
  "rwa_document_not_entitled",
  "rwa_relationship_cycle",
  "rwa_relationship_external_ref_invalid",
  "rwa_relationship_target_not_found",
  "rwa_schema_unsafe",
  "sandbox_ramp_chain_not_supported",
  "sandbox_ramp_daily_cap_exceeded",
  "sandbox_ramp_token_not_supported",
  "self_approval_forbidden",
  "service_unavailable",
  "signer_mpc_not_provisioned",
  "staff_email_code_session_restricted",
  "staff_mpc_provisioning_pending",
  "step_up_required",
  "tenant_account_disabled",
  "tenant_read_only",
  "tenant_suspended",
  "token_already_bound",
  "token_transfer_frozen",
  "tokenization_access_registry_exists",
  "tokenization_access_registry_not_set",
  "tokenization_authority_already_verified",
  "tokenization_authority_kind_mismatch",
  "tokenization_authority_not_found",
  "tokenization_authority_not_verified",
  "tokenization_invalid_state_transition",
  "tokenization_not_authorized",
  "tokenization_operation_already_relayed",
  "tokenization_operation_not_signable",
  "tokenization_operation_pending",
  "tokenization_policy_exceeded",
  "tokenization_policy_not_set",
  "tokenization_proof_invalid",
  "tokenization_raw_call_invalid",
  "tokenization_recover_target_active",
  "tokenization_relay_expired",
  "tokenization_relay_invalid_signature",
  "tokenization_relay_wrong_target",
  "tokenization_safe_nonce_blocked",
  "tokenization_symbol_reserved",
  "tokenization_unknown_role",
  "tokenization_unsupported_decimals",
  "transfer_eligibility_denied",
  "treasury_asset_not_registered",
  "treasury_chain_unsupported",
  "treasury_counterparty_address_collision",
  "treasury_counterparty_not_found",
  "treasury_role_denied",
  "treasury_safe_nonce_exhausted",
  "treasury_signature_already_submitted",
  "treasury_signature_invalid",
  "treasury_signer_count_below_minimum",
  "treasury_threshold_invalid",
  "treasury_threshold_not_met",
  "treasury_transfer_nonce_blocked",
  "treasury_transfer_not_found",
  "treasury_transfer_state_invalid",
  "treasury_wallet_not_found",
  "unauthorized",
  "unauthorized_account_holder",
  "unknown_event",
  "validation_failed",
  "verification_required",
  "wallet_monitoring_not_ready",
  "workforce_action_disabled",
  "workforce_auth_invalid",
  "workforce_auth_replay",
  "workspace_setup_incomplete",
] as const;

export type XKOVAErrorCode = (typeof XKOVA_ERROR_CODES)[number];

/** `details` of `human_authorization_required` (HTTP 403). A fresh exact human authorization is required before this request can be retried. */
export interface HumanAuthorizationRequiredDetails {
  /** One-use review locator. Keep it on the server and never send it to another host. */
  authorization_token: string;
  /** The protected operation that was frozen for review. */
  operation: string;
  /** The proof the person must complete to authorize this action. */
  proof_method: "hosted_passkey" | "external_oidc" | "xkova_webauthn" | (string & {});
  /** The frozen review the person approves. Render it exactly; do not rebuild it. */
  review: {
    version: number;
    operation: string;
    method: string;
    path: string;
    workspace_type: string;
    subject?: Record<string, unknown>;
    /** The request body as frozen for review. */
    request?: unknown;
    [key: string]: unknown;
  };
  /** Digest of the frozen review that the approval commits to. */
  review_digest: string;
  /** When the review expires. */
  expires_at: string;
  /** Present only when the request sent X-XKOVA-Step-Plan: 1. Where this held action sits in its step plan (plan_key, action, step_key, position, total_steps, in_plan, label). Null when the operation has no step plan. position and total_steps are null when in_plan is false, an approval the current plan does not promise. Display only. */
  step?: {
    plan_key: string;
    action: string;
    step_key: string;
    position: number | null;
    total_steps: number | null;
    in_plan: boolean;
    label: string;
    [key: string]: unknown;
  } | null;
  /** Present only when the request sent X-XKOVA-Step-Plan: 1 and the operation is a governed change the caller initiates, which has no resource read to carry its plan, and only for a caller who holds the route's own permission or role. The same step plan shape as a detail read's step_plans entry, with action governed_request_initiate and resource type governance_action. The caller's own approval is the one step; the expected approvals of other people from the current governance matrix are in others and are never counted in that step; approval group names and thresholds appear only for a caller who may read the approval configuration, otherwise only the count. When the caller is the sole owner and no one else can approve, others is null and the change applies directly. Display only; the governance decision is made after this approval. */
  step_plan?: Record<string, unknown>;
  [key: string]: unknown;
}

/** `details` of `staff_mpc_provisioning_pending` (HTTP 503). The staff wallet is still being prepared. Retry after the response interval without changing the selected identity. */
export interface StaffMpcProvisioningPendingDetails {
  /** Seconds to wait before retrying the same request. */
  retry_after_seconds: number;
  [key: string]: unknown;
}

/** `details` of `step_up_required` (HTTP 403). The action needs a stronger or more recent proof. For an API credential, use a credential created with the required higher assurance. For Console staff, details.setup_status names an unfinished sign-in setup step and details.setup_path is the Console path that completes it. When details.recent_sign_in_required is true, sign in again with your passkey (or your institution sign-in) within details.max_age_seconds and retry the same action; adding another passkey does not satisfy it. */
export interface StepUpRequiredDetails {
  /** The Console sign-in or approval setup step that is missing. */
  setup_status?: string;
  /** Console-relative path that completes the step. */
  setup_path?: string;
  /** True when only a more recent sign-in is missing. */
  recent_sign_in_required?: boolean;
  /** Maximum sign-in age, in seconds, for this action. */
  max_age_seconds?: number;
  [key: string]: unknown;
}

/** `details` of `tokenization_safe_nonce_blocked` (HTTP 409). An earlier operation on this control wallet must be signed, executed or cancelled before another can be built. */
export interface TokenizationSafeNonceBlockedDetails {
  /** The Safe nonce read from the network. */
  on_chain_safe_nonce: number;
  /** The Safe nonce the refused build would have used. Present on tokenization_safe_nonce_blocked. */
  reserved_safe_nonce?: number;
  /** The Safe nonce reserved by the refused transfer. Present on treasury_transfer_nonce_blocked. */
  transfer_safe_nonce?: number;
  /** Tokenization operations that hold a lower Safe nonce. */
  blocking_operation_ids: Array<string>;
  /** Unsigned tokenization operations below the refused nonce, lowest first and bounded. */
  blocking_operations: Array<{
    operation_id: string;
    customer_token_id: string | null;
    /** The operation kind. set_policy attaches the token access registry. */
    kind: string;
    safe_nonce: number;
    [key: string]: unknown;
  }>;
  /** Treasury transfers that hold a lower Safe nonce. */
  blocking_transfer_ids: Array<string>;
  /** Unexecuted treasury transfers below the refused nonce, lowest first and bounded. */
  blocking_transfers: Array<{
    transfer_id: string;
    vault_id: string;
    safe_nonce: number;
    [key: string]: unknown;
  }>;
  /** Lower Safe nonces that no operation or transfer holds. Nothing above the lowest one can execute. */
  unreserved_safe_nonces: Array<number>;
  /** True when any list was cut short. */
  blocking_truncated: boolean;
  /** The route that cancels an entry in blocking_operations. */
  cancel_route: string;
  /** The route that cancels an entry in blocking_transfers. */
  transfer_cancel_route: string;
  [key: string]: unknown;
}

/** `details` of `treasury_transfer_nonce_blocked` (HTTP 409). An earlier control-wallet operation must complete before this proposal can execute. */
export type TreasuryTransferNonceBlockedDetails = TokenizationSafeNonceBlockedDetails;

/** `details` of `wallet_monitoring_not_ready` (HTTP 503). The wallet exists, but its external transaction monitoring is not ready yet. Retry after the response interval. */
export interface WalletMonitoringNotReadyDetails {
  /** The wallet or managed Safe that is not ready, for display. */
  subject: string;
  /** The current monitoring status. */
  monitoring_status: "pending_live" | "catching_up" | "halted" | (string & {});
  /** Seconds to wait before retrying. Also sent as the Retry-After header. */
  retry_after_seconds: number;
  [key: string]: unknown;
}

/** The details type of every code with a published details schema. */
export interface XKOVAErrorDetailsByCode {
  human_authorization_required: HumanAuthorizationRequiredDetails;
  staff_mpc_provisioning_pending: StaffMpcProvisioningPendingDetails;
  step_up_required: StepUpRequiredDetails;
  tokenization_safe_nonce_blocked: TokenizationSafeNonceBlockedDetails;
  treasury_transfer_nonce_blocked: TreasuryTransferNonceBlockedDetails;
  wallet_monitoring_not_ready: WalletMonitoringNotReadyDetails;
}

export type XKOVATypedErrorCode = keyof XKOVAErrorDetailsByCode;

/** Structural shape of a published details schema, checked at runtime by the SDK guards. */
export interface XKOVAErrorDetailSchema {
  readonly type?: readonly string[];
  readonly required?: readonly string[];
  readonly properties?: { readonly [name: string]: XKOVAErrorDetailSchema };
  readonly items?: XKOVAErrorDetailSchema;
}

export const XKOVA_ERROR_DETAIL_SCHEMAS: {
  readonly [C in XKOVATypedErrorCode]: XKOVAErrorDetailSchema;
} = {
  human_authorization_required: {"type":["object"],"required":["authorization_token","operation","proof_method","review","review_digest","expires_at"],"properties":{"authorization_token":{"type":["string"]},"operation":{"type":["string"]},"proof_method":{"type":["string"]},"review":{"type":["object"],"required":["version","operation","method","path","workspace_type"],"properties":{"version":{"type":["integer"]},"operation":{"type":["string"]},"method":{"type":["string"]},"path":{"type":["string"]},"workspace_type":{"type":["string"]},"subject":{"type":["object"]},"request":{}}},"review_digest":{"type":["string"]},"expires_at":{"type":["string"]},"step":{"type":["object","null"],"required":["plan_key","action","step_key","position","total_steps","in_plan","label"],"properties":{"plan_key":{"type":["string"]},"action":{"type":["string"]},"step_key":{"type":["string"]},"position":{"type":["integer","null"]},"total_steps":{"type":["integer","null"]},"in_plan":{"type":["boolean"]},"label":{"type":["string"]}}},"step_plan":{"type":["object"]}}},
  staff_mpc_provisioning_pending: {"type":["object"],"required":["retry_after_seconds"],"properties":{"retry_after_seconds":{"type":["integer"]}}},
  step_up_required: {"type":["object"],"properties":{"setup_status":{"type":["string"]},"setup_path":{"type":["string"]},"recent_sign_in_required":{"type":["boolean"]},"max_age_seconds":{"type":["integer"]}}},
  tokenization_safe_nonce_blocked: {"type":["object"],"required":["on_chain_safe_nonce","blocking_operation_ids","blocking_operations","blocking_transfer_ids","blocking_transfers","unreserved_safe_nonces","blocking_truncated","cancel_route","transfer_cancel_route"],"properties":{"on_chain_safe_nonce":{"type":["integer"]},"reserved_safe_nonce":{"type":["integer"]},"transfer_safe_nonce":{"type":["integer"]},"blocking_operation_ids":{"type":["array"],"items":{"type":["string"]}},"blocking_operations":{"type":["array"],"items":{"type":["object"],"required":["operation_id","customer_token_id","kind","safe_nonce"],"properties":{"operation_id":{"type":["string"]},"customer_token_id":{"type":["string","null"]},"kind":{"type":["string"]},"safe_nonce":{"type":["integer"]}}}},"blocking_transfer_ids":{"type":["array"],"items":{"type":["string"]}},"blocking_transfers":{"type":["array"],"items":{"type":["object"],"required":["transfer_id","vault_id","safe_nonce"],"properties":{"transfer_id":{"type":["string"]},"vault_id":{"type":["string"]},"safe_nonce":{"type":["integer"]}}}},"unreserved_safe_nonces":{"type":["array"],"items":{"type":["integer"]}},"blocking_truncated":{"type":["boolean"]},"cancel_route":{"type":["string"]},"transfer_cancel_route":{"type":["string"]}}},
  treasury_transfer_nonce_blocked: {"type":["object"],"required":["on_chain_safe_nonce","blocking_operation_ids","blocking_operations","blocking_transfer_ids","blocking_transfers","unreserved_safe_nonces","blocking_truncated","cancel_route","transfer_cancel_route"],"properties":{"on_chain_safe_nonce":{"type":["integer"]},"reserved_safe_nonce":{"type":["integer"]},"transfer_safe_nonce":{"type":["integer"]},"blocking_operation_ids":{"type":["array"],"items":{"type":["string"]}},"blocking_operations":{"type":["array"],"items":{"type":["object"],"required":["operation_id","customer_token_id","kind","safe_nonce"],"properties":{"operation_id":{"type":["string"]},"customer_token_id":{"type":["string","null"]},"kind":{"type":["string"]},"safe_nonce":{"type":["integer"]}}}},"blocking_transfer_ids":{"type":["array"],"items":{"type":["string"]}},"blocking_transfers":{"type":["array"],"items":{"type":["object"],"required":["transfer_id","vault_id","safe_nonce"],"properties":{"transfer_id":{"type":["string"]},"vault_id":{"type":["string"]},"safe_nonce":{"type":["integer"]}}}},"unreserved_safe_nonces":{"type":["array"],"items":{"type":["integer"]}},"blocking_truncated":{"type":["boolean"]},"cancel_route":{"type":["string"]},"transfer_cancel_route":{"type":["string"]}}},
  wallet_monitoring_not_ready: {"type":["object"],"required":["subject","monitoring_status","retry_after_seconds"],"properties":{"subject":{"type":["string"]},"monitoring_status":{"type":["string"]},"retry_after_seconds":{"type":["integer"]}}},
};
