/** Generated from the XKOVA webhook catalog (openapi.yaml webhooks). Do not edit directly. */
/* eslint-disable */

/** Why an escrow was cancelled. `approval_not_granted`: the escrow was held at create for an approval that was not granted, and was never funded. `create_relay_failed`: the create transaction could not be submitted, and the escrow was never funded. `sender_cancelled` and `operator_cancelled`: the funded escrow was cancelled on-chain by its sender or by the XKOVA operator, and the funds returned to the sender. Expiry is reported by `escrow.expired`, not as a cancel reason. New values may be added; clients must handle unknown values. */
export type EscrowCancelReason = "approval_not_granted" | "create_relay_failed" | "sender_cancelled" | "operator_cancelled" | (string & {});

/** `data` of the `claim.initiated` event: The escrow whose claim link was opened. New fields may be added; clients must ignore fields they do not know. */
export interface ClaimInitiatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly pending_payment_id: string;
  /** Escrow state when the claim link was opened. New values may be added; clients must handle unknown values. */
  readonly state: "pending_approval" | "pending" | "claimed" | "cancelled" | "expired" | (string & {});
  /** Escrow amount as a decimal string in token units. */
  readonly amount: string;
  /** Raw uuid of the escrowed token deployment. */
  readonly token_deployment_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `claim.otp_sent` event: The escrow whose recipient was sent a one-time code. New fields may be added; clients must ignore fields they do not know. */
export interface ClaimOtpSentWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly pending_payment_id: string;
  /** Channel the code was sent through. New values may be added; clients must handle unknown values. */
  readonly channel: "email" | "sms" | (string & {});
  /** Raw uuid of the one-time code challenge. */
  readonly challenge_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `claim.otp_verified` event: The escrow whose recipient verified the one-time code. New fields may be added; clients must ignore fields they do not know. */
export interface ClaimOtpVerifiedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly pending_payment_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `claim.resolved` event: The escrow whose recipient chose how to receive the funds. New fields may be added; clients must ignore fields they do not know. */
export interface ClaimResolvedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly pending_payment_id: string;
  /** The recipient-chosen claim path. New values may be added; clients must handle unknown values. */
  readonly path: "external_wallet" | "wait" | (string & {});
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `compliance.case.closed` event: The closed compliance case. New fields may be added; clients must ignore fields they do not know. */
export interface ComplianceCaseClosedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The compliance case id (prefixed public id, `cas_`). */
  readonly case_id: string;
  /** The case type. New values may be added; clients must handle unknown values. */
  readonly case_type: "compliance_flag" | "dispute" | "manual_review" | "compliance_block" | (string & {});
  /** The case state after the change. New values may be added; clients must handle unknown values. */
  readonly state: "closed" | (string & {});
  /** The subject account holder id (prefixed public id, `ah_`). */
  readonly subject_account_holder_id: string | null;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `compliance.case.opened` event: The opened compliance case. New fields may be added; clients must ignore fields they do not know. */
export interface ComplianceCaseOpenedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The compliance case id (prefixed public id, `cas_`). */
  readonly case_id: string;
  /** The case type. New values may be added; clients must handle unknown values. */
  readonly case_type: "compliance_flag" | "dispute" | "manual_review" | "compliance_block" | (string & {});
  /** The case state after the change. New values may be added; clients must handle unknown values. */
  readonly state: "open" | "investigating" | "sar_filed" | "closed" | "escalated" | (string & {});
  /** The subject account holder id (prefixed public id, `ah_`). */
  readonly subject_account_holder_id: string | null;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `escrow.cancelled` event: The cancelled escrow and why it was cancelled. New fields may be added; clients must ignore fields they do not know. */
export interface EscrowCancelledWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly escrow_id: string;
  /** Router escrow payment id, 0x-prefixed bytes32 hex; null when the escrow was never funded. */
  readonly on_chain_payment_id: string | null;
  readonly reason: EscrowCancelReason;
  /** Transaction hash of the on-chain cancel; absent when the escrow was never funded or the cancel was read from contract state. */
  readonly tx_hash?: string;
  /** Block of the on-chain cancel; absent when not known. */
  readonly block_number?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `escrow.claimed` event: The escrow released to its recipient on-chain. New fields may be added; clients must ignore fields they do not know. */
