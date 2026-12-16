// Generated from the XKOVA lifecycle declarations. Do not edit directly.
/**
 * Public lifecycle metadata for XKOVA API status fields, with helpers that read it.
 *
 * Each entry is keyed by the status enum's name in the API reference, for example
 * `PaymentStatus` or `StatusCanonical`, and lists:
 * - `states`: every status value this release knows;
 * - `terminal`: values the resource never leaves on its own;
 * - `success`: values that mean the operation succeeded. A success value that is not terminal is
 *   provisional: the resource can still leave it (a confirmed payment can become reorg_detected);
 * - `halted`: non-terminal values from which the resource does not progress without an outside
 *   action, such as a staff review or recovery;
 * - `presentation`: a Title Case label, a tone and a short description for status badges.
 *
 * Versioning policy: adding a status value is a minor release; removing or renaming one is a
 * major release. Response status fields are typed `KnownStatus | (string & {})`, so a newer API
 * can return a value this release does not know. An unknown value is never success and never
 * terminal; handle it as "still in progress, check again", not as a failure or a completion.
 */

export type LifecycleTone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

export interface LifecyclePresentation {
  readonly label: string;
  readonly tone: LifecycleTone;
  readonly description?: string;
}

export interface LifecycleMetadata {
  readonly states: readonly string[];
  readonly terminal: readonly string[];
  readonly success: readonly string[];
  readonly halted: readonly string[];
  readonly presentation: { readonly [state: string]: LifecyclePresentation };
}

