/** Generated from the XKOVA customer API schema. Do not edit directly. */
/* eslint-disable */

export interface paths {
    "/branding": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get this tenant's resolved branding + the raw tenant-wide theme */
        get: operations["getBranding"];
        /** Upsert this tenant's branding (tenant-wide) */
        put: operations["upsertBranding"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/branding/logo/upload-url": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Presigned PUT URL for a brand logo upload */
        post: operations["brandingLogoUploadUrl"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/branding/logo": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm a brand logo upload (magic-byte validated) */
        post: operations["confirmBrandingLogo"];
        /** Remove the brand logo */
        delete: operations["deleteBrandingLogo"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/branding/email-domains": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List this tenant's custom sending domains + their DNS records */
        get: operations["listEmailDomains"];
        put?: never;
        /** Register a custom sending domain */
        post: operations["addEmailDomain"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/branding/email-domains/{id}/verify": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Trigger + refresh verification for a sending domain */
        post: operations["verifyEmailDomain"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/branding/email-domains/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Remove a custom sending domain */
        delete: operations["removeEmailDomain"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/public/branding": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Public branding for a hosted claim page (pre-auth) */
        get: operations["getPublicBranding"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get tenant config */
        get: operations["getTenant"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/policies": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get tenant policy registry (ToS, privacy, marketing) */
        get: operations["getTenantPolicies"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/onboarding/status": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Onboarding state for the calling tenant's sandbox workspace */
        get: operations["getOnboardingStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/onboarding/setup": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record onboarding intent and activate the workspace */
        post: operations["completeOnboardingSetup"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/workspaces": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the workspace pair under this tenant */
        get: operations["listWorkspaces"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/workspaces/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        /** Get a single workspace */
        get: operations["getWorkspace"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update mutable workspace fields (name and status) */
        patch: operations["updateWorkspace"];
        trace?: never;
    };
    "/workspace-tokens": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List Rails-authorized tokens for the calling workspace */
        get: operations["listWorkspaceTokens"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-endpoints": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List webhook endpoints */
        get: operations["listWebhookEndpoints"];
        put?: never;
        /** Create a webhook endpoint */
        post: operations["createWebhookEndpoint"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-endpoints/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        /** Get webhook endpoint */
        get: operations["getWebhookEndpoint"];
        put?: never;
        post?: never;
        /** Delete webhook endpoint */
        delete: operations["deleteWebhookEndpoint"];
        options?: never;
        head?: never;
        /** Update webhook endpoint */
        patch: operations["updateWebhookEndpoint"];
        trace?: never;
    };
    "/webhook-endpoints/{id}/rotate": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rotate the HMAC signing secret for this endpoint */
        post: operations["rotateWebhookEndpointSecret"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-endpoints/{id}/test": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Send a test event to this endpoint */
        post: operations["testWebhookEndpoint"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-deliveries": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List recent webhook deliveries (last 30 days) */
        get: operations["listWebhookDeliveries"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-deliveries/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookDeliveryPathId"];
            };
            cookie?: never;
        };
        /** Fetch a single webhook delivery */
        get: operations["getWebhookDelivery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-deliveries/{id}/replay": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookDeliveryPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Re-fire a past delivery (preserves original Idempotency-Key) */
        post: operations["replayWebhookDelivery"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-deliveries/bulk-replay": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Bulk re-fire terminal deliveries */
        post: operations["bulkReplayWebhookDeliveries"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/webhook-event-types": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List subscribable webhook event types */
        get: operations["listWebhookEventTypes"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integration-gateways": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List integration gateways */
        get: operations["listIntegrationGateways"];
        put?: never;
        /** Register a deployed integration gateway */
        post: operations["registerIntegrationGateway"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integration-gateways/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        /** Get an integration gateway */
        get: operations["getIntegrationGateway"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Edit gateway registration (name / base_url) */
        patch: operations["updateIntegrationGateway"];
        trace?: never;
    };
    "/integration-gateways/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        /** List a gateway's invocation events */
        get: operations["listIntegrationGatewayEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integration-gateways/{id}/pin-cert": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Pin or rotate the gateway's mTLS cert fingerprint */
        post: operations["pinIntegrationGatewayCert"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integration-gateways/{id}/status": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enable or disable an integration gateway */
        post: operations["setIntegrationGatewayStatus"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/integration-gateways/{id}/conformance": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record a contract-conformance result for the gateway */
        post: operations["recordIntegrationGatewayConformance"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        /** Get a wallet */
        get: operations["getWallet"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}/history": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        /** Wallet-scoped payment history (same shape as GET /payments with wallet filter) */
        get: operations["listWalletHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}/ledger": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        /** Bank-statement timeline for a wallet (atomic debits + credits across every token movement) */
        get: operations["listWalletLedger"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}/balance": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        /** Materialized running balance for a (wallet, chain, token) */
        get: operations["getWalletBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contacts": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List account holder's address book */
        get: operations["listContacts"];
        put?: never;
        /** Add a contact */
        post: operations["createContact"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contacts/search": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Look up a contact by email or phone hash */
        post: operations["searchContacts"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/contacts/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["contactPathId"];
            };
            cookie?: never;
        };
        /** Get a contact */
        get: operations["getContact"];
        put?: never;
        post?: never;
        /** Delete a contact */
        delete: operations["deleteContact"];
        options?: never;
        head?: never;
        /** Update a contact */
        patch: operations["updateContact"];
        trace?: never;
    };
    "/funding-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List funding requests for the tenant (paginated, recent first) */
        get: operations["listFundingRequests"];
        put?: never;
        /** Create a funding request (fiat → stablecoin via [X] partner) */
        post: operations["createFundingRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/funding-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["fundingRequestPathId"];
            };
            cookie?: never;
        };
        /** Get a funding request */
        get: operations["getFundingRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/off-ramp-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List off-ramp requests for the tenant (paginated, recent first) */
        get: operations["listOffRampRequests"];
        put?: never;
        /** Create an off-ramp request (stablecoin → fiat via [X] partner) */
        post: operations["createOffRampRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/off-ramp-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["offRampRequestPathId"];
            };
            cookie?: never;
        };
        /** Get an off-ramp request */
        get: operations["getOffRampRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/off-ramp-requests/burn-address": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** The on-chain address to burn stablecoin TO when redeeming (off-ramp) */
        get: operations["getOffRampBurnAddress"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/quote": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Get a fee + compliance quote for a prospective payment */
        post: operations["quotePayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/simulate": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Simulate a payment's chain feasibility before signing (dry-run) */
        post: operations["simulatePayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Tenant-wide payment list (cursor-paginated, rich filters, FTS on memo) */
        get: operations["listPayments"];
        put?: never;
        /** Create a payment */
        post: operations["createPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        /** Get a payment */
        get: operations["getPayment"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel a payment (pre-sign only) */
        post: operations["cancelPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payments/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        /** Timeline of state transitions for a payment */
        get: operations["listPaymentEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/escrows": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the calling tenant's escrows (cursor-paginated, newest first) */
        get: operations["listEscrows"];
        put?: never;
        /** Create an escrow (sender-side) */
        post: operations["createEscrow"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/escrows/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        /** Get a single escrow */
        get: operations["getEscrow"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/escrows/{id}/events": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        /** Audit-trail timeline for a single escrow */
        get: operations["listEscrowEvents"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/escrows/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Validate that an escrow is ready for a sender-cancel action */
        post: operations["initEscrowCancel"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/transactions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the calling tenant's transactions across every payment-flow kind */
        get: operations["listTransactions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List payment requests */
        get: operations["listPaymentRequests"];
        put?: never;
        /** Create a payment request (recipient-initiated; inbound pay ask) */
        post: operations["createPaymentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        /** Get a payment request */
        get: operations["getPaymentRequest"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests/{id}/cancel": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel a payment request (verb-noun alias for DELETE /:id) */
        post: operations["cancelPaymentRequestByPost"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests/{id}/approve": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Approve a payment request (spawns a payment on the payer side) */
        post: operations["approvePaymentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests/{id}/decline": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decline a payment request */
        post: operations["declinePaymentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/payment-requests/{id}/remind": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Nudge the payer with a reminder */
        post: operations["remindPaymentRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}/qr": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Generate a receive QR (EIP-681 + XKOVA extensions) for an explicit wallet */
        post: operations["generateReceiveQr"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Search account holders (staff) */
        get: operations["listAccountHolders"];
        put?: never;
        /** Create an account holder (staff) */
        post: operations["createAccountHolder"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/wallets": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the current member's wallets */
        get: operations["listAccountHolderSelfWallets"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/product-enrollments/{product}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read the member's product enrollment */
        get: operations["getAccountHolderSelfProductEnrollment"];
        put?: never;
        /** Record product terms acceptance */
        post: operations["acceptAccountHolderSelfProductEnrollment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/wallet-readiness": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current member's wallet readiness */
        get: operations["getAccountHolderSelfWalletReadiness"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/wallet-provision": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Ensure wallet provisioning for the current member */
        post: operations["ensureAccountHolderSelfWalletProvisioning"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/sandbox-banking-context": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the member's sandbox banking references */
        get: operations["getAccountHolderSelfSandboxBankingContext"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/bank-balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current account holder's USD bank (savings) balance */
        get: operations["getAccountHolderSelfBankBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/checking-balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current account holder's USD share-draft (checking) balance */
        get: operations["getAccountHolderSelfCheckingBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/bank-transfers": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Move USD between the account holder's own share savings and share draft */
        post: operations["createAccountHolderSelfBankTransfer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/balance": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current account holder's wallet balances */
        get: operations["getAccountHolderSelfBalance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/payments/{id}/recovery": {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        /** Read a member payment and its available actions */
        get: operations["getMemberPaymentRecovery"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/payments/{id}/cancel": {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Cancel the current member's unsigned payment */
        post: operations["cancelMemberPayment"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/transactions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the current account holder's transactions */
        get: operations["listAccountHolderSelfTransactions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/bank-transactions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the current account holder's internal bank transfers */
        get: operations["listAccountHolderSelfBankTransactions"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/verification": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current member's identity verification status */
        get: operations["getAccountHolderSelfVerification"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/consents": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get the current account holder's consent state */
        get: operations["getAccountHolderConsentState"];
        put?: never;
        /** Accept current tenant policies for the current account holder */
        post: operations["acceptAccountHolderConsents"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/data-exports": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Request a right-to-access data export for the current account holder */
        post: operations["requestAccountHolderDataExport"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/self/data-exports/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["dataExportPathId"];
            };
            cookie?: never;
        };
        /** Get data export status for the current account holder */
        get: operations["getAccountHolderDataExport"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        /** Get account holder (staff view; broader than /users/{id}) */
        get: operations["getAccountHolder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        /** Update mutable account-holder fields */
        patch: operations["updateAccountHolder"];
        trace?: never;
    };
    "/account-holders/{id}/history": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        /** Account-holder tx history (staff) */
        get: operations["listAccountHolderHistory"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/{id}/avatar/upload-url": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a short-lived avatar upload URL */
        post: operations["presignAccountHolderAvatarUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/{id}/avatar/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm an avatar upload for the account holder */
        post: operations["confirmAccountHolderAvatar"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/{id}/avatar": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        /** Get a short-TTL presigned GET URL for the holder's avatar */
        get: operations["getAccountHolderAvatarUrl"];
        put?: never;
        post?: never;
        /** Delete the account holder avatar */
        delete: operations["deleteAccountHolderAvatar"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/authorities": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List this workspace's token authorities */
        get: operations["listTokenAuthorities"];
        put?: never;
        /** Register a token authority (server-key EOA or treasury Safe) */
        post: operations["registerTokenAuthority"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/authorities/control-safes": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a token-control Safe and register it as an authority */
        post: operations["createTokenControlSafe"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/authorities/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        /** Get one token authority with its role matrix */
        get: operations["getTokenAuthority"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/authorities/{id}/proof-challenge": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Issue a proof-of-possession challenge for a server-key authority */
        post: operations["issueTokenAuthorityProofChallenge"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/authorities/{id}/proof": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit a proof-of-possession for a server-key authority */
        post: operations["submitTokenAuthorityProof"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List this workspace's customer-deployed tokens */
        get: operations["listCustomerTokens"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a customer-deployed token */
        get: operations["getCustomerToken"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/contracts": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a token's explorable control contracts */
        get: operations["listTokenizationContracts"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/read": {
        parameters: {
            query: {
                contract: "token" | "access_registry" | "roles_modifier";
                /** @example balanceOf */
                function: string;
                /** @example ["0x91De3939ffe81F121Dc192ef1419d353100822bB"] */
                args?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Read a view function on a token's control contract */
        get: operations["readTokenizationContract"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/provenance/verify": {
        parameters: {
            query?: {
                /** @example 7 */
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Verify a token's metadata provenance chain */
        get: operations["verifyTokenProvenance"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/log/sth": {
        parameters: {
            query?: {
                on_chain_token_id?: string;
                tree_size?: number;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a token's signed tree head (public transparency log) */
        get: operations["getRwaTokenLogSth"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/log/proof/inclusion": {
        parameters: {
            query: {
                version_seq: number;
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get an RFC-6962 inclusion proof (public transparency log) */
        get: operations["getRwaTokenLogInclusionProof"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/log/proof/consistency": {
        parameters: {
            query: {
                from: number;
                to: number;
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get an RFC-6962 consistency proof (public transparency log) */
        get: operations["getRwaTokenLogConsistencyProof"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/witnesses": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Register a trusted third-party transparency witness */
        post: operations["registerRwaWitness"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/log/witness": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit a third-party witness co-signature for an STH */
        post: operations["submitRwaWitnessCoSignature"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/documents/upload-url": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Presign an RWA document upload */
        post: operations["presignRwaDocumentUpload"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/documents/confirm": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Confirm an uploaded RWA document (integrity + provenance) */
        post: operations["confirmRwaDocument"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/documents/{docId}": {
        parameters: {
            query?: {
                grantee?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                docId: string;
            };
            cookie?: never;
        };
        /** Resolve an RWA document to a fetch URL */
        get: operations["getRwaDocument"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/document-entitlements": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Grant a recipient access to a token's gated documents */
        post: operations["grantRwaDocumentEntitlement"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/document-entitlements/{grantee}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                grantee: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke a recipient's gated-document access */
        delete: operations["revokeRwaDocumentEntitlement"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/metadata": {
        parameters: {
            query?: {
                version?: number;
                "as-of"?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a token's metadata (ERC-721 tokenURI target) */
        get: operations["getRwaTokenMetadata"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/metadata/{tokenId}": {
        parameters: {
            query?: {
                version?: number;
                "as-of"?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                tokenId: string;
            };
            cookie?: never;
        };
        /** Get per-instance metadata (ERC-1155 uri {id} target) */
        get: operations["getRwaTokenInstanceMetadata"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/placeholder": {
        parameters: {
            query?: {
                token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a token's branded placeholder image */
        get: operations["getRwaTokenPlaceholder"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/contracts/{id}/contract-metadata": {
        parameters: {
            query?: {
                version?: number;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a collection's contract metadata (contractURI target) */
        get: operations["getRwaContractMetadata"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/cap-table": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Get a token's cap-table summary */
        get: operations["getRwaTokenCapTable"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/holders": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a token's cap-table holders */
        get: operations["listRwaTokenHolders"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/instances": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a token's per-instance ownership (NFT gallery) */
        get: operations["listRwaTokenInstances"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/distributions": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Create a pro-rata cap-table distribution */
        post: operations["createRwaTokenDistribution"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/distributions/{distId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                distId: components["schemas"]["RwaDistributionId"];
            };
            cookie?: never;
        };
        /** Get a distribution + its payouts */
        get: operations["getRwaTokenDistribution"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/distributions/{distId}/execute": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                distId: components["schemas"]["RwaDistributionId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Execute a draft distribution (treasury-Safe multiSend payout) */
        post: operations["executeRwaTokenDistribution"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/erc20": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Deploy a customer gasless ERC-20 (ERC20X) on-chain */
        post: operations["deployCustomerErc20"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/erc721": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Deploy a customer gasless ERC-721 (ERC721X) collection on-chain */
        post: operations["deployCustomerErc721"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/erc1155": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Deploy a customer gasless ERC-1155 (ERC1155X) contract on-chain */
        post: operations["deployCustomerErc1155"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/mint": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Mint a customer token via its admin Safe (SAFE-PATH) */
        post: operations["mintCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/burn": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Burn a customer token via its admin Safe (SAFE-PATH) */
        post: operations["burnCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/recover": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Recover (claw back) tokens from a blocked account (SAFE-PATH) */
        post: operations["recoverCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/roles/grant": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Grant an ERC20X role via the admin Safe (SAFE-PATH) */
        post: operations["grantCustomerTokenRole"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/roles/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revoke an ERC20X role via the admin Safe (SAFE-PATH) */
        post: operations["revokeCustomerTokenRole"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/access-registry": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Attach an access registry to an open token (post-deploy) */
        post: operations["enableAccessRegistryCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/access-registry/disable": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Detach the access registry from a token (SAFE-PATH → open transfers) */
        post: operations["disableAccessRegistryCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/access-list/add": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Add addresses to a customer token's access list (SAFE-PATH) */
        post: operations["accessListAddCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/access-list/remove": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Remove addresses from a customer token's access list (SAFE-PATH) */
        post: operations["accessListRemoveCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/treasury-status": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Read a customer token's current treasury-eligibility state */
        get: operations["getCustomerTokenTreasuryStatus"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/treasury-enable": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enable a customer token for treasury custody + transfers (workspace-scoped) */
        post: operations["enableCustomerTokenForTreasury"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/treasury-disable": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Remove a customer token from this workspace's treasury readers */
        post: operations["disableCustomerTokenForTreasury"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/pause": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Pause a customer token via its admin Safe (SAFE-PATH circuit breaker) */
        post: operations["pauseCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/unpause": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Unpause a customer token via its admin Safe (SAFE-PATH circuit breaker) */
        post: operations["unpauseCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/raw-safe-tx": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Build a raw governance SafeTx on one of the token's own contracts (SAFE-PATH escape hatch) */
        post: operations["rawSafeTxCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/policies": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Set a mint-cap policy for a server-key authority (SAFE-PATH) */
        post: operations["setCustomerTokenMintPolicy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/policies/revoke": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revoke a server-key authority's mint-cap policy (SAFE-PATH) */
        post: operations["revokeCustomerTokenMintPolicy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/policy-mint": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Build a policy-scoped gasless mint (ModuleTx) */
        post: operations["buildCustomerTokenPolicyMint"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/operations/{opId}/module-signature": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit the authority's ModuleTx signature for a policy mint */
        post: operations["submitCustomerTokenModuleSignature"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/gasless/transfer-request": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Build a gasless holder-transfer ForwardRequest */
        post: operations["buildCustomerTokenGaslessTransferRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/gasless/relay": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Relay a signed gasless holder-transfer ForwardRequest */
        post: operations["relayCustomerTokenGaslessTransfer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/deprecate": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Deprecate a customer token (off-chain retire) */
        post: operations["deprecateCustomerToken"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/deploy/resume": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Resume a failed_resumable deploy */
        post: operations["resumeCustomerTokenDeploy"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/operations": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a customer token's privileged operations */
        get: operations["listTokenizationOperations"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/operations/{opId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        /** Get one tokenization operation */
        get: operations["getTokenizationOperation"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/operations/{opId}/signatures": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit a Safe-owner signature for a tokenization operation */
        post: operations["submitTokenizationOperationSignature"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/fee-schedules": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List fee schedules for this tenant */
        get: operations["listFeeSchedules"];
        put?: never;
        /** Propose a new fee schedule (validates floor enforcement) */
        post: operations["proposeFeeSchedule"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/fee-schedules/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["feeSchedulePathId"];
            };
            cookie?: never;
        };
        /** Get a single fee schedule (with effective rules) */
        get: operations["getFeeSchedule"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/fee-schedules/platform-fee": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Read-only XKOVA platform-fee rule for this workspace */
        get: operations["getPlatformFee"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-holders/{id}/wallets": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["AccountHolderId"];
            };
            cookie?: never;
        };
        /** List wallets for an account holder */
        get: operations["listAccountHolderWallets"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/wallets/{id}/decommission": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Decommission a wallet (state=decommissioned; not deleted) */
        post: operations["decommissionWallet"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/chains/available": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List every chain automatically available to the calling workspace */
        get: operations["listAvailableChains"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/hosted/authorizations": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Begin an XKOVA Hosted Auth authorization transaction */
        post: operations["beginMemberAuthHostedAuthorization"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/hosted/authorizations/exchange": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Exchange a Hosted Auth result for an XKOVA member session */
        post: operations["completeMemberAuthHostedAuthorization"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-actions": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Begin exact authorization for a protected member action */
        post: operations["beginMemberAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-actions/external/complete": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Complete a protected member action with a fresh FI OIDC proof */
        post: operations["completeExternalMemberAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-center/handoffs": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Begin an XKOVA Hosted Account Center handoff */
        post: operations["beginAccountCenterHandoff"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/account-center/handoffs/exchange": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Complete an XKOVA Hosted Account Center handoff */
        post: operations["completeAccountCenterHandoff"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/proof/challenges": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Issue a one-time nonce for a registered member-auth application */
        post: operations["memberAuthProofChallenge"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/proof/exchange": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Exchange a verified provider proof for an XKOVA member session */
        post: operations["memberAuthProofExchange"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/refresh": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Rotate a BFF-held XKOVA member-session refresh credential */
        post: operations["memberAuthRefresh"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/sign-out": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Revoke the exact XKOVA member session or all current member sessions */
        post: operations["memberAuthSignOut"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/member-auth/session": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Resolve the active XKOVA member session */
        get: operations["memberAuthSession"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/applications": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List member-auth applications in the active workspace */
        get: operations["listMemberAuthApplications"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/applications/hosted": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Enable an XKOVA Hosted Auth application */
        post: operations["createMemberAuthHostedApplication"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/applications/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Disable a member-auth application */
        delete: operations["deleteMemberAuthApplication"];
        options?: never;
        head?: never;
        /** Update a member-auth application */
        patch: operations["updateMemberAuthApplication"];
        trace?: never;
    };
    "/tenant/member-auth/application": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        /** Register or update the calling backend's BYO OIDC application */
        put: operations["configureMemberAuthOidcApplication"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/redirect-urls": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List redirect URLs for the active member-auth application */
        get: operations["listMemberAuthRedirectUrls"];
        put?: never;
        /** Allowlist a new redirect URL for member authentication */
        post: operations["createMemberAuthRedirectUrl"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/redirect-urls/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Soft-delete an allowed redirect URL */
        delete: operations["deleteMemberAuthRedirectUrl"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/allowed-origins": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List allowed browser Origin values for member-auth flows */
        get: operations["listMemberAuthAllowedOrigins"];
        put?: never;
        /** Allowlist a new browser Origin for member-auth flows */
        post: operations["createMemberAuthAllowedOrigin"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tenant/member-auth/allowed-origins/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Soft-delete an allowed Origin */
        delete: operations["deleteMemberAuthAllowedOrigin"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the workspace's asset schemas */
        get: operations["listRwaAssetSchemas"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/templates": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** List the forkable platform templates */
        get: operations["listRwaAssetSchemaTemplates"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/compile-preview": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Compile a field-palette and report the publish-gate verdict */
        post: operations["compileRwaAssetSchemaPreview"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/draft": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Save a palette as the workspace schema's editable draft */
        post: operations["saveRwaAssetSchemaDraft"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/upload-publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish a raw JSON Schema through the publish gate */
        post: operations["uploadPublishRwaAssetSchema"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/fork": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Fork a platform template into a workspace draft */
        post: operations["forkRwaAssetSchema"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        /** Get one workspace asset schema and its version history */
        get: operations["getRwaAssetSchema"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/asset-schemas/{id}/publish": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Publish the workspace schema's open draft */
        post: operations["publishRwaAssetSchema"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/schema-rebinds": {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Propose an attested schema-evolution rebind ceremony */
        post: operations["proposeRwaSchemaRebind"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/schema-rebinds/{id}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        /** Read a rebind ceremony's lifecycle state */
        get: operations["getRwaSchemaRebind"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/schema-rebinds/{id}/dry-run": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Dry-run a rebind against the target schema (no write) */
        post: operations["dryRunRwaSchemaRebind"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/schema-rebinds/{id}/attest": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Record an EIP-712 attestation over the rebind proposal digest */
        post: operations["attestRwaSchemaRebind"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/schema-rebinds/{id}/commit": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Commit a rebind - move bindings + re-commit metadata */
        post: operations["commitRwaSchemaRebind"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/attesters": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a token's registered attesters */
        get: operations["listRwaAttesters"];
        put?: never;
        /** Register a token-pinned external attester */
        post: operations["registerRwaAttester"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/attesters/{attesterId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                attesterId: components["schemas"]["RwaAttesterId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        post?: never;
        /** Revoke a registered attester (soft) */
        delete: operations["revokeRwaAttester"];
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/fields/{fieldPath}/attested-entry": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                fieldPath: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Submit an attested append-log fact */
        post: operations["submitRwaAttestedEntry"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/fields": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Describe the token's bound-schema fields + current values */
        get: operations["describeRwaTokenFields"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/fields/{fieldPath}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                fieldPath: string;
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Commit an operator-authored field value */
        post: operations["commitRwaTokenField"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/schema-binding": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** Read the token's bound asset schema */
        get: operations["getRwaSchemaBinding"];
        put?: never;
        /** Bind a published asset schema to the token */
        post: operations["bindRwaSchema"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/eligibility/{holderRef}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                holderRef: string;
            };
            cookie?: never;
        };
        /** Read the (token, holder) transfer-eligibility context */
        get: operations["getRwaHolderEligibility"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/lockups/{holderRef}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                holderRef: string;
            };
            cookie?: never;
        };
        get?: never;
        /** Set a per-holding lockup on an RWA token */
        put: operations["setRwaHolderLockup"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/holders/{holderRef}/eligibility": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                holderRef: string;
            };
            cookie?: never;
        };
        get?: never;
        /** Upsert a holder's global eligibility attributes */
        put: operations["setRwaHolderEligibility"];
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/corporate-actions": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Open a corporate action on an RWA token */
        post: operations["createRwaCorporateAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/corporate-actions/{caId}/advance": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                caId: components["schemas"]["CorporateActionId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Advance a corporate action's state machine */
        post: operations["advanceRwaCorporateAction"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/corporate-actions/{caId}": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                caId: components["schemas"]["CorporateActionId"];
            };
            cookie?: never;
        };
        /** Get a corporate action + its leg progress */
        get: operations["getRwaCorporateAction"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/rwa/tokens/{id}/relationships": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        /** List a token's outgoing relationship edges */
        get: operations["listRwaTokenRelationships"];
        put?: never;
        post?: never;
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/nft-transfers/build": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Build a gasless holder NFT-transfer ForwardRequest */
        post: operations["buildCustomerTokenNftTransferRequest"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
    "/tokenization/tokens/{id}/nft-transfers": {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        get?: never;
        put?: never;
        /** Relay a signed gasless holder NFT transfer */
        post: operations["relayCustomerTokenNftTransfer"];
        delete?: never;
        options?: never;
        head?: never;
        patch?: never;
        trace?: never;
    };
}
export type webhooks = Record<string, never>;
export interface components {
    schemas: {
        TenantBranding: {
            resolved: {
                brand_name: string;
                legal_name: string;
                from_name: string;
                /** Format: email */
                from_email: string;
                reply_to_email?: string | null;
                /** Format: email */
                support_email: string;
                logo_url?: string | null;
                primary_color?: string | null;
                secondary_color?: string | null;
                accent_color?: string | null;
                primary_color_dark?: string | null;
                secondary_color_dark?: string | null;
                accent_color_dark?: string | null;
                email_button_color?: string | null;
                email_bg_color?: string | null;
                email_text_color?: string | null;
                app_title?: string | null;
                footer_text?: string | null;
                terms_url?: string | null;
                privacy_url?: string | null;
                display_term_preset?: ("member" | "customer" | "user" | "client") | null;
            };
            theme: components["schemas"]["TenantBrandingTheme"];
        };
        UpdateBranding: {
            brand_name?: string;
            legal_name?: string;
            from_name?: string;
            /** Format: email */
            from_email?: string;
            /** Format: email */
            reply_to_email?: string;
            /** Format: email */
            support_email?: string;
            primary_color?: string;
            secondary_color?: string;
            accent_color?: string;
            primary_color_dark?: string;
            secondary_color_dark?: string;
            accent_color_dark?: string;
            email_button_color?: string;
            email_bg_color?: string;
            email_text_color?: string;
            app_title?: string;
            footer_text?: string;
            /** Format: uri */
            terms_url?: string;
            /** Format: uri */
            privacy_url?: string;
            subject_override?: string;
            intro_override?: string;
            /** @enum {string} */
            display_term_preset?: "member" | "customer" | "user" | "client";
            copy_overrides?: {
                singular?: string;
                plural?: string;
                possessive?: string;
            };
        };
        LogoUploadUrlRequest: {
            /** @enum {string} */
            content_type: "image/png" | "image/jpeg" | "image/webp" | "image/gif";
            content_length: number;
        };
        LogoUploadUrlResponse: {
            /** Format: uri */
            upload_url: string;
            object_key: string;
            /** Format: date-time */
            expires_at: string;
        };
        LogoConfirmRequest: {
            object_key: string;
        };
        EmailDomainList: {
            provider_configured: boolean;
            domains: components["schemas"]["EmailDomain"][];
        };
        AddEmailDomainRequest: {
            /** Format: hostname */
            domain: string;
        };
        EmailDomain: {
            /** Format: uuid */
            id: string;
            domain: string;
            /** @enum {string} */
            status: "not_started" | "pending" | "verified" | "failed" | "temporary_failure";
            region: string | null;
            dns_records: components["schemas"]["EmailDnsRecord"][];
            verified_at: string | null;
            /** Format: date-time */
            last_synced_at: string;
            /** Format: date-time */
            created_at: string;
        };
        PublicBranding: {
            brand_name: string;
            /** Format: email */
            support_email: string;
            logo_url: string | null;
            primary_color: string | null;
            secondary_color: string | null;
            accent_color: string | null;
            primary_color_dark: string | null;
            secondary_color_dark: string | null;
            accent_color_dark: string | null;
            app_title: string | null;
            footer_text: string | null;
            terms_url: string | null;
            privacy_url: string | null;
        };
        TenantSelf: {
            /** Format: uuid */
            id: string;
            partner_id: components["schemas"]["PartnerId"];
            name: string;
            /** @enum {string} */
            type: "cu_federal" | "cu_state" | "community_bank" | "fintech" | "other";
            /** @enum {string} */
            status: "provisioning" | "active" | "read_only" | "suspended";
            /** @enum {string} */
            regulator_type: "ncua" | "occ" | "fdic" | "fintech" | "other";
            /** @enum {string} */
            bill_to: "partner" | "tenant";
            /** @enum {string} */
            provider: "thirdweb" | "turnkey" | "fireblocks" | "privy" | "crossmint";
            /** @enum {string} */
            custody_model: "custodial" | "non_custodial";
            ip_allowlist?: string[] | null;
            send_initiation_locked: boolean;
            contacts_feature_enabled: boolean;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        TenantPolicies: {
            tos?: {
                /** Format: uri */
                url?: string;
                version?: string;
            } | null;
            privacy?: {
                /** Format: uri */
                url?: string;
                version?: string;
            } | null;
            marketing_consent?: {
                text?: string;
                version?: string;
                required?: boolean;
            } | null;
            required?: ("tos" | "privacy" | "marketing")[];
        };
        OnboardingStatus: {
            /** Format: uuid */
            workspace_id: string;
            /** @enum {string} */
            workspace_type: "sandbox" | "production";
            /** @enum {string} */
            status: "pending_setup" | "active" | "archived";
            setup_complete: boolean;
            intent: components["schemas"]["OnboardingIntent"] | null;
        };
        OnboardingSetupRequest: {
            intent: components["schemas"]["OnboardingIntent"];
        };
        WorkspaceList: {
            data: components["schemas"]["Workspace"][];
        };
        Workspace: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            tenant_id: string;
            /** @enum {string} */
            type: "sandbox" | "production";
            name?: string | null;
            /** @enum {string} */
            status: "pending_setup" | "active" | "archived";
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        WorkspaceUpdate: {
            name?: string;
            /** @enum {string} */
            status?: "active" | "archived";
        };
        WorkspaceTokenList: {
            data: components["schemas"]["WorkspaceToken"][];
        };
        WebhookEndpointList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["WebhookEndpoint"][];
        };
        WebhookEndpointCreate: {
            /** Format: uri */
            url: string;
            events: string[];
        };
        WebhookEndpointCreated: components["schemas"]["WebhookEndpoint"] & {
            secret?: string;
        };
        WebhookEndpoint: {
            id?: components["schemas"]["WebhookEndpointId"];
            /** Format: uri */
            url?: string;
            events?: string[];
            hmac_secret_fingerprint?: string;
            previous_hmac_secret_fingerprint?: string | null;
            previous_secret_retired_at?: components["schemas"]["TimestampUtc"] | null;
            enabled?: boolean;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
        };
        WebhookEndpointUpdate: {
            /** Format: uri */
            url?: string;
            events?: string[];
            enabled?: boolean;
        };
        WebhookTestResult: {
            delivered: boolean;
            status_code: number | null;
            duration_ms: number;
            error: string | null;
        };
        /** @example whe_1A2b3C4d5E6f7G8h9I0jK1 */
        WebhookEndpointId: string;
        WebhookDeliveryList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["WebhookDelivery"][];
        };
        WebhookDelivery: {
            id?: components["schemas"]["WebhookDeliveryId"];
            webhook_endpoint_id?: components["schemas"]["WebhookEndpointId"];
            event?: string;
            payload?: components["schemas"]["WebhookEventEnvelope"];
            attempt_count?: number;
            /** @enum {string} */
            status?: "pending" | "delivered" | "failed" | "dlq";
            last_status_code?: number | null;
            last_response_body?: string | null;
            next_retry_at?: components["schemas"]["TimestampUtc"] | null;
            delivered_at?: components["schemas"]["TimestampUtc"] | null;
            correlation_id?: components["schemas"]["CorrelationId"];
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
        };
        BulkReplayWebhookDeliveries: {
            delivery_ids: components["schemas"]["WebhookDeliveryId"][];
        };
        WebhookBulkReplayResult: {
            data: components["schemas"]["WebhookDelivery"][];
            replayed_count: number;
            skipped_count: number;
        };
        WebhookEventTypeList: {
            data?: components["schemas"]["WebhookEventType"][];
        };
        IntegrationGatewayList: {
            data?: components["schemas"]["IntegrationGateway"][];
        };
        RegisterGatewayWrite: {
            name: string;
            /** Format: uri */
            base_url: string;
        };
        IntegrationGateway: {
            id?: components["schemas"]["IntegrationGatewayId"];
            /** Format: uuid */
            workspace_id?: string;
            /** Format: uuid */
            tenant_id?: string;
            name?: string;
            /** Format: uri */
            base_url?: string;
            /** @enum {string} */
            status?: "registered" | "active" | "disabled";
            pinned_cert_fingerprint?: string | null;
            previous_cert_fingerprint?: string | null;
            cert_rotated_at?: components["schemas"]["TimestampUtc"] | null;
            /** @enum {string} */
            conformance_status?: "unknown" | "passing" | "failing";
            conformance_checked_at?: components["schemas"]["TimestampUtc"] | null;
            created_by_staff_id?: components["schemas"]["StaffId"] | null;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
            pending_approval_request_id?: components["schemas"]["ApprovalRequestId"] | null;
        };
        UpdateGatewayRequest: {
            name?: string;
            base_url?: string;
        };
        GatewayEventList: {
            data?: components["schemas"]["GatewayEvent"][];
            next_cursor?: string | null;
            has_more?: boolean;
        };
        PinCertWrite: {
            fingerprint: string;
        };
        SetGatewayStatusWrite: {
            /** @enum {string} */
            status: "registered" | "active" | "disabled";
        };
        GatewayConformanceWrite: {
            /** @enum {string} */
            status: "unknown" | "passing" | "failing";
        };
        Wallet: {
            id: components["schemas"]["WalletId"];
            /** Format: uuid */
            tenant_id: string;
            account_holder_id: components["schemas"]["AccountHolderId"];
            address: string;
            /** @deprecated */
            chain_id: string;
            chain: components["schemas"]["ChainDescriptor"];
            /** @enum {string} */
            custody_model: "custodial" | "non_custodial";
            provider: string;
            /** @enum {string} */
            state: "active" | "decommissioned";
            /** @enum {string} */
            monitoring_status: "pending_live" | "catching_up" | "ready" | "halted";
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        WalletTransactionList: {
            data: components["schemas"]["WalletTransactionSummary"][];
            next_cursor?: string | null;
            has_more: boolean;
        };
        LedgerList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["LedgerEntry"][];
        };
        WalletBalanceResult: {
            chain_id: number;
            wallet: string;
            token: string;
            balance: string;
            last_updated_block: string;
            last_updated_tx: string;
        };
        /** @example ah_1A2b3C4d5E6f7G8h9I0jK1 */
        AccountHolderId: string;
        ContactList: {
            data: components["schemas"]["Contact"][];
            next_cursor?: string | null;
            has_more: boolean;
        };
        ContactWrite: {
            display_name: string;
            /** Format: email */
            email?: string | null;
            phone?: string | null;
            wallet_address?: string | null;
            notes?: string | null;
        };
        Contact: {
            id?: components["schemas"]["ContactId"];
            account_holder_id?: components["schemas"]["AccountHolderId"];
            display_name?: string;
            email_hash?: string | null;
            phone_hash?: string | null;
            wallet_address?: string | null;
            last_sent_at?: components["schemas"]["TimestampUtc"] | null;
            notes?: string | null;
            pending_resolution?: boolean;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
        };
        ErrorResponse: {
            /** @example compliance_blocked */
            code: string;
            message: string;
            details?: Record<string, never>;
            correlation_id: components["schemas"]["CorrelationId"];
        };
        FundingRequest: {
            id: components["schemas"]["FundingRequestId"];
            /** Format: uuid */
            tenant_id: string;
            /** Format: uuid */
            workspace_id: string;
            chain: components["schemas"]["ChainDescriptor"];
            account_holder_id: components["schemas"]["AccountHolderId"];
            amount: components["schemas"]["Money"];
            currency: string;
            /** @enum {string} */
            state: "pending_compliance" | "pending_issuance" | "settled" | "failed";
            failure_reason_code: string | null;
            x_partner_reference: string | null;
            quote_id: string | null;
            quote_rate: string | null;
            quote_stablecoin_amount: components["schemas"]["Money"] | null;
            quote_partner_fee_fiat: components["schemas"]["Money"] | null;
            bank_debit_transfer_id: string | null;
            partner_status: string | null;
            last_event_at: components["schemas"]["TimestampUtc"] | null;
            metadata: {
                [key: string]: unknown;
            } | null;
            /** @enum {string|null} */
            settlement_order: "hold_first" | "debit_first" | null;
            idempotency_key: string;
            correlation_id: string;
            /** @enum {string} */
            ramp_profile: "mock" | "sandbox" | "coinbase";
            hosted_redirect_url: string | null;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
            settled_at: components["schemas"]["TimestampUtc"] | null;
        };
        FundingRequestCreate: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            fiat_amount: components["schemas"]["Money"];
            /** @enum {string} */
            fiat: "USD";
            /** @enum {string} */
            stablecoin: "USDC" | "dUSDC" | "USDT" | "RLUSD";
            chain: components["schemas"]["ChainRef"];
            source_bank_account_id: string;
            /** @enum {string} */
            source_bank_account_type?: "savings" | "checking";
            pool_bank_account_id: string;
            destination_address: string;
            memo?: string;
            return_url?: string;
            /** @enum {string} */
            settlement_order?: "hold_first" | "debit_first";
        };
        OffRampRequest: {
            id?: components["schemas"]["OffRampRequestId"];
            /** Format: uuid */
            tenant_id?: string;
            /** Format: uuid */
            workspace_id?: string;
            chain: components["schemas"]["ChainDescriptor"];
            account_holder_id?: components["schemas"]["AccountHolderId"];
            amount?: components["schemas"]["Money"];
            currency?: string;
            /** @enum {string} */
            state?: "pending_compliance" | "pending_burn" | "awaiting_institution_credit" | "settled" | "failed";
            failure_reason_code?: string | null;
            x_partner_reference?: string | null;
            bank_credit_transfer_id?: string | null;
            partner_status?: string | null;
            last_event_at?: components["schemas"]["TimestampUtc"] | null;
            metadata?: {
                [key: string]: unknown;
            } | null;
            idempotency_key?: string;
            correlation_id?: string;
            /** @enum {string} */
            ramp_profile?: "mock" | "sandbox" | "coinbase";
            hosted_redirect_url?: string | null;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
            settled_at?: components["schemas"]["TimestampUtc"] | null;
        };
        OffRampRequestCreate: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            stablecoin_amount: components["schemas"]["Money"];
            /** @enum {string} */
            stablecoin: "USDC" | "dUSDC" | "USDT" | "RLUSD";
            chain: components["schemas"]["ChainRef"];
            burn_tx_hash: string;
            source_address: string;
            settlement_bank_account_id: string;
            savings_bank_account_id: string;
            /** @enum {string} */
            destination_bank_account_type?: "savings" | "checking";
            destination_account: components["schemas"]["CuPayoutAccountRef"];
            memo?: string;
            return_url?: string;
        };
        PaymentQuoteRequest: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            from_wallet_id: components["schemas"]["WalletId"];
            to_address: string;
            /** Format: uuid */
            token_deployment_id: string;
            gross_amount: components["schemas"]["Money"];
            chain_ref?: string;
            /** @enum {string} */
            channel?: "end_user_mobile" | "end_user_web" | "ecommerce" | "api" | "external_wallet";
            memo?: string | null;
        };
        PaymentQuote: {
            quote_id?: string;
            gross_amount?: components["schemas"]["Money"];
            net_amount?: components["schemas"]["Money"];
            fee_snapshot?: {
                beneficiary?: string;
                /** @enum {string} */
                basis?: "flat" | "bps" | "percent";
                rate?: components["schemas"]["Money"];
                computed_amount?: components["schemas"]["Money"];
            }[];
            fee_fingerprint?: string;
            compliance_fingerprint?: string;
            /** @enum {string} */
            compliance_decision?: "allow" | "review" | "block";
            compliance_reason_code?: string;
            expires_at?: components["schemas"]["TimestampUtc"];
            within_limits?: boolean;
            daily_remaining?: {
                tx_count?: number;
                gross_amount?: components["schemas"]["Money"];
            };
        };
        PaymentSimulation: {
            would_succeed: boolean;
            revert_reason: string | null;
            balance_sufficient: boolean;
            allowance_sufficient: boolean;
            gas_estimate: string;
            fees: {
                gross_amount: components["schemas"]["Money"];
                net_amount: components["schemas"]["Money"];
                total_fee_amount: components["schemas"]["Money"];
            };
        };
        /** @enum {string} */
        StatusCanonical: "queued" | "pending" | "success" | "failed";
        /** @example 25.00 */
        Money: string;
        /** Format: date-time */
        TimestampUtc: string;
        PaymentList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["Payment"][];
        };
        PaymentCreate: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            from_wallet_id: components["schemas"]["WalletId"];
            to_address: string;
            /** Format: uuid */
            token_deployment_id: string;
            gross_amount: components["schemas"]["Money"];
            chain_ref?: string;
            /** @enum {string} */
            channel?: "end_user_mobile" | "end_user_web" | "ecommerce" | "api" | "external_wallet";
            /** @enum {string} */
            display_type?: "p2p_send" | "external_send" | "escrow_create" | "escrow_release" | "funding" | "off_ramp" | "receive";
            memo?: string | null;
            /** @enum {string} */
            sandbox_scenario?: "allow" | "review" | "block";
        };
        Payment: {
            id: components["schemas"]["PaymentId"];
            /** Format: uuid */
            tenant_id: string;
            channel: string;
            /** @deprecated */
            chain_id: string;
            chain: components["schemas"]["ChainDescriptor"];
            tx_ref: string | null;
            from_wallet_id: components["schemas"]["WalletId"];
            from_wallet_address: string;
            to_account_holder_id: components["schemas"]["AccountHolderId"] | null;
            open_compliance_case_id: components["schemas"]["ComplianceCaseId"] | null;
            from_account_holder_id: components["schemas"]["AccountHolderId"] | null;
            to_address: string;
            to_wallet_id: components["schemas"]["WalletId"] | null;
            /** Format: uuid */
            token_deployment_id: string;
            token_symbol: string;
            gross_amount: components["schemas"]["Money"];
            net_amount: components["schemas"]["Money"];
            fee_snapshot: {
                beneficiary?: string;
                basis?: string;
                rate?: components["schemas"]["Money"];
                computed_amount?: components["schemas"]["Money"];
            }[];
            fee_schedule_ref: {
                /** Format: uuid */
                schedule_id?: string;
                version?: number;
            };
            memo: string | null;
            /** @enum {string} */
            display_type: "p2p_send" | "external_send" | "escrow_create" | "escrow_release" | "funding" | "off_ramp" | "receive";
            /** @enum {string} */
            status: "pending_quote" | "pending_compliance" | "pending_approval" | "pending_confirm" | "pending_sign" | "submission_pending" | "submission_unknown" | "on_chain_pending" | "confirmed" | "reorg_detected" | "blocked" | "failed" | "cancelled";
            status_canonical: components["schemas"]["StatusCanonical"];
            failure_reason_code: string | null;
            failure_reason_detail: string | null;
            is_retryable: boolean | null;
            idempotency_key: string;
            correlation_id: components["schemas"]["CorrelationId"];
            signing_expires_at: components["schemas"]["TimestampUtc"] | null;
            created_at: components["schemas"]["TimestampUtc"];
            finalized_at: components["schemas"]["TimestampUtc"] | null;
        };
        PaymentEventList: {
            data?: components["schemas"]["PaymentEvent"][];
        };
        EscrowList: {
            data: components["schemas"]["Escrow"][];
            next_cursor: string | null;
            has_more: boolean;
        };
        EscrowCreate: {
            recipient_ref: string;
            /** Format: uuid */
            token_deployment_id: string;
            chain_ref?: string;
            sender_wallet_id: components["schemas"]["WalletId"];
            amount: string;
            ttl_seconds: number;
            metadata?: Record<string, never>;
        };
        EscrowCreateResponse: {
            escrow: components["schemas"]["Escrow"];
            claim_token: string;
            /** Format: uri */
            claim_url: string;
            claim_url_short?: string | null;
            claim_token_expires_at: components["schemas"]["TimestampUtc"];
            signing_expires_at?: components["schemas"]["TimestampUtc"] | null;
        };
        Escrow: {
            id: components["schemas"]["EscrowId"];
            chain: components["schemas"]["ChainDescriptor"];
            fingerprint: string;
            amount: components["schemas"]["Money"];
            /** Format: uuid */
            token_deployment_id: string;
            token_symbol?: string;
            sender_wallet_id: components["schemas"]["WalletId"];
            recipient_ref: string;
            /** @enum {string} */
            state: "pending_approval" | "pending" | "claimed" | "cancelled" | "expired";
            expires_at: components["schemas"]["TimestampUtc"];
            on_chain_payment_id?: string | null;
            create_tx_hash?: string | null;
            release_tx_hash?: string | null;
            fee_accruals?: components["schemas"]["EscrowFeeAccrual"][];
            net_amount?: components["schemas"]["Money"] | null;
            claimed_at?: components["schemas"]["TimestampUtc"] | null;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        EscrowEventList: {
            data: components["schemas"]["EscrowEvent"][];
        };
        EscrowCancelInit: {
            escrow_id: components["schemas"]["EscrowId"];
            /** @enum {string} */
            action: "cancel";
            action_expires_at: components["schemas"]["TimestampUtc"];
        };
        TransactionList: {
            data: components["schemas"]["Transaction"][];
            next_cursor: string | null;
            has_more: boolean;
        };
        PaymentRequestList: {
            data: components["schemas"]["PaymentRequest"][];
            next_cursor?: string | null;
            has_more: boolean;
        };
        PaymentRequestCreate: {
            payer: {
                account_holder_id?: components["schemas"]["AccountHolderId"] | null;
                /** Format: email */
                email?: string | null;
                phone?: string | null;
            };
            amount: components["schemas"]["Money"];
            /** Format: uuid */
            token_deployment_id: string;
            memo?: string | null;
        };
        PaymentRequest: {
            id?: components["schemas"]["PaymentRequestId"];
            requester_id?: components["schemas"]["AccountHolderId"];
            payer_id?: components["schemas"]["AccountHolderId"] | null;
            payer_lookup?: string | null;
            amount?: components["schemas"]["Money"];
            /** Format: uuid */
            token_deployment_id?: string;
            memo?: string | null;
            /** @enum {string} */
            state?: "pending" | "approved" | "declined" | "expired" | "cancelled";
            expires_at?: components["schemas"]["TimestampUtc"];
            spawned_txn_id?: components["schemas"]["PaymentId"] | null;
            decline_reason?: string | null;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
        };
        /** @example wlt_1A2b3C4d5E6f7G8h9I0jK1 */
        WalletId: string;
        ReceiveQrRequest: {
            /** Format: uuid */
            token_deployment_id?: string;
            amount?: components["schemas"]["Money"] | null;
            memo?: string | null;
            payment_request_id?: components["schemas"]["PaymentRequestId"] | null;
        };
        ReceiveQr: {
            uri?: string;
            png_data_url?: string;
        };
        AccountHolderList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["AccountHolder"][];
        };
        AccountHolderCreate: {
            /** @enum {string} */
            tier?: "tier_1" | "tier_2";
            cip_payload?: {
                name_hash?: string;
                dob_hash?: string;
                id_hash?: string;
                address_hash?: string;
            };
        };
        AccountHolder: {
            id: components["schemas"]["AccountHolderId"];
            /** Format: uuid */
            tenant_id?: string;
            /** @enum {string} */
            state: "active" | "held" | "closed" | "closed_uncooperative" | "provisioning_failed";
            state_reason?: string | null;
            state_changed_at?: components["schemas"]["TimestampUtc"] | null;
            /** @enum {string} */
            tier: "tier_1" | "tier_2";
            /** @enum {string} */
            tier_2_uplift_status?: "not_requested" | "pending" | "passed" | "failed";
            first_use_completed: boolean;
            cip_payload?: {
                name_hash?: string;
                dob_hash?: string;
                id_hash?: string;
                address_hash?: string;
            } | null;
            cip_accepted_at?: components["schemas"]["TimestampUtc"] | null;
            /** @enum {string} */
            merchant_role_state?: "none" | "pending_review" | "approved" | "rejected" | "revoked";
            auto_save_contacts?: boolean;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
            /** Format: email */
            email?: string | null;
            first_name?: string | null;
            last_name?: string | null;
            phone?: string | null;
            /** Format: uri */
            avatar_url?: string | null;
        };
        MemberProductEnrollment: {
            product: string;
            /** @enum {string} */
            status: "not_opened" | "setup_required" | "opening" | "active" | "requires_review";
            terms_version: string | null;
            /** Format: date-time */
            accepted_at: string | null;
            credit: {
                amount: string;
                /** Format: uuid */
                token_deployment_id: string;
                /** @enum {string} */
                status: "pending" | "submitted" | "settled" | "requires_review";
                transaction_hash: string | null;
            } | null;
        };
        CuPayoutAccountRef: {
            routing_number: string;
            account_number: string;
            account_holder_name: string;
        };
        AccountHolderSelfBankBalance: {
            /** @enum {string} */
            currency: "USD";
            available_balance: components["schemas"]["Money"];
            current_balance: components["schemas"]["Money"];
            as_of: components["schemas"]["TimestampUtc"];
        };
        AccountHolderSelfBalance: {
            balances: components["schemas"]["AccountHolderSelfBalanceEntry"][];
        };
        MemberPaymentRecovery: {
            payment: components["schemas"]["Payment"];
            /** @enum {string} */
            state: "awaiting_approval" | "approval_expired" | "on_hold" | "processing" | "completed" | "cancelled" | "failed";
            can_continue: boolean;
            can_cancel: boolean;
        };
        AccountHolderSelfTransactionList: {
            data: components["schemas"]["AccountHolderSelfTransaction"][];
            next_cursor: string | null;
            has_more: boolean;
        };
        AccountHolderConsentState: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            current_policies: components["schemas"]["CurrentPolicy"][];
            accepted: components["schemas"]["Consent"][];
            missing_consents: components["schemas"]["MissingConsent"][];
            consents_current: boolean;
            first_use_completed: boolean;
        };
        ConsentAcceptRequest: {
            accepted: components["schemas"]["ConsentAccept"][];
        };
        DataExport: {
            id: components["schemas"]["DataExportId"];
            account_holder_id: components["schemas"]["AccountHolderId"];
            /** @enum {string} */
            state: "queued" | "processing" | "ready" | "expired" | "failed";
            /** Format: uri */
            signed_url: string | null;
            url_expires_at: components["schemas"]["TimestampUtc"] | null;
            requested_at: components["schemas"]["TimestampUtc"];
            started_at: components["schemas"]["TimestampUtc"] | null;
            completed_at: components["schemas"]["TimestampUtc"] | null;
            failure_reason: string | null;
        };
        AccountHolderAvatarUploadUrl: {
            /** @example image/png */
            content_type: string;
            content_length: number;
        };
        AccountHolderAvatarUploadUrlResponse: {
            /** Format: uri */
            upload_url: string;
            object_key: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        AccountHolderAvatarConfirm: {
            object_key: string;
        };
        AccountHolderAvatarUrl: {
            /** Format: uri */
            url: string | null;
        };
        TokenAuthorityList: {
            data: components["schemas"]["TokenAuthority"][];
        };
        RegisterAuthorityRequest: {
            /** @enum {string} */
            kind: "server_key" | "safe";
            /**
             * @default operator
             * @enum {string}
             */
            purpose: "operator" | "service_account";
            label?: string;
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            address?: string;
            /** @example msf_1A2b3C4d5E6f7G8h9I0jK1 */
            safeRef?: string;
        };
        TokenAuthority: {
            id: components["schemas"]["TokenAuthorityId"];
            /** @enum {string} */
            kind: "server_key" | "safe";
            /** @enum {string} */
            purpose: "operator" | "service_account";
            safe_purpose: ("fund_vault" | "token_control" | "multi_purpose") | null;
            managed_safe_state: ("deploying" | "active" | "decommissioned") | null;
            address: string;
            label: string | null;
            managed_safe_id: components["schemas"]["ManagedSafeId"] | null;
            treasury_wallet_id: components["schemas"]["TreasuryWalletId"] | null;
            /** Format: date-time */
            verified_at: string | null;
            created_at: components["schemas"]["TimestampUtc"];
        };
        CreateControlSafeRequest: {
            /** Format: uuid */
            chain_id: string;
            name: string;
            signer_staff_ids: components["schemas"]["StaffId"][];
            threshold: number;
            acknowledged_unsafe?: boolean;
        };
        /** @example tka_1A2b3C4d5E6f7G8h9I0jK1 */
        TokenAuthorityId: string;
        TokenAuthorityDetail: components["schemas"]["TokenAuthority"] & {
            roles: components["schemas"]["AuthorityRoleAssignment"][];
        };
        AuthorityProofChallengeResponse: {
            authority_id: components["schemas"]["TokenAuthorityId"];
            challenge: string;
            message: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        SubmitAuthorityProofRequest: {
            challenge: string;
            signature: string;
        };
        CustomerTokenList: {
            data: components["schemas"]["CustomerToken"][];
        };
        CustomerToken: {
            id: components["schemas"]["CustomerTokenId"];
            /** @enum {string} */
            standard: "erc20" | "erc721" | "erc1155";
            symbol: string;
            name: string;
            decimals: number | null;
            /** @enum {string} */
            status: "pending_deploy" | "awaiting_admin_setup" | "active" | "paused" | "deprecated" | "failed_resumable" | "failed_terminal";
            /**
             * Format: uuid
             * @deprecated
             */
            chain_id: string;
            chain: components["schemas"]["ChainDescriptor"];
            token_proxy_address: string | null;
            access_registry_proxy_address: string | null;
            /** @enum {string|null} */
            access_control: "allowlist" | "denylist" | null;
            created_at: components["schemas"]["TimestampUtc"];
        };
        ExplorableContractsResponse: {
            customer_token_id: components["schemas"]["CustomerTokenId"];
            contracts: components["schemas"]["ExplorableContract"][];
        };
        ContractReadResponse: {
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** @enum {string} */
            contract: "token" | "access_registry" | "roles_modifier";
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            address: string;
            /** @example balanceOf */
            function: string;
            result: string | number | boolean | unknown[] | {
                [key: string]: unknown;
            } | null;
        };
        ProvenanceVerifyResponse: {
            ok: boolean;
            /** @enum {string|null} */
            reason?: "unanchored" | "chain_broken" | "head_mismatch" | "signature_invalid" | "signer_unreachable" | null;
            /** Format: uuid */
            checkpoint_id?: string | null;
            version_count?: number | null;
            recovered_signer?: string | null;
            trusted_signer?: string | null;
        };
        LogSthResponse: {
            tree_size: number;
            root_hash: string;
            /** Format: int64 */
            timestamp_ms: number;
            eip712_chain_id: number;
            signature: string;
            signer_address: string;
            /** Format: date-time */
            signed_at: string;
        };
        LogInclusionResponse: {
            leaf_data: string;
            leaf_index: number;
            tree_size: number;
            proof: string[];
            root: string;
        };
        LogConsistencyResponse: {
            first: number;
            second: number;
            proof: string[];
            first_root: string;
            second_root: string;
        };
        DocumentUploadUrlResponse: {
            upload_url: string;
            object_key: string;
            /** Format: date-time */
            expires_at: string;
        };
        DocumentResponse: {
            /** Format: uuid */
            id: string;
            field_path: string;
            /** @enum {string} */
            visibility: "public" | "gated";
            content_hash: string;
            content_type: string;
            byte_size: number;
            /** Format: date-time */
            uploaded_at: string;
        };
        DocumentAccessResponse: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            visibility: "public" | "gated";
            content_hash: string;
            url: string;
            /** Format: date-time */
            url_expires_at: string | null;
        };
        RwaTokenMetadata: {
            name: string;
            image?: string | null;
            attributes: {
                trait_type: string;
                value: unknown;
                display_type?: string | null;
            }[];
        } & {
            [key: string]: unknown;
        };
        RwaContractMetadata: {
            name: string;
            image?: string | null;
            external_link?: string | null;
        };
        CapTableSummaryResponse: {
            /** @enum {string} */
            standard: "erc20" | "erc721" | "erc1155";
            total_supply: string;
            holder_count: number;
            as_of_block: string | null;
            /** Format: date-time */
            rebuilt_at: string | null;
        };
        CapTableHoldersResponse: {
            data: components["schemas"]["CapTableHolder"][];
            next_cursor: string | null;
            has_more: boolean;
        };
        CapTableInstancesResponse: {
            data: components["schemas"]["CapTableInstance"][];
            next_cursor: string | null;
            has_more: boolean;
        };
        CreateDistributionRequest: {
            /** @enum {string} */
            kind: "dividend" | "interest" | "redemption_proceeds" | "royalty" | "capital_return";
            payout_token_address: string;
            total_amount_raw: string;
        };
        RwaDistributionResponse: {
            id: components["schemas"]["RwaDistributionId"];
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** @enum {string} */
            kind: "dividend" | "interest" | "redemption_proceeds" | "royalty" | "capital_return";
            /** @enum {string} */
            state: "draft" | "snapshotting" | "funding" | "paying" | "completed" | "failed";
            snapshot_block: string;
            payout_token_address: string;
            total_amount_raw: string;
            per_unit_basis: string;
            treasury_transfer_id: components["schemas"]["TreasuryTransferId"] | null;
            payout_count: number;
            payouts: components["schemas"]["DistributionPayout"][];
            /** Format: date-time */
            created_at: string;
        };
        /** @example dist_1A2b3C4d5E6f7G8h9I0jK1 */
        RwaDistributionId: string;
        ExecuteDistributionRequest: {
            treasury_wallet_id: components["schemas"]["TreasuryWalletId"];
        };
        DeployErc20Request: {
            /** Format: uuid */
            chain_id: string;
            /** @example Acme Points */
            name: string;
            /** @example ACME */
            symbol: string;
            /** @example 18 */
            decimals: number;
            /** @example 0x1111111111111111111111111111111111111111 */
            adminSafeAddress: string;
            /**
             * @example denylist
             * @enum {string}
             */
            accessControl?: "allowlist" | "denylist";
        };
        DeployErc20Response: {
            operation_id: components["schemas"]["TokenizationOperationId"];
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** @example pending_deploy */
            status: string;
            /** @example  */
            token_proxy_address: string;
        };
        DeployErc721Request: {
            /** Format: uuid */
            chain_id: string;
            /** @example Acme Deeds */
            name: string;
            /** @example DEED */
            symbol: string;
            /** @example 0x1111111111111111111111111111111111111111 */
            adminSafeAddress: string;
            /**
             * @example allowlist
             * @enum {string}
             */
            accessControl?: "allowlist" | "denylist";
        };
        DeployErc1155Request: {
            /** Format: uuid */
            chain_id: string;
            /** @example Acme Fractions */
            name: string;
            /** @example FRAC */
            symbol: string;
            /** @example 0x1111111111111111111111111111111111111111 */
            adminSafeAddress: string;
            /**
             * @example allowlist
             * @enum {string}
             */
            accessControl?: "allowlist" | "denylist";
        };
        MintTokenRequest: {
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            to: string;
            /** @example 1000000 */
            amount?: string;
            /** @example 7 */
            tokenId?: string;
            /** @example ipfs://bafy.../7.json */
            tokenUri?: string;
            /**
             * @example [
             *       "2",
             *       "3"
             *     ]
             */
            tokenIds?: string[];
            /**
             * @example [
             *       "5",
             *       "7"
             *     ]
             */
            amounts?: string[];
            tokenUris?: string[];
            idempotencyKey?: string;
        };
        MintTokenResponse: {
            operation_id: components["schemas"]["TokenizationOperationId"];
            safe_tx_hash: string;
            typed_data: components["schemas"]["SafeEip712TypedData"];
            status: components["schemas"]["TokenizationOperationStatus"];
        };
        BurnTokenRequest: {
            /** @example 1000000 */
            amount?: string;
            /** @example 7 */
            tokenId?: string;
            /**
             * @example [
             *       "2",
             *       "3"
             *     ]
             */
            tokenIds?: string[];
            /**
             * @example [
             *       "5",
             *       "7"
             *     ]
             */
            amounts?: string[];
            idempotencyKey?: string;
        };
        RecoverTokenRequest: {
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            account: string;
            /** @example 1000000 */
            amount: string;
            idempotencyKey?: string;
        };
        RoleAssignmentRequest: {
            /** @example MINTER_ROLE */
            role: string;
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            account: string;
            idempotencyKey?: string;
        };
        EnableAccessRegistryRequest: {
            /**
             * @example allowlist
             * @enum {string}
             */
            mode: "allowlist" | "denylist";
            idempotencyKey?: string;
        };
        EnableAccessRegistryResponse: {
            operation_id: components["schemas"]["TokenizationOperationId"];
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** @enum {string} */
            access_control: "allowlist" | "denylist";
            /** @example relayed */
            status: string;
        };
        DisableAccessRegistryRequest: {
            idempotencyKey?: string;
        };
        AccessListMutationRequest: {
            /**
             * @example [
             *       "0x91De3939ffe81F121Dc192ef1419d353100822bB"
             *     ]
             */
            addresses: string[];
            idempotencyKey?: string;
        };
        TreasuryEligibilityResponse: {
            customer_token_id: components["schemas"]["CustomerTokenId"];
            treasury_enabled: boolean;
            is_stable: boolean;
        };
        TreasuryEnableRequest: {
            is_stable?: boolean;
        };
        PauseTokenRequest: {
            idempotencyKey?: string;
        };
        RawSafeTxRequest: {
            /**
             * @example token
             * @enum {string}
             */
            contract: "token" | "access_registry" | "roles_modifier";
            /** @example contractUriUpdate */
            function: string;
            /**
             * @example [
             *       "ipfs://Qm…/contract.json"
             *     ]
             */
            args?: string[];
            idempotencyKey?: string;
        };
        SetMintPolicyRequest: {
            authorityId: components["schemas"]["TokenAuthorityId"];
            /** @enum {string} */
            functionName: "mint";
            /** @example 1000000000 */
            amountCapRaw: string;
            idempotencyKey?: string;
        };
        RevokeMintPolicyRequest: {
            authorityId: components["schemas"]["TokenAuthorityId"];
            idempotencyKey?: string;
        };
        PolicyMintRequest: {
            authorityId: components["schemas"]["TokenAuthorityId"];
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            to: string;
            /** @example 1000000 */
            amount: string;
            idempotencyKey?: string;
        };
        PolicyMintBuildResponse: {
            operation_id: components["schemas"]["TokenizationOperationId"];
            module_tx_hash: string;
            module_typed_data: components["schemas"]["ModuleTxEip712TypedData"];
            status: components["schemas"]["TokenizationOperationStatus"];
        };
        /** @example tkop_1A2b3C4d5E6f7G8h9I0jK1 */
        TokenizationOperationId: string;
        SubmitModuleSignatureRequest: {
            signature: string;
        };
        TokenizationOperation: {
            id: components["schemas"]["TokenizationOperationId"];
            customer_token_id: components["schemas"]["CustomerTokenId"];
            chain: components["schemas"]["ChainDescriptor"];
            /**
             * @example mint
             * @enum {string}
             */
            kind: "mint" | "burn" | "recover" | "grant_role" | "revoke_role" | "set_policy" | "set_mint_policy" | "access_list_add" | "access_list_remove" | "policy_mint" | "gasless_relay" | "pause" | "unpause" | "raw_safe_tx";
            status: components["schemas"]["TokenizationOperationStatus"];
            to: string | null;
            amount: string | null;
            role: string | null;
            account: string | null;
            addresses: string[] | null;
            access_registry_proxy_address: string | null;
            safe_tx_hash: string | null;
            threshold: number;
            signatures: components["schemas"]["TokenizationOperationSignature"][];
            threshold_met: boolean;
            tx_hash: string | null;
            typed_data: components["schemas"]["SafeEip712TypedData"] | null;
            authority_id: components["schemas"]["TokenAuthorityId"] | null;
            amount_cap_raw: string | null;
            function_name: string | null;
            module_typed_data: components["schemas"]["ModuleTxEip712TypedData"] | null;
            module_tx_hash: string | null;
            forward_request_typed_data: components["schemas"]["ForwardRequestEip712TypedData"] | null;
            from: string | null;
            raw_contract: string | null;
            raw_function: string | null;
            raw_args: string[] | null;
            /** Format: date-time */
            created_at: string;
            /** Format: date-time */
            updated_at: string;
        };
        GaslessTransferRequest: {
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            from: string;
            /** @example 0xa7DA7ceB2a3286Da8bea63c43dB1D19da9109b28 */
            to: string;
            /** @example 1000000 */
            amount: string;
            idempotencyKey?: string;
        };
        GaslessTransferRequestBuildResponse: {
            operation_id: components["schemas"]["TokenizationOperationId"];
            forward_request_typed_data: components["schemas"]["ForwardRequestEip712TypedData"];
            status: components["schemas"]["TokenizationOperationStatus"];
        };
        GaslessRelayRequest: {
            forwardRequest: components["schemas"]["ForwardRequestBody"];
            signature: string;
        };
        DeprecateTokenResponse: {
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /**
             * @example deprecated
             * @enum {string}
             */
            status: "deprecated";
        };
        TokenizationOperationList: {
            data: components["schemas"]["TokenizationOperation"][];
        };
        SubmitMintSignatureRequest: {
            /** @example 0xa7DA7ceB2a3286Da8bea63c43dB1D19da9109b28 */
            signer: string;
            signature: string;
        };
        FeeScheduleList: components["schemas"]["CursorPage"] & {
            data?: components["schemas"]["FeeSchedule"][];
        };
        FeeScheduleProposal: {
            rules: {
                /** @enum {string} */
                beneficiary: "institution" | "custody_provider" | "screening_provider" | "issuer" | "integrator" | "external";
                beneficiary_address?: string;
                label?: string;
                applies_to_tx_types: components["schemas"]["FeeScheduleTxType"][];
                /** @enum {string} */
                basis: "flat" | "bps" | "percent";
                value: components["schemas"]["Money"];
                min_amount?: components["schemas"]["Money"];
                max_amount?: components["schemas"]["Money"];
            }[];
        };
        FeeSchedule: {
            id?: components["schemas"]["FeeScheduleId"];
            /** Format: uuid */
            tenant_id?: string;
            version?: number;
            /** @enum {string} */
            status?: "draft" | "committed" | "superseded";
            effective_from?: components["schemas"]["TimestampUtc"] | null;
            effective_to?: components["schemas"]["TimestampUtc"] | null;
            rules?: components["schemas"]["FeeRule"][];
            committed_by_staff_id?: components["schemas"]["StaffId"] | null;
            committed_at?: components["schemas"]["TimestampUtc"] | null;
            created_at?: components["schemas"]["TimestampUtc"];
            updated_at?: components["schemas"]["TimestampUtc"];
        };
        FeeRule: {
            /** Format: uuid */
            id?: string;
            applies_to_tx_types?: components["schemas"]["FeeScheduleTxType"][];
            /** @enum {string} */
            beneficiary?: "institution" | "xkova" | "custody_provider" | "screening_provider" | "issuer" | "integrator" | "external";
            label?: string | null;
            beneficiary_address?: string | null;
            /** @enum {string} */
            basis?: "flat" | "bps" | "percent";
            value?: components["schemas"]["Money"];
            min_amount?: components["schemas"]["Money"] | null;
            max_amount?: components["schemas"]["Money"] | null;
        };
        Chain: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            kind: "evm" | "svm" | "utxo" | "xrpl";
            chain_ref: string;
            name: string;
            /** @enum {string} */
            status: "active" | "ready" | "deferred";
            is_testnet: boolean;
            native_symbol: string;
        };
        MemberAuthHostedAuthorizationStartRequest: {
            origin: string;
            /** Format: uri */
            redirect_uri: string;
            state: string;
            code_challenge: string;
            /** @enum {string} */
            code_challenge_method: "S256";
        };
        MemberAuthHostedAuthorizationStart: {
            /** Format: uri */
            authorization_url: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        MemberAuthHostedAuthorizationExchange: {
            attempt_id: components["schemas"]["MemberAuthOperationAttemptToken"];
            code: string;
            code_verifier: string;
            /** Format: uri */
            redirect_uri: string;
        };
        MemberAuthSessionMaterial: {
            /** Format: uuid */
            session_id: string;
            refresh_token: string;
            expires_in: number;
            member: components["schemas"]["MemberAuthSummary"];
        };
        MemberActionStartRequest: {
            resource_type: components["schemas"]["MemberActionResourceType"];
            resource_id: string;
            action: components["schemas"]["MemberActionName"];
            /** Format: uri */
            origin: string;
            /** Format: uri */
            return_uri: string;
            state: string;
            code_challenge: string;
            /** @enum {string} */
            code_challenge_method: "S256";
        };
        MemberActionAuthorizationStart: components["schemas"]["MemberActionHostedAuthorizationStart"] | components["schemas"]["MemberActionExternalAuthorizationStart"];
        MemberActionExternalCompletionRequest: {
            action_token: string;
            provider_proof: string;
        };
        MemberActionCompletion: {
            signing_exchange_code: string;
            /** Format: uri */
            signing_url: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        AccountCenterHandoffStartRequest: {
            intent: components["schemas"]["AccountCenterIntent"];
            origin: string;
            /** Format: uri */
            return_uri: string;
            state: string;
            code_challenge: string;
            /** @enum {string} */
            code_challenge_method: "S256";
        };
        AccountCenterHandoffStart: {
            /** Format: uri */
            handoff_url: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        AccountCenterHandoffExchange: {
            /** Format: uuid */
            attempt_id: string;
            code: string;
            code_verifier: string;
            /** Format: uri */
            return_uri: string;
        };
        AccountCenterHandoffCompletion: {
            /** @enum {string} */
            status: "completed";
            intent: components["schemas"]["AccountCenterIntent"];
            signing_exchange_code?: string | null;
            /** Format: uri */
            signing_url?: string | null;
        };
        MemberAuthProofChallengeRequest: {
            origin: string;
            /** Format: uri */
            redirect_uri: string;
        };
        MemberAuthProofChallenge: {
            nonce: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        MemberAuthProofExchange: {
            attempt_id: components["schemas"]["MemberAuthOperationAttemptToken"];
            proof_token: string;
        };
        MemberAuthRefresh: {
            attempt_id: components["schemas"]["MemberAuthOperationAttemptToken"];
            refresh_token: string;
        };
        MemberAuthSignOut: {
            /**
             * @default session
             * @enum {string}
             */
            scope: "session" | "global";
        };
        MemberAuthSessionInfo: {
            /** Format: uuid */
            session_id: string;
            account_holder_id: components["schemas"]["AccountHolderId"];
            provider_subject: string;
            expires_at: components["schemas"]["TimestampUtc"];
            action_readiness: components["schemas"]["MemberActionReadiness"];
        };
        MemberAuthApplicationSummary: {
            /** Format: uuid */
            id: string;
            /** Format: uuid */
            workspace_id: string;
            api_key_id: components["schemas"]["ApiKeyId"];
            api_key_name: string;
            api_key_prefix: string | null;
            publishable_key: string;
            name: string;
            /** @enum {string} */
            provider_kind: "xkova_hosted" | "oidc" | "signed_launch";
            enrollment_mode: components["schemas"]["MemberAuthEnrollmentMode"];
            is_default: boolean;
            /** @enum {string} */
            status: "active" | "principal_disabled";
            config_version: number;
            session_policy_version: number;
            max_auth_age_seconds: number;
            required_acr_values: string[];
            action_authorization_enabled: boolean;
            action_max_auth_age_seconds: number;
            action_required_acr_values: string[];
            action_required_amr_values: string[];
            action_policy_version: number;
            origins: components["schemas"]["MemberAuthAllowedOriginEntry"][];
            redirects: components["schemas"]["MemberAuthRedirectUrlEntry"][];
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        MemberAuthHostedApplicationCreate: {
            api_key_id: components["schemas"]["ApiKeyId"];
            name: string;
            enrollment_mode: components["schemas"]["MemberAuthEnrollmentMode"];
            is_default?: boolean;
        };
        MemberAuthApplicationUpdate: {
            name?: string;
            enrollment_mode?: components["schemas"]["MemberAuthEnrollmentMode"];
            is_default?: boolean;
        };
        MemberAuthOidcApplicationUpsert: {
            name: string;
            /** Format: uri */
            issuer: string;
            audience: string;
            /** Format: uri */
            jwks_uri: string;
            allowed_jwt_algorithms: ("RS256" | "PS256" | "ES256" | "EdDSA")[];
            /** @enum {string} */
            proof_binding_mode: "authorization_nonce" | "server_assertion_jti";
            max_auth_age_seconds?: number;
            required_acr_values: string[];
            action_authorization_enabled: boolean;
            action_max_auth_age_seconds: number;
            action_required_acr_values: string[];
            action_required_amr_values: string[];
        };
        MemberAuthApplication: {
            /** Format: uuid */
            id: string;
            publishable_key: string;
            name: string;
            /** @enum {string} */
            provider_kind: "oidc";
            provider_namespace: string;
            /** Format: uri */
            issuer: string;
            audience: string;
            /** Format: uri */
            jwks_uri: string;
            allowed_jwt_algorithms: ("RS256" | "PS256" | "ES256" | "EdDSA")[];
            /** @enum {string} */
            proof_binding_mode: "authorization_nonce" | "server_assertion_jti";
            max_auth_age_seconds: number;
            required_acr_values: string[];
            action_authorization_enabled: boolean;
            action_max_auth_age_seconds: number;
            action_required_acr_values: string[];
            action_required_amr_values: string[];
            action_policy_version: number;
            config_version: number;
            session_policy_version: number;
        };
        MemberAuthRedirectUrlEntry: {
            /** Format: uuid */
            id: string;
            /** @enum {string} */
            purpose: "email_confirm" | "password_reset" | "magic_link" | "authorization_result";
            /** Format: uri */
            url: string;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        MemberAuthAllowedOriginEntry: {
            /** Format: uuid */
            id: string;
            origin: string;
            created_at: components["schemas"]["TimestampUtc"];
            updated_at: components["schemas"]["TimestampUtc"];
        };
        RwaAssetSchemaSummary: {
            /** Format: uuid */
            asset_schema_id: string;
            schema_key: string;
            display_name: string;
            latest_version: number | null;
            /** @enum {string|null} */
            latest_status: "draft" | "published" | null;
            has_draft: boolean;
            /** Format: date-time */
            created_at: string;
        };
        RwaAssetSchemaTemplate: {
            /** Format: uuid */
            asset_schema_id: string;
            schema_key: string;
            display_name: string;
            version: number;
            content_hash: string;
        };
        RwaCompilePreviewResponse: {
            compiled_json_schema: {
                [key: string]: unknown;
            };
            x_xkova_vocab: {
                [key: string]: unknown;
            };
            publishable: boolean;
            reason: string | null;
            reason_code: string | null;
        };
        RwaAssetSchemaRef: {
            /** Format: uuid */
            asset_schema_id: string;
            /** Format: uuid */
            version_id: string;
            version: number;
        };
        RwaAssetSchemaDetail: {
            /** Format: uuid */
            asset_schema_id: string;
            schema_key: string;
            display_name: string;
            /** Format: uuid */
            latest_version_id: string | null;
            /** Format: date-time */
            created_at: string;
            versions: {
                /** Format: uuid */
                version_id: string;
                version: number;
                /** @enum {string} */
                status: "draft" | "published" | "retired";
                compiled_json_schema: {
                    [key: string]: unknown;
                };
                x_xkova_vocab: {
                    [key: string]: unknown;
                };
                content_hash: string;
                /** Format: date-time */
                published_at: string | null;
            }[];
        };
        /** @example ctk_1A2b3C4d5E6f7G8h9I0jK1 */
        CustomerTokenId: string;
        /** @example rbd_1A2b3C4d5E6f7G8h9I0jK1 */
        SchemaRebindId: string;
        RwaAttesterView: {
            id: components["schemas"]["RwaAttesterId"];
            customer_token_id: string | null;
            display_name: string;
            attester_address: string;
            /** @enum {string} */
            role_label: "auditor" | "appraiser" | "custodian" | "escrow_agent" | "oracle" | "legal_counsel" | "other";
            /** Format: date-time */
            revoked_at: string | null;
            /** Format: date-time */
            created_at: string;
        };
        /** @example att_1A2b3C4d5E6f7G8h9I0jK1 */
        RwaAttesterId: string;
        RwaFieldDescriptor: {
            field_path: string;
            title: string | null;
            /** @enum {string} */
            mutability: "frozen" | "versioned" | "append-log";
            /** @enum {string} */
            visibility: "public" | "gated";
            /** @enum {string} */
            storage_backend: "inline" | "frozen" | "versioned" | "append-log" | "relationship" | "media" | "time-series" | "holder-positions";
            editable: boolean;
            current_value: unknown;
            version: number | null;
            entry_count: number | null;
        };
        RwaSchemaBinding: {
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** Format: uuid */
            asset_schema_id: string;
            version: number;
            /** Format: uuid */
            version_id: string;
            /** Format: date-time */
            bound_at: string;
        };
        CorporateActionResponse: {
            id: components["schemas"]["CorporateActionId"];
            customer_token_id: string;
            /** @enum {string} */
            kind: "redemption" | "split" | "consolidation" | "additional_issuance" | "capital_call" | "mandatory_conversion";
            state: string;
            params: {
                [key: string]: unknown;
            };
            snapshot_block: string | null;
            /** Format: date-time */
            freeze_at: string | null;
            legs: {
                sequence: number;
                leg: string;
                subject: string | null;
                operation_id: string | null;
            }[];
            /** Format: date-time */
            created_at: string;
        };
        /** @example cact_1A2b3C4d5E6f7G8h9I0jK1 */
        CorporateActionId: string;
        TenantBrandingTheme: {
            brand_name: string | null;
            legal_name: string | null;
            from_name: string | null;
            from_email: string | null;
            reply_to_email: string | null;
            support_email: string | null;
            logo_url: string | null;
            primary_color: string | null;
            secondary_color: string | null;
            accent_color: string | null;
            primary_color_dark: string | null;
            secondary_color_dark: string | null;
            accent_color_dark: string | null;
            email_button_color: string | null;
            email_bg_color: string | null;
            email_text_color: string | null;
            app_title: string | null;
            footer_text: string | null;
            terms_url: string | null;
            privacy_url: string | null;
            subject_override: string | null;
            intro_override: string | null;
            display_term_preset: ("member" | "customer" | "user" | "client") | null;
            copy_overrides: {
                singular?: string;
                plural?: string;
                possessive?: string;
            } | null;
        };
        EmailDnsRecord: {
            record: string;
            name: string;
            value: string;
            type: string;
            ttl: string | null;
            priority: number | null;
            status: string | null;
        };
        /** @example prt_1A2b3C4d5E6f7G8h9I0jK1 */
        PartnerId: string;
        /** @enum {string} */
        OnboardingIntent: "move_money" | "create_token" | "explore";
        WorkspaceToken: {
            /** Format: uuid */
            token_deployment_id: string;
            token_symbol: string;
            token_name: string;
            token_issuer: string;
            /** @enum {string} */
            asset_kind: "issuer" | "xkova_demo" | "tenant_issued";
            contract_ref: string;
            decimals: number | null;
            /** Format: uuid */
            chain_id: string;
            chain_ref: string;
            /** @enum {string} */
            source: "external" | "token_factory";
            /** @enum {string} */
            asset_standard: "fungible" | "erc721" | "erc1155";
            rails_eligible: boolean;
            sandbox_ramp_available: boolean;
            sandbox_faucet_contract_ref: string | null;
            /** @enum {string} */
            permit_strategy: "eip2612" | "permit2" | "none";
            certification: {
                /** @enum {string|null} */
                direct_send: "uncertified" | "certified" | "stale" | "revoked" | null;
                /** @enum {string|null} */
                escrow: "uncertified" | "certified" | "stale" | "revoked" | null;
            };
        };
        CursorPage: {
            data: unknown[];
            next_cursor: string | null;
            has_more: boolean;
        };
        /** @example whd_1A2b3C4d5E6f7G8h9I0jK1 */
        WebhookDeliveryId: string;
        WebhookEventEnvelope: {
            id: string;
            type: string;
            version: string;
            created_at: components["schemas"]["TimestampUtc"];
            /** @enum {string} */
            environment?: "sandbox" | "production";
            resource_type: string;
            resource_id: string;
            actor: {
                type: string;
            };
            data: {
                [key: string]: unknown;
            };
        };
        /** Format: uuid */
        CorrelationId: string;
        WebhookEventType: {
            name?: string;
            domain?: string;
            version?: string;
            sensitive?: boolean;
            example_payload?: {
                [key: string]: unknown;
            };
            deprecated_at?: components["schemas"]["TimestampUtc"] | null;
        };
        /** @example igw_1A2b3C4d5E6f7G8h9I0jK1 */
        IntegrationGatewayId: string;
        /** @example stf_1A2b3C4d5E6f7G8h9I0jK1 */
        StaffId: string;
        /** @example areq_1A2b3C4d5E6f7G8h9I0jK1 */
        ApprovalRequestId: string;
        GatewayEvent: {
            /** Format: uuid */
            id?: string;
            op?: string;
            /** @enum {string} */
            method?: "GET" | "POST";
            ok?: boolean;
            upstream_status?: number | null;
            error_code?: string | null;
            latency_ms?: number;
            idempotency_key?: string | null;
            created_at?: components["schemas"]["TimestampUtc"];
        };
        ChainDescriptor: {
            ref: string;
            /** @enum {string} */
            kind: "evm" | "svm" | "utxo" | "xrpl";
            name: string;
            is_testnet: boolean;
            native_symbol: string;
        };
        WalletTransactionSummary: {
            id: components["schemas"]["WalletId"];
            /** Format: uuid */
            tenant_id?: string;
            status: string;
            status_canonical: components["schemas"]["StatusCanonical"];
            gross_amount: components["schemas"]["Money"];
            net_amount: components["schemas"]["Money"];
            token_symbol?: string;
            to_address?: string;
            to_wallet_id?: components["schemas"]["WalletId"] | null;
            from_wallet_id?: components["schemas"]["WalletId"];
            tx_ref?: string | null;
            display_type?: string;
            memo?: string | null;
            failure_reason_code?: string | null;
            failure_reason_detail?: string | null;
            created_at: components["schemas"]["TimestampUtc"];
            finalized_at?: components["schemas"]["TimestampUtc"] | null;
        };
        LedgerEntry: {
            id: string;
            chain_id: number;
            block_number: string;
            block_timestamp: string;
            tx_hash: string;
            log_index: number;
            entry_index: number;
            wallet: string;
            token: string;
            /** @enum {string} */
            direction: "debit" | "credit";
            amount: string;
            /** @enum {string} */
            category: "transfer_in" | "transfer_out" | "fee_earned" | "fee_withdrawn" | "fee_withdrawn_destination" | "external_in" | "external_out";
            payment_fingerprint?: string | null;
            user_op_hash?: string | null;
            counterparty?: string | null;
        };
        /** @example cnt_1A2b3C4d5E6f7G8h9I0jK1 */
        ContactId: string;
        /** @example fnd_1A2b3C4d5E6f7G8h9I0jK1 */
        FundingRequestId: string;
        ChainRef: {
            /** @enum {string} */
            kind: "evm";
            chain_id: number;
        } | {
            /** @enum {string} */
            kind: "xrpl";
            /** @enum {string} */
            network: "mainnet" | "testnet";
        };
        /** @example ofr_1A2b3C4d5E6f7G8h9I0jK1 */
        OffRampRequestId: string;
        /** @example pay_1A2b3C4d5E6f7G8h9I0jK1 */
        PaymentId: string;
        /** @example cas_1A2b3C4d5E6f7G8h9I0jK1 */
        ComplianceCaseId: string;
        PaymentEvent: {
            id?: components["schemas"]["PaymentId"];
            from_state?: string | null;
            to_state?: string;
            occurred_at?: components["schemas"]["TimestampUtc"];
            /** @enum {string} */
            source?: "system" | "staff" | "provider" | "indexer";
            detail?: Record<string, never> | null;
            correlation_id?: components["schemas"]["CorrelationId"];
        };
        /** @example esc_1A2b3C4d5E6f7G8h9I0jK1 */
        EscrowId: string;
        EscrowFeeAccrual: {
            beneficiary: string;
            token: string;
            amount: components["schemas"]["Money"];
        };
        EscrowEvent: {
            id: components["schemas"]["EscrowId"];
            action: string;
            occurred_at: components["schemas"]["TimestampUtc"];
            /** @enum {string} */
            actor_type: "system" | "staff" | "integrator" | "service";
            /** @enum {string} */
            outcome: "success" | "failure" | "denied" | "partial";
            correlation_id: components["schemas"]["CorrelationId"];
            detail?: Record<string, never> | null;
        };
        Transaction: {
            id: components["schemas"]["PaymentId"] | components["schemas"]["EscrowId"];
            chain: components["schemas"]["ChainDescriptor"];
            /** @enum {string} */
            kind: "direct" | "escrow";
            status: string;
            status_canonical: components["schemas"]["StatusCanonical"];
            channel: string;
            amount: components["schemas"]["Money"];
            net_amount: components["schemas"]["Money"];
            token_symbol?: string;
            to_address?: string | null;
            recipient_ref?: string | null;
            memo?: string | null;
            display_type: string;
            tx_ref?: string | null;
            failure_reason_code?: string | null;
            created_at: components["schemas"]["TimestampUtc"];
            finalized_at?: components["schemas"]["TimestampUtc"] | null;
            /** @enum {string|null} */
            claim_state?: "pending" | "claimed" | "cancelled" | "expired" | null;
            /** @enum {string|null} */
            claim_path?: "external_wallet" | "wait" | null;
            on_chain_payment_id?: string | null;
            expires_at?: components["schemas"]["TimestampUtc"] | null;
        };
        /** @example pyr_1A2b3C4d5E6f7G8h9I0jK1 */
        PaymentRequestId: string;
        AccountHolderSelfBalanceEntry: {
            wallet_id: components["schemas"]["WalletId"] | null;
            wallet_address: string;
            chain_id: number;
            token_address: string;
            token_symbol: string | null;
            decimals: number | null;
            balance: string;
            last_updated_block: string;
        };
        AccountHolderSelfTransaction: {
            payment_id: components["schemas"]["PaymentId"];
            status: string;
            status_canonical: components["schemas"]["StatusCanonical"];
            /** @enum {string} */
            direction: "sent" | "received";
            gross_amount: components["schemas"]["Money"];
            net_amount: components["schemas"]["Money"];
            token_symbol: string | null;
            chain_ref: string;
            to_address: string;
            tx_ref: string | null;
            memo: string | null;
            failure_reason_code: string | null;
            created_at: components["schemas"]["TimestampUtc"];
            finalized_at: components["schemas"]["TimestampUtc"] | null;
        };
        CurrentPolicy: {
            /** @enum {string} */
            policy_type: "tos" | "privacy" | "marketing";
            version: string;
            /** Format: uri */
            url: string;
            required: boolean;
            marketing_consent_text: string | null;
        };
        Consent: {
            /** @enum {string} */
            policy_type: "tos" | "privacy" | "marketing";
            version: string;
            accepted_at: components["schemas"]["TimestampUtc"];
            source: string;
        };
        MissingConsent: {
            /** @enum {string} */
            policy_type: "tos" | "privacy" | "marketing";
            version: string;
            /** Format: uri */
            url: string;
        };
        ConsentAccept: {
            /** @enum {string} */
            policy_type: "tos" | "privacy" | "marketing";
            version: string;
            source?: string;
        };
        /** @example dex_1A2b3C4d5E6f7G8h9I0jK1 */
        DataExportId: string;
        /** @example msf_1A2b3C4d5E6f7G8h9I0jK1 */
        ManagedSafeId: string;
        /** @example vlt_1A2b3C4d5E6f7G8h9I0jK1 */
        TreasuryWalletId: string;
        AuthorityRoleAssignment: {
            /** @example MINTER_ROLE */
            role: string;
            customer_token_id: components["schemas"]["CustomerTokenId"];
            /** Format: date-time */
            granted_at: string;
        };
        ExplorableContract: {
            /** @enum {string} */
            kind: "token" | "access_registry" | "roles_modifier";
            /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
            address: string;
            /** @enum {string} */
            abi_name: "ERC20XGasless" | "AccessRegistry" | "Roles";
        };
        CapTableHolder: {
            holder_address: string;
            token_id: string | null;
            balance: string;
            fraction: string | null;
            last_movement_block: string;
        };
        CapTableInstance: {
            token_id: string;
            holder_address: string;
            balance: string;
        };
        /** @example trf_1A2b3C4d5E6f7G8h9I0jK1 */
        TreasuryTransferId: string;
        DistributionPayout: {
            holder_address: string;
            holder_balance_raw: string;
            amount_raw: string;
            /** @enum {string} */
            state: "pending" | "relayed" | "settled" | "failed";
            /** @enum {integer|null} */
            on_chain_tx_status: 0 | 1 | null;
        };
        SafeEip712TypedData: {
            types: {
                EIP712Domain?: {
                    name?: string;
                    type?: string;
                }[];
                SafeTx?: {
                    name?: string;
                    type?: string;
                }[];
            };
            /** @enum {string} */
            primaryType: "SafeTx";
            domain: {
                chainId: number;
                verifyingContract: string;
            };
            message: {
                to: string;
                value: string;
                data: string;
                /** @enum {integer} */
                operation: 0 | 1;
                safeTxGas: string;
                baseGas: string;
                gasPrice: string;
                gasToken: string;
                refundReceiver: string;
                nonce: string;
            };
        };
        /** @enum {string} */
        TokenizationOperationStatus: "pending_sign" | "submission_pending" | "relayed" | "confirmed" | "reverted" | "failed";
        ModuleTxEip712TypedData: {
            types: {
                EIP712Domain?: {
                    name?: string;
                    type?: string;
                }[];
                ModuleTx?: {
                    name?: string;
                    type?: string;
                }[];
            };
            /** @enum {string} */
            primaryType: "ModuleTx";
            domain: {
                chainId: number;
                verifyingContract: string;
            };
            message: {
                data: string;
                salt: string;
            };
        };
        TokenizationOperationSignature: {
            signer: string;
            /** Format: date-time */
            signed_at: string;
        };
        ForwardRequestEip712TypedData: {
            types: {
                EIP712Domain?: {
                    name?: string;
                    type?: string;
                }[];
                ForwardRequest?: {
                    name?: string;
                    type?: string;
                }[];
            };
            /** @enum {string} */
            primaryType: "ForwardRequest";
            domain: {
                name: string;
                version: string;
                chainId: number;
                verifyingContract: string;
            };
            message: {
                from: string;
                to: string;
                value: string;
                gas: string;
                nonce: string;
                deadline: string;
                data: string;
            };
        };
        ForwardRequestBody: {
            from: string;
            to: string;
            value: string;
            gas: string;
            deadline: string;
            data: string;
        };
        /** @enum {string} */
        FeeScheduleTxType: "p2p_send" | "external_send" | "escrow_claim" | "ecommerce_payment";
        /** @example fsc_1A2b3C4d5E6f7G8h9I0jK1 */
        FeeScheduleId: string;
        MemberAuthOperationAttemptToken: string;
        MemberAuthSummary: {
            account_holder_id: components["schemas"]["AccountHolderId"];
            provider_subject: string;
        };
        /** @enum {string} */
        MemberActionResourceType: "payment" | "escrow" | "approval_request";
        /** @enum {string} */
        MemberActionName: "sign" | "create" | "cancel" | "attest";
        MemberActionHostedAuthorizationStart: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            authorization_method: "MemberActionHostedAuthorizationStart";
            /** Format: uri */
            authorization_url: string;
            expires_at: components["schemas"]["TimestampUtc"];
        };
        MemberActionExternalAuthorizationStart: {
            /**
             * @description discriminator enum property added by openapi-typescript
             * @enum {string}
             */
            authorization_method: "MemberActionExternalAuthorizationStart";
            action_token: string;
            nonce: string;
            /** Format: uri */
            issuer: string;
            audience: string;
            max_auth_age_seconds: number;
            required_acr_values: string[];
            required_amr_values: string[];
            expires_at: components["schemas"]["TimestampUtc"];
        };
        /** @enum {string} */
        AccountCenterIntent: "security" | "sessions" | "wallet_readiness";
        MemberActionReadiness: {
            /** @enum {string} */
            authorization_method: "hosted_passkey" | "external_oidc";
            /** @enum {string} */
            setup_status: "passkey_required" | "recovery_acknowledgement_required" | "recovery_required" | "ready" | "externally_managed";
            action_authorization_enabled: boolean;
            /** @enum {boolean} */
            requires_fresh_proof: true;
            /** @enum {string} */
            provider_status: "not_checked";
        };
        /** @example key_1A2b3C4d5E6f7G8h9I0jK1 */
        ApiKeyId: string;
        /** @enum {string} */
        MemberAuthEnrollmentMode: "invite_only" | "open";
    };
    responses: {
        Unauthorized: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        Forbidden: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        BadRequest: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        UnprocessableEntity: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        Conflict: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        NotFound: {
            headers: {
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        ServiceUnavailable: {
            headers: {
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
        TooManyRequests: {
            headers: {
                "Retry-After"?: number;
                [name: string]: unknown;
            };
            content: {
                "application/json": components["schemas"]["ErrorResponse"];
            };
        };
    };
    parameters: {
        idempotencyKey: string;
        pathId: string;
        cursor: string | null;
        limit: number;
        webhookEndpointPathId: components["schemas"]["WebhookEndpointId"];
        webhookDeliveryPathId: components["schemas"]["WebhookDeliveryId"];
        integrationGatewayPathId: components["schemas"]["IntegrationGatewayId"];
        walletPathId: components["schemas"]["WalletId"];
        contactPathId: components["schemas"]["ContactId"];
        xSandboxScenario: "success" | "scenario-a-pre-issuance-fail" | "scenario-b-awaiting-institution-credit" | "x-partner-outage";
        fundingRequestPathId: components["schemas"]["FundingRequestId"];
        offRampRequestPathId: components["schemas"]["OffRampRequestId"];
        fields: string[];
        xOptionalMemberSessionId: string;
        xOptionalXkovaPublishableKey: string;
        paymentPathId: components["schemas"]["PaymentId"];
        escrowPathId: components["schemas"]["EscrowId"];
        paymentRequestPathId: components["schemas"]["PaymentRequestId"];
        xMemberSessionId: string;
        xXkovaPublishableKey: string;
        dataExportPathId: components["schemas"]["DataExportId"];
        accountHolderPathId: components["schemas"]["AccountHolderId"];
        customerTokenPathId: components["schemas"]["CustomerTokenId"];
        feeSchedulePathId: components["schemas"]["FeeScheduleId"];
        memberAuthApplicationId: string;
        schemaRebindPathId: components["schemas"]["SchemaRebindId"];
    };
    requestBodies: never;
    headers: never;
    pathItems: never;
}
export type $defs = Record<string, never>;
export interface operations {
    getBranding: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantBranding"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    upsertBranding: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateBranding"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantBranding"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    brandingLogoUploadUrl: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LogoUploadUrlRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LogoUploadUrlResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    confirmBrandingLogo: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["LogoConfirmRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantBranding"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    deleteBrandingLogo: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantBranding"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    listEmailDomains: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EmailDomainList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    addEmailDomain: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AddEmailDomainRequest"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EmailDomain"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    verifyEmailDomain: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EmailDomain"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    removeEmailDomain: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getPublicBranding: {
        parameters: {
            query?: {
                claim_token?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PublicBranding"];
                };
            };
        };
    };
    getTenant: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantSelf"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getTenantPolicies: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TenantPolicies"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getOnboardingStatus: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OnboardingStatus"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    completeOnboardingSetup: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OnboardingSetupRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OnboardingStatus"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
        };
    };
    listWorkspaces: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WorkspaceList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getWorkspace: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Workspace"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    updateWorkspace: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WorkspaceUpdate"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Workspace"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    listWorkspaceTokens: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WorkspaceTokenList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listWebhookEndpoints: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEndpointList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createWebhookEndpoint: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WebhookEndpointCreate"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEndpointCreated"];
                };
            };
            400: components["responses"]["BadRequest"];
        };
    };
    getWebhookEndpoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEndpoint"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    deleteWebhookEndpoint: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    updateWebhookEndpoint: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["WebhookEndpointUpdate"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEndpoint"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    rotateWebhookEndpointSecret: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    /** @default 86400 */
                    overlap_sec?: number;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEndpointCreated"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    testWebhookEndpoint: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["webhookEndpointPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookTestResult"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
        };
    };
    listWebhookDeliveries: {
        parameters: {
            query?: {
                endpoint_id?: components["schemas"]["WebhookEndpointId"];
                status?: "pending" | "delivered" | "failed" | "dlq";
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookDeliveryList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getWebhookDelivery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookDeliveryPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookDelivery"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    replayWebhookDelivery: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["webhookDeliveryPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookDelivery"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    bulkReplayWebhookDeliveries: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BulkReplayWebhookDeliveries"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookBulkReplayResult"];
                };
            };
            400: components["responses"]["BadRequest"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listWebhookEventTypes: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WebhookEventTypeList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    listIntegrationGateways: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGatewayList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    registerIntegrationGateway: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterGatewayWrite"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            400: components["responses"]["BadRequest"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getIntegrationGateway: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    updateIntegrationGateway: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["UpdateGatewayRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listIntegrationGatewayEvents: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GatewayEventList"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    pinIntegrationGatewayCert: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PinCertWrite"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            400: components["responses"]["BadRequest"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    setIntegrationGatewayStatus: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SetGatewayStatusWrite"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            400: components["responses"]["BadRequest"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    recordIntegrationGatewayConformance: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["integrationGatewayPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GatewayConformanceWrite"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["IntegrationGateway"];
                };
            };
            400: components["responses"]["BadRequest"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getWallet: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Wallet"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listWalletHistory: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletTransactionList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listWalletLedger: {
        parameters: {
            query?: {
                token?: string;
                chain_id?: number;
                category?: "transfer_in" | "transfer_out" | "fee_earned" | "fee_withdrawn" | "fee_withdrawn_destination" | "external_in" | "external_out";
                direction?: "debit" | "credit";
                limit?: components["parameters"]["limit"];
                cursor?: components["parameters"]["cursor"];
            };
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LedgerList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getWalletBalance: {
        parameters: {
            query: {
                token: string;
                chain_id: number;
            };
            header?: never;
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletBalanceResult"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listContacts: {
        parameters: {
            query: {
                account_holder_id: components["schemas"]["AccountHolderId"];
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ContactList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createContact: {
        parameters: {
            query: {
                account_holder_id: components["schemas"]["AccountHolderId"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactWrite"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    searchContacts: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    account_holder_id: components["schemas"]["AccountHolderId"];
                    /** Format: email */
                    email?: string | null;
                    phone?: string | null;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ContactList"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getContact: {
        parameters: {
            query: {
                account_holder_id: components["schemas"]["AccountHolderId"];
            };
            header?: never;
            path: {
                id: components["parameters"]["contactPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    deleteContact: {
        parameters: {
            query: {
                account_holder_id: components["schemas"]["AccountHolderId"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["contactPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    updateContact: {
        parameters: {
            query: {
                account_holder_id: components["schemas"]["AccountHolderId"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["contactPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ContactWrite"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Contact"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listFundingRequests: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                state?: string;
                account_holder_id?: components["schemas"]["AccountHolderId"];
                ramp_profile?: "mock" | "sandbox" | "coinbase";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["FundingRequest"][];
                        next_cursor: string | null;
                        has_more: boolean;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createFundingRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-Sandbox-Scenario"?: components["parameters"]["xSandboxScenario"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FundingRequestCreate"];
            };
        };
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FundingRequest"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
            503: components["responses"]["ServiceUnavailable"];
        };
    };
    getFundingRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["fundingRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FundingRequest"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listOffRampRequests: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                state?: string;
                account_holder_id?: components["schemas"]["AccountHolderId"];
                ramp_profile?: "mock" | "sandbox" | "coinbase";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["OffRampRequest"][];
                        next_cursor: string | null;
                        has_more: boolean;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createOffRampRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-Sandbox-Scenario"?: components["parameters"]["xSandboxScenario"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["OffRampRequestCreate"];
            };
        };
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OffRampRequest"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getOffRampRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["offRampRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["OffRampRequest"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getOffRampBurnAddress: {
        parameters: {
            query: {
                chain_ref: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        burn_address: string;
                        /** @enum {string} */
                        stablecoin: "USDC" | "dUSDC";
                        chain: {
                            /** @example evm */
                            kind: string;
                            /** @example 43113 */
                            chain_id: number;
                        };
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            503: components["responses"]["ServiceUnavailable"];
        };
    };
    quotePayment: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PaymentQuoteRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentQuote"];
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    simulatePayment: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PaymentQuoteRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentSimulation"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listPayments: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                ids?: string[];
                fields?: components["parameters"]["fields"];
                sort?: "created_at" | "amount";
                order?: "asc" | "desc";
                status?: string;
                status_canonical?: components["schemas"]["StatusCanonical"];
                direction?: "in" | "out" | "internal";
                counterparty?: string;
                amount_min?: components["schemas"]["Money"];
                amount_max?: components["schemas"]["Money"];
                date_from?: components["schemas"]["TimestampUtc"];
                date_to?: components["schemas"]["TimestampUtc"];
                category?: string;
                memo?: string;
                channel?: string;
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createPayment: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-Member-Session-Id"?: components["parameters"]["xOptionalMemberSessionId"];
                "X-XKOVA-Publishable-Key"?: components["parameters"]["xOptionalXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PaymentCreate"];
            };
        };
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Payment"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: components["responses"]["Conflict"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            429: components["responses"]["TooManyRequests"];
        };
    };
    getPayment: {
        parameters: {
            query?: {
                fields?: components["parameters"]["fields"];
            };
            header?: never;
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Payment"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    cancelPayment: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Payment"];
                };
            };
            400: components["responses"]["BadRequest"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listPaymentEvents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentEventList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listEscrows: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                fields?: components["parameters"]["fields"];
                ids?: string[];
                state?: "pending" | "claimed" | "cancelled" | "expired";
                recipient_ref?: string;
                claim_path?: "external_wallet" | "wait";
                date_from?: components["schemas"]["TimestampUtc"];
                date_to?: components["schemas"]["TimestampUtc"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EscrowList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createEscrow: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EscrowCreate"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EscrowCreateResponse"];
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getEscrow: {
        parameters: {
            query?: {
                fields?: components["parameters"]["fields"];
            };
            header?: never;
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Escrow"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    listEscrowEvents: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EscrowEventList"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    initEscrowCancel: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["escrowPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EscrowCancelInit"];
                };
            };
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listTransactions: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                kind?: "direct" | "escrow";
                status_canonical?: components["schemas"]["StatusCanonical"];
                date_from?: components["schemas"]["TimestampUtc"];
                date_to?: components["schemas"]["TimestampUtc"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TransactionList"];
                };
            };
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listPaymentRequests: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                state?: "pending" | "approved" | "declined" | "expired" | "cancelled";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentRequestList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    createPaymentRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PaymentRequestCreate"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentRequest"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getPaymentRequest: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentRequest"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    cancelPaymentRequestByPost: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentRequest"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    approvePaymentRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-Sender-Wallet-Id": components["schemas"]["WalletId"];
                "X-Account-Holder-Id": components["schemas"]["AccountHolderId"];
            };
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Payment"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    declinePaymentRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": {
                    reason?: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PaymentRequest"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    remindPaymentRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["paymentRequestPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    generateReceiveQr: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["ReceiveQrRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ReceiveQr"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listAccountHolders: {
        parameters: {
            query?: {
                query?: string;
                fields?: components["parameters"]["fields"];
                ids?: string[];
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createAccountHolder: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountHolderCreate"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolder"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listAccountHolderSelfWallets: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Wallet"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getAccountHolderSelfProductEnrollment: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                product: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberProductEnrollment"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    acceptAccountHolderSelfProductEnrollment: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                product: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    terms_version: string;
                    /** @default false */
                    require_passkey?: boolean;
                    sandbox_credit?: {
                        /** Format: uuid */
                        token_deployment_id: string;
                        amount: string;
                    };
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberProductEnrollment"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    getAccountHolderSelfWalletReadiness: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "not_registered" | "provisioning" | "ready";
                        wallets: components["schemas"]["Wallet"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    ensureAccountHolderSelfWalletProvisioning: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            202: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** @enum {string} */
                        status: "pending" | "processing" | "reconciling" | "retry" | "ready" | "paused" | "manual_review" | "cancelled";
                    };
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getAccountHolderSelfSandboxBankingContext: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        account_holder_id: components["schemas"]["AccountHolderId"];
                        savings_bank_account_id: string;
                        checking_bank_account_id: string;
                        pool_bank_account_id: string;
                        settlement_bank_account_id: string;
                        destination_account: components["schemas"]["CuPayoutAccountRef"];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getAccountHolderSelfBankBalance: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderSelfBankBalance"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getAccountHolderSelfCheckingBalance: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderSelfBankBalance"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    createAccountHolderSelfBankTransfer: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    direction: "savings_to_checking" | "checking_to_savings";
                    /** @example 100.00 */
                    amount: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        transfer_ref: string;
                        /** @enum {string} */
                        status: "pending" | "posted" | "reversed" | "rejected";
                        /** Format: date-time */
                        as_of: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getAccountHolderSelfBalance: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderSelfBalance"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getMemberPaymentRecovery: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberPaymentRecovery"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    cancelMemberPayment: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                id: components["parameters"]["paymentPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberPaymentRecovery"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listAccountHolderSelfTransactions: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderSelfTransactionList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    listAccountHolderSelfBankTransactions: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            transfer_ref: string;
                            amount: string;
                            currency: string;
                            /** @enum {string} */
                            status: "pending" | "posted" | "reversed" | "rejected";
                            /** @enum {string} */
                            from_account: "savings" | "checking" | "other";
                            /** @enum {string} */
                            to_account: "savings" | "checking" | "other";
                            memo?: string | null;
                            /** Format: date-time */
                            occurred_at: string;
                        }[];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getAccountHolderSelfVerification: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        required: boolean;
                        status: string;
                        verified_via: string | null;
                        /** Format: date-time */
                        verified_at: string | null;
                        /** Format: date-time */
                        verification_expires_at: string | null;
                        required_kinds: ("kyc" | "kyb")[];
                        sessions: {
                            /** @enum {string} */
                            kind: "kyc" | "kyb";
                            status: string;
                            vendor: string | null;
                            /** Format: uri */
                            vendor_detail_url: string | null;
                            /** Format: date-time */
                            initiated_at: string | null;
                            /** Format: date-time */
                            completed_at: string | null;
                            /** Format: date-time */
                            expires_at: string | null;
                        }[];
                        /** Format: uri */
                        verification_url: string | null;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    getAccountHolderConsentState: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderConsentState"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    acceptAccountHolderConsents: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ConsentAcceptRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderConsentState"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    requestAccountHolderDataExport: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DataExport"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getAccountHolderDataExport: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path: {
                id: components["parameters"]["dataExportPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DataExport"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getAccountHolder: {
        parameters: {
            query?: {
                fields?: components["parameters"]["fields"];
            };
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolder"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    updateAccountHolder: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    state?: "active" | "held" | "closed" | "closed_uncooperative" | "provisioning_failed";
                    /** @enum {string} */
                    tier?: "tier_1" | "tier_2";
                    state_reason?: string;
                    auto_save_contacts?: boolean;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolder"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listAccountHolderHistory: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["WalletTransactionList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    presignAccountHolderAvatarUpload: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountHolderAvatarUploadUrl"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderAvatarUploadUrlResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    confirmAccountHolderAvatar: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountHolderAvatarConfirm"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolder"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getAccountHolderAvatarUrl: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolderAvatarUrl"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    deleteAccountHolderAvatar: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["accountHolderPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountHolder"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listTokenAuthorities: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenAuthorityList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    registerTokenAuthority: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RegisterAuthorityRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenAuthority"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    createTokenControlSafe: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateControlSafeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenAuthority"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getTokenAuthority: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenAuthorityDetail"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    issueTokenAuthorityProofChallenge: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AuthorityProofChallengeResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    submitTokenAuthorityProof: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["TokenAuthorityId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitAuthorityProofRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenAuthority"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listCustomerTokens: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerTokenList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getCustomerToken: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CustomerToken"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listTokenizationContracts: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ExplorableContractsResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    readTokenizationContract: {
        parameters: {
            query: {
                contract: "token" | "access_registry" | "roles_modifier";
                /** @example balanceOf */
                function: string;
                /** @example ["0x91De3939ffe81F121Dc192ef1419d353100822bB"] */
                args?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ContractReadResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    verifyTokenProvenance: {
        parameters: {
            query?: {
                /** @example 7 */
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ProvenanceVerifyResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenLogSth: {
        parameters: {
            query?: {
                on_chain_token_id?: string;
                tree_size?: number;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LogSthResponse"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenLogInclusionProof: {
        parameters: {
            query: {
                version_seq: number;
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LogInclusionResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getRwaTokenLogConsistencyProof: {
        parameters: {
            query: {
                from: number;
                to: number;
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["LogConsistencyResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    registerRwaWitness: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    witnessAddress: string;
                    label: string;
                    onChainTokenId?: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: uuid */
                        id: string;
                        witness_address: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    submitRwaWitnessCoSignature: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    treeSize: number;
                    signature: string;
                    onChainTokenId?: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        witness_address: string;
                        /** Format: uuid */
                        signed_tree_head_id: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    presignRwaDocumentUpload: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    fieldPath: string;
                    contentType: string;
                    contentLength: number;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentUploadUrlResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    confirmRwaDocument: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    objectKey: string;
                    fieldPath: string;
                    /** @enum {string} */
                    visibility: "public" | "gated";
                    contentType: string;
                    expectedContentHash: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getRwaDocument: {
        parameters: {
            query?: {
                grantee?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                docId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DocumentAccessResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    grantRwaDocumentEntitlement: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    grantee: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: uuid */
                        id: string;
                        grantee: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    revokeRwaDocumentEntitlement: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                grantee: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        revoked: boolean;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenMetadata: {
        parameters: {
            query?: {
                version?: number;
                "as-of"?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaTokenMetadata"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenInstanceMetadata: {
        parameters: {
            query?: {
                version?: number;
                "as-of"?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                tokenId: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaTokenMetadata"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenPlaceholder: {
        parameters: {
            query?: {
                token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "image/svg+xml": string;
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getRwaContractMetadata: {
        parameters: {
            query?: {
                version?: number;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaContractMetadata"];
                };
            };
            404: components["responses"]["NotFound"];
        };
    };
    getRwaTokenCapTable: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CapTableSummaryResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listRwaTokenHolders: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CapTableHoldersResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listRwaTokenInstances: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CapTableInstancesResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    createRwaTokenDistribution: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["CreateDistributionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaDistributionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getRwaTokenDistribution: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                distId: components["schemas"]["RwaDistributionId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaDistributionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    executeRwaTokenDistribution: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                distId: components["schemas"]["RwaDistributionId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["ExecuteDistributionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaDistributionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    deployCustomerErc20: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeployErc20Request"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeployErc20Response"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    deployCustomerErc721: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeployErc721Request"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeployErc20Response"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    deployCustomerErc1155: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["DeployErc1155Request"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeployErc20Response"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    mintCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MintTokenRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    burnCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["BurnTokenRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    recoverCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RecoverTokenRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    grantCustomerTokenRole: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoleAssignmentRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    revokeCustomerTokenRole: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RoleAssignmentRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    enableAccessRegistryCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["EnableAccessRegistryRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["EnableAccessRegistryResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    disableAccessRegistryCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["DisableAccessRegistryRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    accessListAddCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessListMutationRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    accessListRemoveCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccessListMutationRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getCustomerTokenTreasuryStatus: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TreasuryEligibilityResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    enableCustomerTokenForTreasury: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["TreasuryEnableRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TreasuryEligibilityResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    disableCustomerTokenForTreasury: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TreasuryEligibilityResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    pauseCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PauseTokenRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    unpauseCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["PauseTokenRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    rawSafeTxCustomerToken: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RawSafeTxRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    setCustomerTokenMintPolicy: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SetMintPolicyRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    revokeCustomerTokenMintPolicy: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["RevokeMintPolicyRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MintTokenResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    buildCustomerTokenPolicyMint: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["PolicyMintRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["PolicyMintBuildResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    submitCustomerTokenModuleSignature: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitModuleSignatureRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperation"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    buildCustomerTokenGaslessTransferRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GaslessTransferRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GaslessTransferRequestBuildResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    relayCustomerTokenGaslessTransfer: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GaslessRelayRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperation"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    deprecateCustomerToken: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeprecateTokenResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    resumeCustomerTokenDeploy: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["DeployErc20Response"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listTokenizationOperations: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperationList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getTokenizationOperation: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperation"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    submitTokenizationOperationSignature: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                opId: components["schemas"]["TokenizationOperationId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["SubmitMintSignatureRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperation"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listFeeSchedules: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
                status?: "draft" | "committed" | "superseded";
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeScheduleList"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    proposeFeeSchedule: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["FeeScheduleProposal"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeSchedule"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getFeeSchedule: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["feeSchedulePathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["FeeSchedule"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    getPlatformFee: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        rule: components["schemas"]["FeeRule"] | null;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listAccountHolderWallets: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["schemas"]["AccountHolderId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Wallet"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    decommissionWallet: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["walletPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["Wallet"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listAvailableChains: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["Chain"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    beginMemberAuthHostedAuthorization: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthHostedAuthorizationStartRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthHostedAuthorizationStart"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    completeMemberAuthHostedAuthorization: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthHostedAuthorizationExchange"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthSessionMaterial"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    beginMemberAction: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberActionStartRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberActionAuthorizationStart"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
            503: components["responses"]["ServiceUnavailable"];
        };
    };
    completeExternalMemberAction: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberActionExternalCompletionRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberActionCompletion"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    beginAccountCenterHandoff: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountCenterHandoffStartRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountCenterHandoffStart"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    completeAccountCenterHandoff: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["AccountCenterHandoffExchange"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["AccountCenterHandoffCompletion"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    memberAuthProofChallenge: {
        parameters: {
            query?: never;
            header: {
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthProofChallengeRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthProofChallenge"];
                };
            };
            401: components["responses"]["Unauthorized"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    memberAuthProofExchange: {
        parameters: {
            query?: never;
            header: {
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthProofExchange"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthSessionMaterial"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            429: components["responses"]["TooManyRequests"];
        };
    };
    memberAuthRefresh: {
        parameters: {
            query?: never;
            header: {
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthRefresh"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthSessionMaterial"];
                };
            };
            401: components["responses"]["Unauthorized"];
        };
    };
    memberAuthSignOut: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: {
            content: {
                "application/json": components["schemas"]["MemberAuthSignOut"];
            };
        };
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Unauthorized"];
        };
    };
    memberAuthSession: {
        parameters: {
            query?: never;
            header: {
                "X-Member-Session-Id": components["parameters"]["xMemberSessionId"];
                "X-XKOVA-Publishable-Key": components["parameters"]["xXkovaPublishableKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthSessionInfo"];
                };
            };
            401: components["responses"]["Unauthorized"];
        };
    };
    listMemberAuthApplications: {
        parameters: {
            query?: {
                cursor?: components["parameters"]["cursor"];
                limit?: components["parameters"]["limit"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MemberAuthApplicationSummary"][];
                        next_cursor: string | null;
                        has_more: boolean;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
        };
    };
    createMemberAuthHostedApplication: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthHostedApplicationCreate"];
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthApplicationSummary"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    deleteMemberAuthApplication: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
        };
    };
    updateMemberAuthApplication: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthApplicationUpdate"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthApplicationSummary"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    configureMemberAuthOidcApplication: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["MemberAuthOidcApplicationUpsert"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthApplication"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    listMemberAuthRedirectUrls: {
        parameters: {
            query: {
                application_id: components["parameters"]["memberAuthApplicationId"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MemberAuthRedirectUrlEntry"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createMemberAuthRedirectUrl: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    application_id: string;
                    /** @enum {string} */
                    purpose: "email_confirm" | "password_reset" | "magic_link" | "authorization_result";
                    /** Format: uri */
                    url: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthRedirectUrlEntry"];
                };
            };
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    deleteMemberAuthRedirectUrl: {
        parameters: {
            query: {
                application_id: components["parameters"]["memberAuthApplicationId"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["NotFound"];
        };
    };
    listMemberAuthAllowedOrigins: {
        parameters: {
            query: {
                application_id: components["parameters"]["memberAuthApplicationId"];
            };
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["MemberAuthAllowedOriginEntry"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    createMemberAuthAllowedOrigin: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    application_id: string;
                    origin: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["MemberAuthAllowedOriginEntry"];
                };
            };
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    deleteMemberAuthAllowedOrigin: {
        parameters: {
            query: {
                application_id: components["parameters"]["memberAuthApplicationId"];
            };
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["pathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            204: {
                headers: {
                    [name: string]: unknown;
                };
                content?: never;
            };
            404: components["responses"]["NotFound"];
        };
    };
    listRwaAssetSchemas: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["RwaAssetSchemaSummary"][];
                    };
                };
            };
        };
    };
    listRwaAssetSchemaTemplates: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: components["schemas"]["RwaAssetSchemaTemplate"][];
                    };
                };
            };
        };
    };
    compileRwaAssetSchemaPreview: {
        parameters: {
            query?: never;
            header?: never;
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    palette: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaCompilePreviewResponse"];
                };
            };
        };
    };
    saveRwaAssetSchemaDraft: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    asset_schema_id?: string;
                    schema_key: string;
                    display_name: string;
                    palette: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAssetSchemaRef"];
                };
            };
        };
    };
    uploadPublishRwaAssetSchema: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    schema_key: string;
                    display_name: string;
                    raw_schema: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAssetSchemaRef"];
                };
            };
        };
    };
    forkRwaAssetSchema: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    source_schema_key: string;
                    new_schema_key?: string;
                    new_display_name?: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAssetSchemaRef"] & {
                        schema_key: string;
                    };
                };
            };
        };
    };
    getRwaAssetSchema: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAssetSchemaDetail"];
                };
            };
        };
    };
    publishRwaAssetSchema: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAssetSchemaRef"];
                };
            };
        };
    };
    proposeRwaSchemaRebind: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path?: never;
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    asset_schema_id: string;
                    from_version: number;
                    to_version: number;
                    token_set: components["schemas"]["CustomerTokenId"][];
                    transform: {
                        [key: string]: unknown;
                    };
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        ceremony_id: components["schemas"]["SchemaRebindId"];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getRwaSchemaRebind: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        id: components["schemas"]["SchemaRebindId"];
                        /** @enum {string} */
                        status: "proposed" | "dry_run_passed" | "dry_run_failed" | "attested" | "committed" | "failed";
                        /** Format: uuid */
                        asset_schema_id: string;
                        from_version: number;
                        to_version: number;
                        token_set: components["schemas"]["CustomerTokenId"][];
                        transform_hash: string;
                        dry_run_result_hash: string | null;
                        signer_address: string | null;
                        /** Format: date-time */
                        created_at: string;
                        /** Format: date-time */
                        committed_at: string | null;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    dryRunRwaSchemaRebind: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        ok: boolean;
                        results: {
                            customer_token_id: components["schemas"]["CustomerTokenId"];
                            ok: boolean;
                            reason?: string;
                        }[];
                        dry_run_result_hash: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    attestRwaSchemaRebind: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        signature: string;
                        signer_address: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    commitRwaSchemaRebind: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["schemaRebindPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        /** Format: date-time */
                        committed_at: string;
                        affected_token_count: number;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    listRwaAttesters: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAttesterView"][];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    registerRwaAttester: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    display_name: string;
                    attester_address: string;
                    /** @enum {string} */
                    role_label: "auditor" | "appraiser" | "custodian" | "escrow_agent" | "oracle" | "legal_counsel" | "other";
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAttesterView"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    revokeRwaAttester: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                attesterId: components["schemas"]["RwaAttesterId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaAttesterView"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    submitRwaAttestedEntry: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                fieldPath: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    attester_id: components["schemas"]["RwaAttesterId"];
                    signature: string;
                    payload: {
                        [key: string]: unknown;
                    };
                    on_chain_token_id?: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        committed: boolean;
                        deduped: boolean;
                        attester_id: components["schemas"]["RwaAttesterId"];
                        attester_address: string;
                        attested_digest: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    describeRwaTokenFields: {
        parameters: {
            query?: {
                on_chain_token_id?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        fields: components["schemas"]["RwaFieldDescriptor"][];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    commitRwaTokenField: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                fieldPath: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    value: unknown;
                    on_chain_token_id?: string;
                    idempotency_key: string;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        committed: boolean;
                        deduped: boolean;
                        field_path: string;
                        /** @enum {string} */
                        storage_backend: "inline" | "frozen" | "versioned" | "append-log";
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getRwaSchemaBinding: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaSchemaBinding"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    bindRwaSchema: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: uuid */
                    asset_schema_id: string;
                    version: number;
                };
            };
        };
        responses: {
            201: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["RwaSchemaBinding"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    getRwaHolderEligibility: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                holderRef: string;
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        holder_ref: string;
                        /** @enum {string} */
                        accreditation: "none" | "self_attested" | "verified" | "expired";
                        jurisdiction: string | null;
                        /** Format: date-time */
                        lockup_until: string | null;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    setRwaHolderLockup: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                holderRef: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** Format: date-time */
                    lockup_until: string;
                    reason: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        holder_ref: string;
                        customer_token_id: components["schemas"]["CustomerTokenId"];
                        /** Format: date-time */
                        lockup_until: string;
                        reason: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    setRwaHolderEligibility: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                holderRef: string;
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    accreditation_status: "none" | "self_attested" | "verified" | "expired";
                    /** Format: date-time */
                    accreditation_expires_at?: string;
                    jurisdiction: string;
                    /** @enum {string} */
                    source: "kyc_provider" | "operator_attested" | "integrator_supplied";
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        holder_ref: string;
                        /** @enum {string} */
                        accreditation_status: "none" | "self_attested" | "verified" | "expired";
                        /** Format: date-time */
                        accreditation_expires_at: string | null;
                        jurisdiction: string;
                        /** @enum {string} */
                        source: "kyc_provider" | "operator_attested" | "integrator_supplied";
                        /** Format: date-time */
                        updated_at: string;
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    createRwaCorporateAction: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @enum {string} */
                    kind: "redemption" | "split" | "consolidation" | "additional_issuance" | "capital_call" | "mandatory_conversion";
                    payout_token_deployment_id?: string;
                    payout_account_holder_id?: string;
                    payout_from_wallet_id?: string;
                    price_per_unit_raw?: string;
                    ratio_numerator?: string;
                    ratio_denominator?: string;
                    recipients?: {
                        to: string;
                        token_id?: string;
                        amount?: string;
                    }[];
                    target_token_id?: string;
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CorporateActionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    advanceRwaCorporateAction: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
                caId: components["schemas"]["CorporateActionId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CorporateActionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
            409: components["responses"]["Conflict"];
            422: components["responses"]["UnprocessableEntity"];
        };
    };
    getRwaCorporateAction: {
        parameters: {
            query?: never;
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
                caId: components["schemas"]["CorporateActionId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["CorporateActionResponse"];
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    listRwaTokenRelationships: {
        parameters: {
            query?: {
                field_path?: string;
            };
            header?: never;
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody?: never;
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": {
                        data: {
                            field_path: string;
                            targets: {
                                /** @enum {string} */
                                rel_kind: "token" | "identity" | "external";
                                to_customer_token_id?: string;
                                to_identity_ref?: string;
                                to_external_ref?: {
                                    system: string;
                                    id: string;
                                    url?: string | null;
                                };
                                cardinality_seq: number;
                            }[];
                        }[];
                    };
                };
            };
            401: components["responses"]["Unauthorized"];
            403: components["responses"]["Forbidden"];
            404: components["responses"]["NotFound"];
        };
    };
    buildCustomerTokenNftTransferRequest: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": {
                    /** @example 0x91De3939ffe81F121Dc192ef1419d353100822bB */
                    from: string;
                    /** @example 0xa7DA7ceB2a3286Da8bea63c43dB1D19da9109b28 */
                    to: string;
                    /** @example 1 */
                    token_id: string;
                    /** @example 1 */
                    amount?: string;
                    idempotencyKey?: string;
                    /** @enum {string} */
                    sandbox_scenario?: "allow" | "review" | "block";
                };
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["GaslessTransferRequestBuildResponse"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
    relayCustomerTokenNftTransfer: {
        parameters: {
            query?: never;
            header: {
                "Idempotency-Key": components["parameters"]["idempotencyKey"];
            };
            path: {
                id: components["parameters"]["customerTokenPathId"];
            };
            cookie?: never;
        };
        requestBody: {
            content: {
                "application/json": components["schemas"]["GaslessRelayRequest"];
            };
        };
        responses: {
            200: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["TokenizationOperation"];
                };
            };
            400: components["responses"]["BadRequest"];
            401: components["responses"]["Unauthorized"];
            403: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            404: components["responses"]["NotFound"];
            409: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            422: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
            503: {
                headers: {
                    [name: string]: unknown;
                };
                content: {
                    "application/json": components["schemas"]["ErrorResponse"];
                };
            };
        };
    };
}