export interface EscrowClaimedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly escrow_id: string;
  /** Router escrow payment id, 0x-prefixed bytes32 hex. */
  readonly on_chain_payment_id: string;
  /** Transaction hash of the observed change; absent when the change was read from contract state. */
  readonly tx_hash?: string;
  /** Block of the observed change; absent when the change was read from contract state. */
  readonly block_number?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `escrow.confirmed` event: The escrow observed funded on-chain. New fields may be added; clients must ignore fields they do not know. */
export interface EscrowConfirmedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly escrow_id: string;
  /** Router escrow payment id, 0x-prefixed bytes32 hex. */
  readonly on_chain_payment_id: string;
  /** Transaction hash of the observed change; absent when the change was read from contract state. */
  readonly tx_hash?: string;
  /** Block of the observed change; absent when the change was read from contract state. */
  readonly block_number?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `escrow.created` event: The created escrow. New fields may be added; clients must ignore fields they do not know. */
export interface EscrowCreatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly escrow_id: string;
  /** Escrow state at create. New values may be added; clients must handle unknown values. */
  readonly state: "pending" | "pending_approval" | (string & {});
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `escrow.expired` event: The escrow that expired and returned to its sender. New fields may be added; clients must ignore fields they do not know. */
export interface EscrowExpiredWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The escrow id (prefixed public id, `esc_`). */
  readonly escrow_id: string;
  /** Router escrow payment id, 0x-prefixed bytes32 hex. */
  readonly on_chain_payment_id: string;
  /** Transaction hash of the observed change; absent when the change was read from contract state. */
  readonly tx_hash?: string;
  /** Block of the observed change; absent when the change was read from contract state. */
  readonly block_number?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `invoice.payment_failed` event: The billing invoice whose payment attempt failed. New fields may be added; clients must ignore fields they do not know. */
export interface InvoicePaymentFailedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** Billing provider invoice id. */
  readonly invoice_id: string;
  /** Billing provider event id that reported the failure. */
  readonly provider_event_id: string;
  /** Billing provider subscription id, when the invoice belongs to one. */
  readonly subscription_id: string | null;
  /** Number of payment attempts so far. */
  readonly attempt_count: number;
  /** Amount due in the currency minor unit. */
  readonly amount_due_minor: number;
  /** Lowercase ISO 4217 currency code. */
  readonly currency: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.approved` event: The payment request the payer approved, and the payment it created. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestApprovedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Id of the payment the approval created (prefixed public id, `pay_`). */
  readonly spawned_txn_id: string;
  /** Id of the paying account holder (prefixed public id, `ah_`). */
  readonly payer_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.cancelled` event: The payment request the requester cancelled. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestCancelledWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.created` event: The created payment request. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestCreatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Requested amount as a decimal string in token units. */
  readonly amount: string;
  /** Raw uuid of the requested token deployment. */
  readonly token_deployment_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.declined` event: The payment request the payer declined. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestDeclinedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Payer-supplied decline reason. */
  readonly reason: string | null;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.expired` event: The payment request that expired unanswered. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestExpiredWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment_request.remind_sent` event: The payment request whose payer was reminded. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentRequestRemindSentWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment request id (prefixed public id, `pyr_`). */
  readonly payment_request_id: string;
  /** Present for a scheduled reminder. New values may be added; clients must handle unknown values. */
  readonly triggered_by?: "cron" | (string & {});
  /** Sequence number of a scheduled reminder. */
  readonly reminder_index?: number;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment.blocked` event: The blocked payment and a coarse reason. Screening results, list names, case ids and notes are never included. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentBlockedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment id (prefixed public id, `pay_`). */
  readonly payment_id: string;
  /** Why the payment was blocked. `policy`: compliance screening or the workspace authorization policy refused it. `compliance_review`: a compliance officer confirmed the block after review. `approval_denied`: the approval it was held for was not granted. New values may be added; clients must handle unknown values. */
  readonly blocked_reason: "policy" | "compliance_review" | "approval_denied" | (string & {});
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment.cancelled` event: The payment cancelled before it settled. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentCancelledWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment id (prefixed public id, `pay_`). */
  readonly payment_id: string;
  /** Who cancelled it. `member`: the paying member, through their own session. `operator`: staff or a workspace API key, including a force cancel. New values may be added; clients must handle unknown values. */
  readonly cancelled_by: "member" | "operator" | (string & {});
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment.confirmed` event: The confirmed payment and its verified on-chain settlement. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentConfirmedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment id (prefixed public id, `pay_`). */
  readonly payment_id: string;
  /** EVM chain id of the settlement. */
  readonly chain_id?: number;
  /** Settlement transaction hash, 0x-prefixed hex. */
  readonly tx_hash?: string;
  /** Settlement block as a decimal integer string. */
  readonly block_number?: string;
  /** Log index of the settlement event in its transaction. */
  readonly log_index?: number;
  /** Fee allocation fingerprint, 0x-prefixed bytes32 hex. */
  readonly fee_fingerprint?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment.created` event: The created payment. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentCreatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment id (prefixed public id, `pay_`). */
  readonly payment_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `payment.failed` event: The failed payment. Sent for every failure: a payment retried after a failure that fails again sends another event. New fields may be added; clients must ignore fields they do not know. */