export const LIFECYCLES = {
  /** `AccountHolderState` */
  AccountHolderState: {
    states: ['active', 'held', 'provisioning_failed', 'closed', 'closed_uncooperative'],
    terminal: ['closed', 'closed_uncooperative'],
    success: ['active'],
    halted: ['held', 'provisioning_failed'],
    presentation: {
      active: { label: 'Active', tone: 'success', description: 'The member can send and receive.' },
      held: {
        label: 'Held',
        tone: 'warning',
        description: 'Outbound activity is frozen by a compliance hold.',
      },
      provisioning_failed: {
        label: 'Provisioning Failed',
        tone: 'danger',
        description: 'Custody provisioning never completed.',
      },
      closed: { label: 'Closed', tone: 'neutral', description: 'The membership is closed.' },
      closed_uncooperative: {
        label: 'Closed Uncooperative',
        tone: 'danger',
        description: 'The membership is closed with funds held pending legal process.',
      },
    },
  },
  /** `CertifiedFlowStatus` */
  CertifiedFlowStatus: {
    states: ['uncertified', 'certified', 'stale', 'revoked'],
    terminal: ['revoked'],
    success: ['certified'],
    halted: [],
    presentation: {
      uncertified: {
        label: 'Uncertified',
        tone: 'neutral',
        description: 'No runtime run has proved this flow on this deployment.',
      },
      certified: {
        label: 'Certified',
        tone: 'success',
        description: 'A runtime run proved this flow on this exact deployment.',
      },
      stale: {
        label: 'Stale',
        tone: 'warning',
        description: 'The recorded evidence no longer describes the deployment.',
      },
      revoked: {
        label: 'Revoked',
        tone: 'danger',
        description: 'Certification was withdrawn after an adverse finding.',
      },
    },
  },
  /** `CustomerTokenStatus` */
  CustomerTokenStatus: {
    states: [
      'pending_deploy',
      'awaiting_admin_setup',
      'active',
      'paused',
      'deprecated',
      'failed_resumable',
      'failed_terminal',
    ],
    terminal: ['deprecated', 'failed_terminal'],
    success: ['active'],
    halted: ['awaiting_admin_setup', 'paused', 'failed_resumable'],
    presentation: {
      pending_deploy: {
        label: 'Deploying',
        tone: 'info',
        description: 'The token contracts are being deployed.',
      },
      awaiting_admin_setup: {
        label: 'Awaiting Admin Setup',
        tone: 'warning',
        description: 'The token is deployed and waiting for administrator setup.',
      },
      active: {
        label: 'Active',
        tone: 'success',
        description: 'The token is deployed and available.',
      },
      paused: { label: 'Paused', tone: 'warning', description: 'Token transfers are paused.' },
      deprecated: {
        label: 'Deprecated',
        tone: 'neutral',
        description: 'The token is retired from XKOVA catalogs; it remains on-chain.',
      },
      failed_resumable: {
        label: 'Deploy Failed',
        tone: 'warning',
        description: 'A deploy step did not execute; the deploy can be resumed.',
      },
      failed_terminal: {
        label: 'Deploy Reverted',
        tone: 'danger',
        description: 'A deploy transaction reverted on-chain; deploy a new token.',
      },
    },
  },
  /** `DataExportState` */
  DataExportState: {
    states: ['queued', 'processing', 'ready', 'expired', 'failed'],
    terminal: ['expired', 'failed'],
    success: ['ready'],
    halted: [],
    presentation: {
      queued: {
        label: 'Queued',
        tone: 'neutral',
        description: 'Export requested; not yet started.',
      },
      processing: {
        label: 'Processing',
        tone: 'info',
        description: 'The export bundle is being built.',
      },
      ready: { label: 'Ready', tone: 'success', description: 'The export is ready to download.' },
      expired: { label: 'Expired', tone: 'neutral', description: 'The download link has expired.' },
      failed: { label: 'Failed', tone: 'danger', description: 'The export could not be built.' },
    },
  },
  /** `DistributionPayoutState` */
  DistributionPayoutState: {
    states: ['pending', 'relayed', 'settled', 'failed'],
    terminal: ['settled', 'failed'],
    success: ['settled'],
    halted: [],
    presentation: {
      pending: {
        label: 'Pending',
        tone: 'neutral',
        description: 'Awaiting execution of the distribution.',
      },
      relayed: {
        label: 'Relayed',
        tone: 'info',
        description: 'The batched transfer was submitted on-chain.',
      },
      settled: { label: 'Settled', tone: 'success', description: 'Paid on-chain.' },
      failed: { label: 'Failed', tone: 'danger', description: 'Withheld or not paid.' },
    },
  },
  /** `EscrowState` */
  EscrowState: {
    states: ['pending_approval', 'pending', 'claimed', 'cancelled', 'expired'],
    terminal: ['claimed', 'cancelled', 'expired'],
    success: ['claimed'],
    halted: [],
    presentation: {
      pending_approval: {
        label: 'Awaiting Approval',
        tone: 'info',
        description: 'Held until the required approvers sign off.',
      },
      pending: {
        label: 'Pending',
        tone: 'info',
        description: 'Funds are escrowed and waiting for the recipient to claim.',
      },
      claimed: {
        label: 'Claimed',
        tone: 'success',
        description: 'The recipient received the funds.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The funds were returned to the sender.',
      },
      expired: {
        label: 'Expired',
        tone: 'neutral',
        description: 'The claim window closed and the funds were returned to the sender.',
      },
    },
  },
  /** `FeeScheduleStatus` */
  FeeScheduleStatus: {
    states: ['draft', 'committed', 'superseded'],
    terminal: ['superseded'],
    success: ['committed'],
    halted: [],
    presentation: {
      draft: { label: 'Draft', tone: 'neutral', description: 'Not yet in effect.' },
      committed: {
        label: 'Committed',
        tone: 'success',
        description: 'The schedule in effect for this workspace.',
      },
      superseded: {
        label: 'Superseded',
        tone: 'neutral',
        description: 'Replaced by a later committed schedule.',
      },
    },
  },
  /** `FundingRequestState` */
  FundingRequestState: {
    states: ['pending_compliance', 'pending_issuance', 'settled', 'failed'],
    terminal: ['settled', 'failed'],
    success: ['settled'],
    halted: [],
    presentation: {
      pending_compliance: {
        label: 'In Review',
        tone: 'info',
        description: 'Compliance screening is running or the request is held for review.',
      },
      pending_issuance: {
        label: 'Processing',
        tone: 'info',
        description: 'The stablecoin is being issued.',
      },
      settled: {
        label: 'Completed',
        tone: 'success',
        description: 'The stablecoin was delivered.',
      },
      failed: { label: 'Failed', tone: 'danger', description: 'The request did not complete.' },
    },
  },
  /** `HostedTransferStatus` */
  HostedTransferStatus: {
    states: ['unstarted', 'ready', 'review', 'signed', 'cancelled', 'completed', 'expired'],
    terminal: ['completed'],
    success: ['completed'],
    halted: [],
    presentation: {
      unstarted: {
        label: 'Unstarted',
        tone: 'neutral',
        description: 'No hosted transfer was started.',
      },
      ready: { label: 'Ready', tone: 'info', description: 'The hosted transfer is ready to open.' },
      review: {
        label: 'Review',
        tone: 'info',
        description: 'The member is reviewing the transfer.',
      },
      signed: {
        label: 'Signed',
        tone: 'info',
        description: 'The member signed and the transfer awaits relay.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The member cancelled the hosted transfer.',
      },
      completed: {
        label: 'Completed',
        tone: 'success',
        description: 'The signed transfer was relayed.',
      },
      expired: {
        label: 'Expired',
        tone: 'warning',
        description: 'The hosted transfer expired before it completed.',
      },
    },
  },
  /** `IntegrationGatewayStatus` */
  IntegrationGatewayStatus: {
    states: ['registered', 'active', 'disabled'],
    terminal: [],
    success: ['active'],
    halted: ['disabled'],
    presentation: {
      registered: {
        label: 'Registered',
        tone: 'neutral',
        description: 'Gateway registered; not yet active for ramps.',
      },
      active: {
        label: 'Active',
        tone: 'success',
        description: "Gateway in use for the workspace's fiat leg.",
      },
      disabled: {
        label: 'Disabled',
        tone: 'warning',
        description: 'Gateway disabled by an operator.',
      },
    },
  },
  /** `MemberPaymentRecoveryState` */
  MemberPaymentRecoveryState: {
    states: [
      'on_hold',
      'awaiting_approval',
      'approval_expired',
      'processing',
      'completed',
      'cancelled',
      'failed',
    ],
    terminal: ['completed', 'cancelled'],
    success: ['completed'],
    halted: ['on_hold', 'approval_expired'],
    presentation: {
      on_hold: {
        label: 'On Hold',
        tone: 'warning',
        description: 'The payment is held for review.',
      },
      awaiting_approval: {
        label: 'Awaiting Approval',
        tone: 'info',
        description: "The payment waits for the member's signature.",
      },
      approval_expired: {
        label: 'Approval Expired',
        tone: 'warning',
        description: 'The signing deadline passed before the member signed.',
      },
      processing: {
        label: 'Processing',
        tone: 'info',
        description: 'The payment is being settled.',
      },
      completed: { label: 'Completed', tone: 'success', description: 'The payment settled.' },
      cancelled: { label: 'Cancelled', tone: 'neutral', description: 'The payment was cancelled.' },
      failed: { label: 'Failed', tone: 'danger', description: 'The payment failed.' },
    },
  },
  /** `MemberProductEnrollmentStatus` */
  MemberProductEnrollmentStatus: {
    states: ['not_opened', 'setup_required', 'opening', 'active', 'requires_review'],
    terminal: [],
    success: ['active'],
    halted: ['requires_review'],
    presentation: {
      not_opened: {
        label: 'Not Opened',
        tone: 'neutral',
        description: 'The member has not enrolled in the product.',
      },
      setup_required: {
        label: 'Setup Required',
        tone: 'warning',
        description: 'The member must finish setup before the product opens.',
      },
      opening: {
        label: 'Opening',
        tone: 'info',
        description: 'The product is opening while the sandbox credit settles.',
      },
      active: { label: 'Active', tone: 'success', description: 'The product is open.' },
      requires_review: {
        label: 'Requires Review',
        tone: 'warning',
        description: 'The sandbox credit needs operator review.',
      },
    },
  },
  /** `MerchantRoleState` */
  MerchantRoleState: {
    states: ['none', 'pending_review', 'approved', 'rejected', 'revoked'],
    terminal: ['revoked'],
    success: ['approved'],
    halted: ['rejected'],
    presentation: {
      none: {
        label: 'None',
        tone: 'neutral',
        description: 'The member has not applied for a merchant role.',
      },
      pending_review: {
        label: 'Pending Review',
        tone: 'info',
        description: 'The merchant application awaits review.',
      },
      approved: {
        label: 'Approved',
        tone: 'success',
        description: 'The member may accept merchant payments.',
      },
      rejected: {
        label: 'Rejected',
        tone: 'danger',
        description: 'The merchant application was rejected.',
      },
      revoked: { label: 'Revoked', tone: 'neutral', description: 'The merchant role was revoked.' },
    },
  },
  /** `OffRampRequestState` */
  OffRampRequestState: {
    states: [
      'pending_compliance',
      'pending_burn',
      'awaiting_institution_credit',
      'fiat_owed',
      'settled',
      'failed',
    ],
    terminal: ['settled', 'failed'],
    success: ['settled'],
    halted: ['fiat_owed'],
    presentation: {
      pending_compliance: {
        label: 'In Review',
        tone: 'info',
        description: 'Compliance screening is running or the request is held for review.',
      },
      pending_burn: {
        label: 'Awaiting Burn',
        tone: 'info',
        description: 'Waiting for the stablecoin to be returned and verified on-chain.',
      },
      awaiting_institution_credit: {
        label: 'Crediting Account',
        tone: 'info',
        description: 'The partner released the funds and the account credit is pending.',
      },
      fiat_owed: {
        label: 'Fiat Owed',
        tone: 'warning',
        description:
          'The stablecoin was redeemed but the account credit failed; the member is owed the fiat until an operator records the payout.',
      },
      settled: {
        label: 'Completed',
        tone: 'success',
        description: "The member's account was credited.",
      },
      failed: { label: 'Failed', tone: 'danger', description: 'The request did not complete.' },
    },
  },
  /** `PaymentRequestState` */
  PaymentRequestState: {
    states: ['pending', 'approved', 'declined', 'expired', 'cancelled'],
    terminal: ['approved', 'declined', 'expired', 'cancelled'],
    success: ['approved'],
    halted: [],
    presentation: {
      pending: { label: 'Pending', tone: 'info', description: 'Waiting for the payer to respond.' },
      approved: {
        label: 'Approved',
        tone: 'success',
        description: 'The payer approved and a payment was created.',
      },
      declined: {
        label: 'Declined',
        tone: 'neutral',
        description: 'The payer declined the request.',
      },
      expired: {
        label: 'Expired',
        tone: 'neutral',
        description: 'The payer did not respond before the request expired.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The requester withdrew the request.',
      },
    },
  },
  /** `PaymentStatus` */
  PaymentStatus: {
    states: [
      'pending_quote',
      'pending_compliance',
      'pending_approval',
      'pending_confirm',
      'pending_sign',
      'submission_pending',
      'submission_unknown',
      'on_chain_pending',
      'confirmed',
      'reorg_detected',
      'blocked',
      'failed',
      'cancelled',
    ],
    terminal: ['reorg_detected', 'blocked', 'failed', 'cancelled'],
    success: ['confirmed'],
    halted: [],
    presentation: {
      pending_quote: {
        label: 'Quoting',
        tone: 'neutral',
        description: 'The fee quote is being computed.',
      },
      pending_compliance: {
        label: 'In Review',
        tone: 'info',
        description: 'Compliance screening is running or the payment is held for review.',
      },
      pending_approval: {
        label: 'Awaiting Approval',
        tone: 'info',
        description: 'Held until the required approvers sign off.',
      },
      pending_confirm: {
        label: 'Awaiting Confirmation',
        tone: 'info',
        description: 'Held until an authorized staff member confirms it.',
      },
      pending_sign: {
        label: 'Awaiting Signature',
        tone: 'info',
        description: 'Waiting for the sender to sign.',
      },
      submission_pending: {
        label: 'Submitting',
        tone: 'info',
        description: 'Signed and queued for submission to the network.',
      },
      submission_unknown: {
        label: 'Submitting',
        tone: 'warning',
        description: 'Submission outcome is being confirmed.',
      },
      on_chain_pending: {
        label: 'Processing',
        tone: 'info',
        description: 'Submitted and waiting for network confirmation.',
      },
      confirmed: { label: 'Completed', tone: 'success', description: 'Settled on the network.' },
      reorg_detected: {
        label: 'Reorg Detected',
        tone: 'danger',
        description:
          'The settling block was dropped by a chain reorganization and needs manual review.',
      },
      blocked: {
        label: 'Blocked',
        tone: 'danger',
        description: 'Blocked by compliance or workspace policy.',
      },
      failed: { label: 'Failed', tone: 'danger', description: 'The payment did not complete.' },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'Cancelled before it settled.',
      },
    },
  },
  /** `RecipientNotificationStatus` */
  RecipientNotificationStatus: {
    states: ['queued', 'sent', 'failed', 'cancelled'],
    terminal: ['sent', 'failed', 'cancelled'],
    success: ['sent'],
    halted: [],
    presentation: {
      queued: { label: 'Queued', tone: 'info', description: 'The email is waiting to be sent.' },
      sent: {
        label: 'Sent',
        tone: 'success',
        description: 'The email provider accepted the email.',
      },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'The email could not be sent in its delivery window.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The email was no longer needed.',
      },
    },
  },
  /** `RevenueTreasuryChangeState` */
  RevenueTreasuryChangeState: {
    states: ['open', 'partially_approved', 'ready_to_apply', 'applied', 'cancelled'],
    terminal: ['applied', 'cancelled'],
    success: ['applied'],
    halted: [],
    presentation: {
      open: {
        label: 'Open',
        tone: 'neutral',
        description: 'Awaiting attestations from the current revenue treasury signers.',
      },
      partially_approved: {
        label: 'Partially Approved',
        tone: 'info',
        description: 'Some attestations collected; the threshold is not yet met.',
      },
      ready_to_apply: {
        label: 'Ready To Apply',
        tone: 'info',
        description: 'Threshold met; awaiting an administrator to apply.',
      },
      applied: {
        label: 'Applied',
        tone: 'success',
        description: 'Earned fees now route to the new revenue treasury.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'Cancelled before it was applied.',
      },
    },
  },
  /** `RwaAssetSchemaVersionStatus` */
  RwaAssetSchemaVersionStatus: {
    states: ['draft', 'published'],
    terminal: ['published'],
    success: ['published'],
    halted: [],
    presentation: {
      draft: {
        label: 'Draft',
        tone: 'neutral',
        description: 'Editable; not yet usable for bindings.',
      },
      published: {
        label: 'Published',
        tone: 'success',
        description: 'Frozen and available for bindings.',
      },
    },
  },
  /** `RwaDistributionState` */
  RwaDistributionState: {
    states: ['draft', 'snapshotting', 'funding', 'paying', 'completed', 'failed'],
    terminal: ['completed', 'failed'],
    success: ['completed'],
    halted: [],
    presentation: {
      draft: {
        label: 'Draft',
        tone: 'neutral',
        description: 'Payouts computed from the snapshot; no money has moved.',
      },
      snapshotting: {
        label: 'Snapshotting',
        tone: 'info',
        description: 'Taking the cap-table snapshot.',
      },
      funding: { label: 'Funding', tone: 'info', description: 'Funding the payout.' },
      paying: {
        label: 'Paying',
        tone: 'info',
        description: 'The batched treasury transfer is awaiting signatures or settlement.',
      },
      completed: {
        label: 'Completed',
        tone: 'success',
        description: 'The treasury transfer confirmed and payouts settled.',
      },
      failed: { label: 'Failed', tone: 'danger', description: 'No payout was made.' },
    },
  },
  /** `RwaSchemaRebindStatus` */
  RwaSchemaRebindStatus: {
    states: ['proposed', 'dry_run_failed', 'dry_run_passed', 'attested', 'committed', 'failed'],
    terminal: ['committed', 'failed'],
    success: ['committed'],
    halted: ['dry_run_failed'],
    presentation: {
      proposed: {
        label: 'Proposed',
        tone: 'neutral',
        description: 'The rebind is recorded and awaits a dry run.',
      },
      dry_run_failed: {
        label: 'Dry Run Failed',
        tone: 'warning',
        description: 'At least one token fails the target schema; the dry run can be repeated.',
      },
      dry_run_passed: {
        label: 'Dry Run Passed',
        tone: 'info',
        description: 'Every token satisfies the target schema; ready to attest.',
      },
      attested: {
        label: 'Attested',
        tone: 'info',
        description: 'The proposal digest is signed; ready to commit.',
      },
      committed: {
        label: 'Committed',
        tone: 'success',
        description: 'Bindings moved and metadata re-committed.',
      },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'The attestation did not verify at commit; nothing was written.',
      },
    },
  },
  /** `SandboxMemberCreditStatus` */
  SandboxMemberCreditStatus: {
    states: ['pending', 'submitted', 'settled', 'requires_review'],
    terminal: ['settled'],
    success: ['settled'],
    halted: [],
    presentation: {
      pending: {
        label: 'Pending',
        tone: 'info',
        description: 'The credit is queued for submission.',
      },
      submitted: {
        label: 'Submitted',
        tone: 'info',
        description: 'The mint was submitted and awaits a verified receipt.',
      },
      settled: {
        label: 'Settled',
        tone: 'success',
        description: 'The mint receipt was verified on-chain.',
      },
      requires_review: {
        label: 'Requires Review',
        tone: 'warning',
        description: 'The credit needs operator review.',
      },
    },
  },
  /** `StaffMpcWalletProviderResolution` */
  StaffMpcWalletProviderResolution: {
    states: ['pending', 'resolved', 'review_required'],
    terminal: ['resolved'],
    success: ['resolved'],
    halted: ['review_required'],
    presentation: {
      pending: {
        label: 'Pending',
        tone: 'info',
        description: 'The wallet identity is still being resolved.',
      },
      resolved: {
        label: 'Resolved',
        tone: 'success',
        description: 'The wallet identity is resolved; continue enrollment.',
      },
      review_required: {
        label: 'Review Required',
        tone: 'danger',
        description: 'The wallet identity could not be resolved and needs review.',
      },
    },
  },
  /** `StaffMpcWalletState` */
  StaffMpcWalletState: {
    states: ['pending_provisioning', 'active', 'decommissioned'],
    terminal: ['active', 'decommissioned'],
    success: ['active'],
    halted: [],
    presentation: {
      pending_provisioning: {
        label: 'Pending Provisioning',
        tone: 'info',
        description: 'The signing wallet is being prepared and is not yet registered.',
      },
      active: {
        label: 'Active',
        tone: 'success',
        description: 'The signing wallet is registered and can sign.',
      },
      decommissioned: {
        label: 'Decommissioned',
        tone: 'neutral',
        description: 'The signing wallet is retired and can no longer sign.',
      },
    },
  },
  /** `StatusCanonical` */
  StatusCanonical: {
    states: ['queued', 'pending', 'success', 'failed'],
    terminal: ['failed'],
    success: ['success'],
    halted: [],
    presentation: {
      queued: { label: 'Queued', tone: 'neutral', description: 'Accepted and not yet executing.' },
      pending: { label: 'Pending', tone: 'info', description: 'Executing on the network.' },
      success: { label: 'Success', tone: 'success', description: 'Settled.' },
      failed: { label: 'Failed', tone: 'danger', description: 'Did not complete.' },
    },
  },
  /** `TenantStatus` */
  TenantStatus: {
    states: ['provisioning', 'active', 'read_only', 'suspended'],
    terminal: [],
    success: ['active'],
    halted: ['read_only', 'suspended'],
    presentation: {
      provisioning: {
        label: 'Provisioning',
        tone: 'info',
        description: 'Tenant created; awaiting its first staff sign-in.',
      },
      active: { label: 'Active', tone: 'success', description: 'Tenant operating normally.' },
      read_only: {
        label: 'Read Only',
        tone: 'warning',
        description: 'Billing is past due; outbound money movement is blocked.',
      },
      suspended: {
        label: 'Suspended',
        tone: 'danger',
        description: 'Tenant suspended by the platform.',
      },
    },
  },
  /** `TierUpliftStatus` */
  TierUpliftStatus: {
    states: ['not_requested', 'pending', 'passed', 'failed'],
    terminal: [],
    success: ['passed'],
    halted: [],
    presentation: {
      not_requested: {
        label: 'Not Requested',
        tone: 'neutral',
        description: 'No tier 2 uplift was requested.',
      },
      pending: {
        label: 'Pending',
        tone: 'info',
        description: 'The tier 2 uplift is under review.',
      },
      passed: {
        label: 'Passed',
        tone: 'success',
        description: 'The holder passed the tier 2 uplift.',
      },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'The holder did not pass the tier 2 uplift.',
      },
    },
  },
  /** `TokenizationOperationStatus` */
  TokenizationOperationStatus: {
    states: ['pending_sign', 'submission_pending', 'relayed', 'confirmed', 'reverted', 'failed'],
    terminal: ['confirmed', 'reverted', 'failed'],
    success: ['confirmed'],
    halted: [],
    presentation: {
      pending_sign: {
        label: 'Pending Signatures',
        tone: 'info',
        description: 'Waiting for the required signatures, or queued for the relayer.',
      },
      submission_pending: {
        label: 'Submission Pending',
        tone: 'info',
        description: 'Committed and waiting to be sent to the network.',
      },
      relayed: {
        label: 'Relayed',
        tone: 'info',
        description: 'Sent to the network and awaiting an on-chain result.',
      },
      confirmed: {
        label: 'Confirmed',
        tone: 'success',
        description: 'Executed successfully on-chain.',
      },
      reverted: {
        label: 'Reverted',
        tone: 'danger',
        description: 'Executed on-chain and reverted.',
      },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'Did not execute, or was cancelled before submission.',
      },
    },
  },
  /** `TreasurySignerState` */
  TreasurySignerState: {
    states: ['pending_add', 'active', 'pending_remove', 'removed'],
    terminal: ['removed'],
    success: ['active'],
    halted: [],
    presentation: {
      pending_add: {
        label: 'Pending Add',
        tone: 'info',
        description: 'The signer is being added on-chain.',
      },
      active: { label: 'Active', tone: 'success', description: 'A current Safe owner.' },
      pending_remove: {
        label: 'Pending Remove',
        tone: 'warning',
        description: 'The signer is being removed on-chain.',
      },
      removed: { label: 'Removed', tone: 'neutral', description: 'No longer a Safe owner.' },
    },
  },
  /** `TreasuryTransferState` */
  TreasuryTransferState: {
    states: [
      'drafted',
      'partially_signed',
      'ready_to_execute',
      'submission_pending',
      'submitted',
      'confirmed',
      'failed',
      'cancelled',
    ],
    terminal: ['confirmed', 'failed', 'cancelled'],
    success: ['confirmed'],
    halted: [],
    presentation: {
      drafted: {
        label: 'Drafted',
        tone: 'neutral',
        description: 'Awaiting signatures from the vault signers.',
      },
      partially_signed: {
        label: 'Partially Signed',
        tone: 'info',
        description: 'Some signatures collected; the threshold is not yet met.',
      },
      ready_to_execute: {
        label: 'Ready To Execute',
        tone: 'info',
        description: 'Threshold met; awaiting execution.',
      },
      submission_pending: {
        label: 'Submitting',
        tone: 'info',
        description: 'Execution committed; the relay is being dispatched.',
      },
      submitted: {
        label: 'Submitted',
        tone: 'info',
        description: 'Submitted on-chain; awaiting confirmation.',
      },
      confirmed: { label: 'Confirmed', tone: 'success', description: 'Executed on-chain.' },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'Execution failed; a retryable failure can be executed again.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'Cancelled before execution.',
      },
    },
  },
  /** `TreasuryWalletState` */
  TreasuryWalletState: {
    states: ['deploying', 'active', 'decommissioned'],
    terminal: ['decommissioned'],
    success: ['active'],
    halted: [],
    presentation: {
      deploying: {
        label: 'Deploying',
        tone: 'info',
        description: 'The Safe deployment is in progress.',
      },
      active: { label: 'Active', tone: 'success', description: 'Deployed and usable.' },
      decommissioned: {
        label: 'Decommissioned',
        tone: 'neutral',
        description: 'Retired; no longer used.',
      },
    },
  },
  /** `VerificationGateStatus` */
  VerificationGateStatus: {
    states: ['not_required', 'unverified', 'in_progress', 'verified', 'rejected', 'expired'],
    terminal: [],
    success: ['verified', 'not_required'],
    halted: ['unverified', 'rejected', 'expired'],
    presentation: {
      not_required: {
        label: 'Not Required',
        tone: 'neutral',
        description: 'No verification policy applies to this member.',
      },
      unverified: {
        label: 'Unverified',
        tone: 'warning',
        description: 'Verification is required and has not started.',
      },
      in_progress: {
        label: 'In Progress',
        tone: 'info',
        description: 'A verification is under way or awaiting officer review.',
      },
      verified: {
        label: 'Verified',
        tone: 'success',
        description: 'The member passed verification.',
      },
      rejected: { label: 'Rejected', tone: 'danger', description: 'Verification was rejected.' },
      expired: {
        label: 'Expired',
        tone: 'warning',
        description: 'The verification lapsed and must be repeated.',
      },
    },
  },
  /** `WalletMonitoringStatus` */
  WalletMonitoringStatus: {
    states: ['pending_live', 'catching_up', 'ready', 'halted'],
    terminal: ['ready'],
    success: ['ready'],
    halted: ['halted'],
    presentation: {
      pending_live: {
        label: 'Pending',
        tone: 'info',
        description: 'Monitoring is being set up for this address.',
      },
      catching_up: {
        label: 'Catching Up',
        tone: 'info',
        description: 'Recent activity is still being observed.',
      },
      ready: { label: 'Ready', tone: 'success', description: 'The address is fully monitored.' },
      halted: { label: 'Halted', tone: 'warning', description: 'Monitoring coverage has stalled.' },
    },
  },
  /** `WalletProvisioningStatus` */
  WalletProvisioningStatus: {
    states: [
      'pending',
      'processing',
      'reconciling',
      'retry',
      'ready',
      'paused',
      'manual_review',
      'cancelled',
    ],
    terminal: ['cancelled'],
    success: ['ready'],
    halted: ['paused', 'manual_review'],
    presentation: {
      pending: { label: 'Pending', tone: 'info', description: 'Wallet provisioning is queued.' },
      processing: {
        label: 'Provisioning',
        tone: 'info',
        description: 'Wallets are being provisioned.',
      },
      reconciling: {
        label: 'Reconciling',
        tone: 'warning',
        description: 'Confirming the provider outcome before continuing.',
      },
      retry: {
        label: 'Retrying',
        tone: 'warning',
        description: 'A provisioning attempt failed and will be retried.',
      },
      ready: {
        label: 'Ready',
        tone: 'success',
        description: 'Wallets are provisioned for every applicable chain.',
      },
      paused: { label: 'Paused', tone: 'warning', description: 'The account holder is on hold.' },
      manual_review: {
        label: 'Manual Review',
        tone: 'danger',
        description: 'The provider outcome needs operator review.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The account holder was closed.',
      },
    },
  },
  /** `WalletReadinessStatus` */
  WalletReadinessStatus: {
    states: ['not_registered', 'provisioning', 'ready'],
    terminal: [],
    success: ['ready'],
    halted: [],
    presentation: {
      not_registered: {
        label: 'Not Registered',
        tone: 'neutral',
        description: 'The member has no wallet yet.',
      },
      provisioning: {
        label: 'Provisioning',
        tone: 'info',
        description:
          'A wallet is being created or registered for monitoring, or monitoring on one chain is catching up.',
      },
      ready: {
        label: 'Ready',
        tone: 'success',
        description: 'Every wallet of the member is ready to use.',
      },
    },
  },
  /** `WalletState` */
  WalletState: {
    states: ['active', 'decommissioned'],
    terminal: ['decommissioned'],
    success: [],
    halted: [],
    presentation: {
      active: {
        label: 'Active',
        tone: 'success',
        description: 'The wallet sends and receives through XKOVA.',
      },
      decommissioned: {
        label: 'Decommissioned',
        tone: 'neutral',
        description: 'The wallet was retired and is no longer used.',
      },
    },
  },
  /** `WebhookDeliveryStatus` */
  WebhookDeliveryStatus: {
    states: ['pending', 'delivered', 'failed', 'dlq'],
    terminal: ['delivered', 'failed', 'dlq'],
    success: ['delivered'],
    halted: [],
    presentation: {
      pending: {
        label: 'Pending',
        tone: 'info',
        description: 'Queued or waiting for its next retry.',
      },
      delivered: {
        label: 'Delivered',
        tone: 'success',
        description: 'The endpoint acknowledged the event.',
      },
      failed: {
        label: 'Failed',
        tone: 'danger',
        description: 'Delivery stopped for a terminal reason.',
      },
      dlq: {
        label: 'Dead Letter',
        tone: 'danger',
        description: 'Retries were exhausted. Replay to try again.',
      },
    },
  },
  /** `WorkforceHostedCeremonyState` */
  WorkforceHostedCeremonyState: {
    states: ['ready', 'review', 'signed', 'committing', 'completed', 'cancelled', 'expired'],
    terminal: ['completed', 'cancelled', 'expired'],
    success: ['completed'],
    halted: [],
    presentation: {
      ready: {
        label: 'Ready',
        tone: 'info',
        description: 'Waiting for the signer to open the hosted page.',
      },
      review: {
        label: 'In Review',
        tone: 'info',
        description: 'The signer is reviewing the action.',
      },
      signed: {
        label: 'Signed',
        tone: 'info',
        description: 'The signature is ready to be committed.',
      },
      committing: {
        label: 'Committing',
        tone: 'warning',
        description: 'The signed action is being committed.',
      },
      completed: {
        label: 'Completed',
        tone: 'success',
        description: 'The signed action was committed.',
      },
      cancelled: {
        label: 'Cancelled',
        tone: 'neutral',
        description: 'The signer cancelled the action.',
      },
      expired: {
        label: 'Expired',
        tone: 'neutral',
        description: 'The action expired before it was completed.',
      },
    },
  },
  /** `WorkforceRequestState` */
  WorkforceRequestState: {
    states: ['reserved', 'held', 'committed'],
    terminal: ['committed'],
    success: ['committed'],
    halted: ['held'],
    presentation: {
      reserved: {
        label: 'Reserved',
        tone: 'info',
        description: 'The request is recorded and has not been committed.',
      },
      held: {
        label: 'Pending Approval',
        tone: 'warning',
        description: 'The request is waiting for a governance approval.',
      },
      committed: {
        label: 'Committed',
        tone: 'success',
        description: 'The request was executed and its receipt recorded.',
      },
    },
  },
  /** `WorkspaceStatus` */
  WorkspaceStatus: {
    states: ['pending_setup', 'active', 'archived'],
    terminal: [],
    success: ['active'],
    halted: ['archived'],
    presentation: {
      pending_setup: {
        label: 'Pending Setup',
        tone: 'info',
        description: 'Workspace created; one-time setup not yet completed.',
      },
      active: { label: 'Active', tone: 'success', description: 'Workspace operating normally.' },
      archived: { label: 'Archived', tone: 'neutral', description: 'Workspace archived.' },
    },
  },
} as const satisfies { readonly [name: string]: LifecycleMetadata };