export interface PaymentFailedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The payment id (prefixed public id, `pay_`). */
  readonly payment_id: string;
  /** Machine-readable failure reason, the same value as the payment's `failure_reason_code`, when recorded. */
  readonly failure_reason_code?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `subscription.reinstated` event: The tenant regained full access after billing recovered. New fields may be added; clients must ignore fields they do not know. */
export interface SubscriptionReinstatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The tenant id (prefixed public id, `tnt_`). */
  readonly tenant_id: string;
  /** Billing subscription status. New values may be added; clients must handle unknown values. */
  readonly subscription_status: "active" | (string & {});
  /** Tenant status after the change. New values may be added; clients must handle unknown values. */
  readonly tenant_status: "active" | "provisioning" | (string & {});
  /** Why access was reinstated. New values may be added; clients must handle unknown values. */
  readonly reason: "subscription_active" | (string & {});
  /** When the reinstatement took effect. */
  readonly effective_at: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `subscription.restricted` event: The tenant moved to read-only access by billing. New fields may be added; clients must ignore fields they do not know. */
export interface SubscriptionRestrictedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The tenant id (prefixed public id, `tnt_`). */
  readonly tenant_id: string;
  /** Billing subscription status. New values may be added; clients must handle unknown values. */
  readonly subscription_status: "unpaid" | "canceled" | (string & {});
  /** Tenant status after the change. New values may be added; clients must handle unknown values. */
  readonly tenant_status: "read_only" | (string & {});
  /** Why access was restricted. New values may be added; clients must handle unknown values. */
  readonly reason: "payment_retries_exhausted" | "subscription_canceled" | (string & {});
  /** When the restriction took effect. */
  readonly effective_at: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `tokenization.operation.confirmed` event: The tokenization operation confirmed on-chain. New fields may be added; clients must ignore fields they do not know. */
export interface TokenizationOperationConfirmedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The tokenization operation id (prefixed public id, `tkop_`). */
  readonly operation_id: string;
  /** The operation kind. New values may be added; clients must handle unknown values. */
  readonly kind: "deploy" | "mint" | "burn" | "recover" | "grant_role" | "revoke_role" | "access_list_add" | "access_list_remove" | "set_policy" | "set_mint_policy" | "policy_mint" | "gasless_relay" | "nft_transfer_relay" | "pause" | "unpause" | "raw_safe_tx" | "enable_access_registry" | "revoke_policy" | "disable_access_registry" | (string & {});
  /** Transaction hash, when known. */
  readonly tx_hash?: string;
  /** The customer token id (prefixed public id, `ctk_`). */
  readonly customer_token_id?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `tokenization.operation.failed` event: The tokenization operation that failed. New fields may be added; clients must ignore fields they do not know. */
export interface TokenizationOperationFailedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The tokenization operation id (prefixed public id, `tkop_`). */
  readonly operation_id: string;
  /** The operation kind. New values may be added; clients must handle unknown values. */
  readonly kind: "deploy" | "mint" | "burn" | "recover" | "grant_role" | "revoke_role" | "access_list_add" | "access_list_remove" | "set_policy" | "set_mint_policy" | "policy_mint" | "gasless_relay" | "nft_transfer_relay" | "pause" | "unpause" | "raw_safe_tx" | "enable_access_registry" | "revoke_policy" | "disable_access_registry" | (string & {});
  /** `reverted`: the transaction was mined and reverted. `engine_error`: the XKOVA Relayer could not submit it. New values may be added; clients must handle unknown values. */
  readonly reason: "reverted" | "engine_error" | (string & {});
  /** Transaction hash, when known. */
  readonly tx_hash?: string;
  /** The customer token id (prefixed public id, `ctk_`). */
  readonly customer_token_id?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.revenue_change.created` event: The proposed revenue treasury change. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryRevenueChangeCreatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The revenue treasury change id (prefixed public id, `rtc_`). */
  readonly resource_id: string;
  /** The current revenue treasury wallet id (prefixed public id, `vlt_`). */
  readonly from_treasury_wallet_id: string;
  /** The proposed revenue treasury wallet id (prefixed public id, `vlt_`). */
  readonly to_treasury_wallet_id: string;
  /** Approvals required. */
  readonly required_approvals: number;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.revenue_change.signed` event: The revenue treasury change that received an approval. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryRevenueChangeSignedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The revenue treasury change id (prefixed public id, `rtc_`). */
  readonly resource_id: string;
  /** The approving staff member id (prefixed public id, `stf_`). */
  readonly signer_staff_id: string;
  /** Approvals collected so far. */
  readonly signature_count: number;
  /** Approvals required. */
  readonly required_approvals: number;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.revenue_designation_changed` event: The applied revenue treasury change. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryRevenueDesignationChangedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The revenue treasury change id (prefixed public id, `rtc_`). */
  readonly resource_id: string;
  /** The previous revenue treasury wallet id (prefixed public id, `vlt_`). */
  readonly from_treasury_wallet_id: string;
  /** The new revenue treasury wallet id (prefixed public id, `vlt_`). */
  readonly to_treasury_wallet_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.cancelled` event: The cancelled treasury transfer. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferCancelledWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.confirmed` event: The treasury transfer confirmed on-chain. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferConfirmedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** The transfer kind. New values may be added; clients must handle unknown values. */
  readonly kind: "transfer" | "add_signer" | "remove_signer" | "change_threshold" | "distribution" | "nft_transfer" | (string & {});
  /** Execution transaction hash, when known. */
  readonly execute_tx_hash: string | null;
  /** Execution block, when known. */
  readonly block_number: number | null;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.drafted` event: The drafted treasury transfer. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferDraftedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** The drafted transfer kind. New values may be added; clients must handle unknown values. */
  readonly kind: "transfer" | "distribution" | "nft_transfer" | (string & {});
  /** Destination address. */
  readonly to_address: string;
  /** Token contract address (kind transfer). */
  readonly asset_token_address?: string;
  /** Amount in token base units as an integer string (kind transfer). */
  readonly amount?: string;
  /** Number of distribution legs (kind distribution). */
  readonly leg_count?: number;
  /** Token id of the transferred NFT (kind nft_transfer). */
  readonly nft_token_id?: string;
  /** Safe transaction hash the signers sign. */
  readonly safe_tx_hash: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.executed` event: The treasury transfer submitted for execution. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferExecutedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** XKOVA Relayer queue id of the execution. */
  readonly execute_tx_queue_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.failed` event: The treasury transfer whose execution failed. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferFailedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** The transfer kind. New values may be added; clients must handle unknown values. */
  readonly kind: "transfer" | "add_signer" | "remove_signer" | "change_threshold" | "distribution" | "nft_transfer" | (string & {});
  /** Execution transaction hash, when known. */
  readonly execute_tx_hash: string | null;
  /** Execution block, when known. */
  readonly block_number?: number | null;
  /** Failure description, when known. */
  readonly error_message: string | null;
  /** Final XKOVA Relayer status of the execution, for example `mined-reverted`. */
  readonly queue_status: string;
  /** Whether the transfer may be retried. */
  readonly retryable?: boolean;
  /** Safe revert code, when the Safe reverted with one. */
  readonly safe_revert_code?: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.ready_to_execute` event: The treasury transfer that reached its signature threshold. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferReadyToExecuteWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.transfer.signed` event: The treasury transfer that received a signature. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryTransferSignedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury transfer id (prefixed public id, `trf_`). */
  readonly resource_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly treasury_wallet_id: string;
  /** The signing staff member id (prefixed public id, `stf_`). */
  readonly signer_staff_id: string;
  /** Signatures collected so far. */
  readonly signature_count: number;
  /** Signatures required. */
  readonly threshold: number;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.wallet.decommissioned` event: The decommissioned treasury wallet. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryWalletDecommissionedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly resource_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.wallet.deploy_confirmed` event: The treasury Safe whose deployment confirmed on-chain. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryWalletDeployConfirmedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly resource_id: string;
  /** Safe address. */
  readonly address: string;
  /** Deployment transaction hash. */
  readonly deploy_tx_hash: string;
  /** Deployment block, when known. */
  readonly block_number: number | null;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.wallet.deploy_failed` event: The treasury Safe whose deployment failed. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryWalletDeployFailedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly resource_id: string;
  /** Predicted Safe address. */
  readonly address: string;
  /** Deployment transaction hash, when it was mined. */
  readonly deploy_tx_hash?: string;
  /** Failure description, when known. */
  readonly error_message: string | null;
  /** Final XKOVA Relayer status of the deployment, for example `mined-reverted`. */
  readonly queue_status: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.wallet.deploy_initiated` event: The treasury Safe whose deployment was submitted. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryWalletDeployInitiatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly resource_id: string;
  /** Raw uuid of the XKOVA chain record (not an EVM chain id). */
  readonly chain_id: string;
  /** Predicted Safe address. */
  readonly address: string;
  /** Signature threshold. */
  readonly threshold: number;
  /** XKOVA Relayer queue id of the deployment. */
  readonly deploy_tx_queue_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `treasury.wallet.designated_revenue` event: The treasury wallet designated as the workspace revenue treasury. New fields may be added; clients must ignore fields they do not know. */
export interface TreasuryWalletDesignatedRevenueWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The treasury wallet id (prefixed public id, `vlt_`). */
  readonly resource_id: string;
  /** Safe address. */
  readonly address: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `verification.holder.expired` event: The account holder whose verification lapsed. New fields may be added; clients must ignore fields they do not know. */
export interface VerificationHolderExpiredWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The account holder id (prefixed public id, `ah_`). */
  readonly account_holder_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `verification.holder.rejected` event: The account holder that failed verification. New fields may be added; clients must ignore fields they do not know. */
export interface VerificationHolderRejectedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The account holder id (prefixed public id, `ah_`). */
  readonly account_holder_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `verification.holder.verified` event: The account holder that passed verification. New fields may be added; clients must ignore fields they do not know. */
export interface VerificationHolderVerifiedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The account holder id (prefixed public id, `ah_`). */
  readonly account_holder_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `webhook.delivery.dlq` event: The webhook delivery that was dead-lettered. New fields may be added; clients must ignore fields they do not know. */
export interface WebhookDeliveryDlqWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The webhook endpoint id (prefixed public id, `whe_`). */
  readonly webhook_endpoint_id: string;
  /** The webhook delivery id (prefixed public id, `whd_`). */
  readonly webhook_delivery_id: string;
  /** Event name of the dead-lettered delivery. */
  readonly event: string;
  /** HTTP status of the last attempt; null when no response was received. */
  readonly last_status_code: number | null;
  /** Number of delivery attempts. */
  readonly attempt_count: number;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `webhook.endpoint.disabled` event: The disabled webhook endpoint. New fields may be added; clients must ignore fields they do not know. */
export interface WebhookEndpointDisabledWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The webhook endpoint id (prefixed public id, `whe_`). */
  readonly webhook_endpoint_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `webhook.secret.rotated` event: The webhook endpoint whose signing secret was rotated. New fields may be added; clients must ignore fields they do not know. */
export interface WebhookSecretRotatedWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** The webhook endpoint id (prefixed public id, `whe_`). */
  readonly webhook_endpoint_id: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** `data` of the `webhook.test` event: A test delivery requested from the endpoint test action. New fields may be added; clients must ignore fields they do not know. */
export interface WebhookTestWebhookData {
  /** Raw uuid of the workspace the event belongs to (present on every delivered event). */
  readonly workspace_id: string;
  /** Human-readable test message. */
  readonly message: string;
  /** Fields added in a later minor release. */
  readonly [field: string]: unknown;
}