/** A lifecycle key, for example `'PaymentStatus'`. */
export type LifecycleName = keyof typeof LIFECYCLES;
/** The status values this release knows for one lifecycle. */
export type KnownStatus<L extends LifecycleName> = (typeof LIFECYCLES)[L]['states'][number];
/** A response status: a known value, or a value added by a newer API release. */
export type LifecycleStatus<L extends LifecycleName> = KnownStatus<L> | (string & {});
/**
 * How a status value reads for a caller waiting on the resource:
 * `succeeded` (a success value; check isTerminal for whether it is final), `failed` (terminal
 * without success), `halted` (needs an outside action), `in_progress`, or `unknown` (a value this
 * release does not know, never success and never terminal).
 */
export type StatusOutcome = 'succeeded' | 'failed' | 'halted' | 'in_progress' | 'unknown';

function lifecycleMetadata(lifecycle: LifecycleName): LifecycleMetadata {
  if (typeof lifecycle !== 'string' || !Object.prototype.hasOwnProperty.call(LIFECYCLES, lifecycle))
    throw new TypeError(`Unknown XKOVA lifecycle: ${String(lifecycle)}`);
  return LIFECYCLES[lifecycle];
}

function includes(values: readonly string[], value: unknown): value is string {
  return typeof value === 'string' && values.includes(value);
}

/** True when this release knows the value for the lifecycle. */
export function isKnownStatus<L extends LifecycleName>(
  lifecycle: L,
  value: unknown,
): value is KnownStatus<L> {
  return includes(lifecycleMetadata(lifecycle).states, value);
}

/** True for a known terminal value. An unknown value is never terminal. */
export function isTerminal(lifecycle: LifecycleName, value: unknown): boolean {
  return includes(lifecycleMetadata(lifecycle).terminal, value);
}

/** True for a known success value, final or provisional. An unknown value is never success. */
export function isSuccess(lifecycle: LifecycleName, value: unknown): boolean {
  return includes(lifecycleMetadata(lifecycle).success, value);
}

/**
 * True for a success value the resource can still leave, for example a confirmed payment that a
 * chain reorganization moves to reorg_detected. Treat it as success that is not yet final.
 */
export function isProvisionalSuccess(lifecycle: LifecycleName, value: unknown): boolean {
  const metadata = lifecycleMetadata(lifecycle);
  return includes(metadata.success, value) && !includes(metadata.terminal, value);
}

/** True for a known non-terminal value that does not progress without an outside action. */
export function isHalted(lifecycle: LifecycleName, value: unknown): boolean {
  return includes(lifecycleMetadata(lifecycle).halted, value);
}

/** Classify a status value for a caller waiting on the resource. */
export function statusOutcome(lifecycle: LifecycleName, value: unknown): StatusOutcome {
  const metadata = lifecycleMetadata(lifecycle);
  if (!includes(metadata.states, value)) return 'unknown';
  if (includes(metadata.success, value)) return 'succeeded';
  if (includes(metadata.terminal, value)) return 'failed';
  if (includes(metadata.halted, value)) return 'halted';
  return 'in_progress';
}

/** The badge label, tone and description for a known value, or undefined for an unknown one. */
export function statusPresentation(
  lifecycle: LifecycleName,
  value: unknown,
): LifecyclePresentation | undefined {
  const metadata = lifecycleMetadata(lifecycle);
  return includes(metadata.states, value) &&
    Object.prototype.hasOwnProperty.call(metadata.presentation, value)
    ? metadata.presentation[value]
    : undefined;
}