/** Event-name to `data` type map. */
export interface WebhookEventDataMap {
  "claim.initiated": ClaimInitiatedWebhookData;
  "claim.otp_sent": ClaimOtpSentWebhookData;
  "claim.otp_verified": ClaimOtpVerifiedWebhookData;
  "claim.resolved": ClaimResolvedWebhookData;
  "compliance.case.closed": ComplianceCaseClosedWebhookData;
  "compliance.case.opened": ComplianceCaseOpenedWebhookData;
  "escrow.cancelled": EscrowCancelledWebhookData;
  "escrow.claimed": EscrowClaimedWebhookData;
  "escrow.confirmed": EscrowConfirmedWebhookData;
  "escrow.created": EscrowCreatedWebhookData;
  "escrow.expired": EscrowExpiredWebhookData;
  "invoice.payment_failed": InvoicePaymentFailedWebhookData;
  "payment_request.approved": PaymentRequestApprovedWebhookData;
  "payment_request.cancelled": PaymentRequestCancelledWebhookData;
  "payment_request.created": PaymentRequestCreatedWebhookData;
  "payment_request.declined": PaymentRequestDeclinedWebhookData;
  "payment_request.expired": PaymentRequestExpiredWebhookData;
  "payment_request.remind_sent": PaymentRequestRemindSentWebhookData;
  "payment.blocked": PaymentBlockedWebhookData;
  "payment.cancelled": PaymentCancelledWebhookData;
  "payment.confirmed": PaymentConfirmedWebhookData;
  "payment.created": PaymentCreatedWebhookData;
  "payment.failed": PaymentFailedWebhookData;
  "subscription.reinstated": SubscriptionReinstatedWebhookData;
  "subscription.restricted": SubscriptionRestrictedWebhookData;
  "tokenization.operation.confirmed": TokenizationOperationConfirmedWebhookData;
  "tokenization.operation.failed": TokenizationOperationFailedWebhookData;
  "treasury.revenue_change.created": TreasuryRevenueChangeCreatedWebhookData;
  "treasury.revenue_change.signed": TreasuryRevenueChangeSignedWebhookData;
  "treasury.revenue_designation_changed": TreasuryRevenueDesignationChangedWebhookData;
  "treasury.transfer.cancelled": TreasuryTransferCancelledWebhookData;
  "treasury.transfer.confirmed": TreasuryTransferConfirmedWebhookData;
  "treasury.transfer.drafted": TreasuryTransferDraftedWebhookData;
  "treasury.transfer.executed": TreasuryTransferExecutedWebhookData;
  "treasury.transfer.failed": TreasuryTransferFailedWebhookData;
  "treasury.transfer.ready_to_execute": TreasuryTransferReadyToExecuteWebhookData;
  "treasury.transfer.signed": TreasuryTransferSignedWebhookData;
  "treasury.wallet.decommissioned": TreasuryWalletDecommissionedWebhookData;
  "treasury.wallet.deploy_confirmed": TreasuryWalletDeployConfirmedWebhookData;
  "treasury.wallet.deploy_failed": TreasuryWalletDeployFailedWebhookData;
  "treasury.wallet.deploy_initiated": TreasuryWalletDeployInitiatedWebhookData;
  "treasury.wallet.designated_revenue": TreasuryWalletDesignatedRevenueWebhookData;
  "verification.holder.expired": VerificationHolderExpiredWebhookData;
  "verification.holder.rejected": VerificationHolderRejectedWebhookData;
  "verification.holder.verified": VerificationHolderVerifiedWebhookData;
  "webhook.delivery.dlq": WebhookDeliveryDlqWebhookData;
  "webhook.endpoint.disabled": WebhookEndpointDisabledWebhookData;
  "webhook.secret.rotated": WebhookSecretRotatedWebhookData;
  "webhook.test": WebhookTestWebhookData;
}

/** A webhook event name in this SDK release's catalog. */
export type WebhookEventType = keyof WebhookEventDataMap;

/** The `data` of a webhook event by name. */
export type WebhookEventData<T extends WebhookEventType> = WebhookEventDataMap[T];

/** The webhook envelope fields shared by every event. */
export interface WebhookEnvelopeBase {
  /** Stable event id (constant across delivery retries). */
  readonly id: string;
  /** The registered schema version for this event type. */
  readonly version: string;
  readonly created_at: string;
  /** The originating workspace's mode, for workspace-scoped events. */
  readonly environment?: 'sandbox' | 'production' | (string & {});
  readonly resource_type: string;
  readonly resource_id: string;
  readonly actor: { readonly type: string };
}

/** A parsed webhook body, discriminated on `type`. Verify the raw body with verifyWebhookSignature before parsing. */
export type WebhookEvent = {
  [T in WebhookEventType]: WebhookEnvelopeBase & { readonly type: T; readonly data: WebhookEventDataMap[T] };
}[WebhookEventType];
