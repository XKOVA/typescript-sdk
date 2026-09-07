import { Resource, type ReqBody, type Query } from './base';
import type { XKOVAMutationOptions } from '../client';

export class RwaResource extends Resource {
  listSchemas(query: Query<'listRwaAssetSchemas'> = {} as Query<'listRwaAssetSchemas'>) {
    return this.getJson<'listRwaAssetSchemas'>('/rwa/asset-schemas', query);
  }
  getSchema(id: string) {
    return this.getJson<'getRwaAssetSchema'>(`/rwa/asset-schemas/${this.enc(id)}`);
  }
  listSchemaTemplates() {
    return this.getJson<'listRwaAssetSchemaTemplates'>('/rwa/asset-schemas/templates');
  }
  compileSchemaPreview(body: ReqBody<'compileRwaAssetSchemaPreview'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'compileRwaAssetSchemaPreview'>('/rwa/asset-schemas/compile-preview', body, opts);
  }
  saveSchemaDraft(body: ReqBody<'saveRwaAssetSchemaDraft'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'saveRwaAssetSchemaDraft'>('/rwa/asset-schemas/draft', body, opts);
  }
  forkSchema(body: ReqBody<'forkRwaAssetSchema'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'forkRwaAssetSchema'>('/rwa/asset-schemas/fork', body, opts);
  }
  publishSchema(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'publishRwaAssetSchema'>(`/rwa/asset-schemas/${this.enc(id)}/publish`, undefined, opts);
  }
  uploadPublishSchema(body: ReqBody<'uploadPublishRwaAssetSchema'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'uploadPublishRwaAssetSchema'>('/rwa/asset-schemas/upload-publish', body, opts);
  }

  getSchemaBinding(tokenId: string) {
    return this.getJson<'getRwaSchemaBinding'>(`/rwa/tokens/${this.enc(tokenId)}/schema-binding`);
  }
  bindSchema(tokenId: string, body: ReqBody<'bindRwaSchema'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'bindRwaSchema'>(`/rwa/tokens/${this.enc(tokenId)}/schema-binding`, body, opts);
  }

  proposeSchemaRebind(body: ReqBody<'proposeRwaSchemaRebind'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'proposeRwaSchemaRebind'>('/rwa/schema-rebinds', body, opts);
  }
  getSchemaRebind(id: string) {
    return this.getJson<'getRwaSchemaRebind'>(`/rwa/schema-rebinds/${this.enc(id)}`);
  }
  dryRunSchemaRebind(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'dryRunRwaSchemaRebind'>(
      `/rwa/schema-rebinds/${this.enc(id)}/dry-run`,
      undefined,
      opts,
    );
  }
  attestSchemaRebind(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'attestRwaSchemaRebind'>(
      `/rwa/schema-rebinds/${this.enc(id)}/attest`,
      undefined,
      opts,
    );
  }
  commitSchemaRebind(id: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'commitRwaSchemaRebind'>(
      `/rwa/schema-rebinds/${this.enc(id)}/commit`,
      undefined,
      opts,
    );
  }

  describeFields(tokenId: string, query: Query<'describeRwaTokenFields'> = {} as Query<'describeRwaTokenFields'>) {
    return this.getJson<'describeRwaTokenFields'>(`/rwa/tokens/${this.enc(tokenId)}/fields`, query);
  }
  commitField(
    tokenId: string,
    fieldPath: string,
    body: ReqBody<'commitRwaTokenField'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'commitRwaTokenField'>(
      `/rwa/tokens/${this.enc(tokenId)}/fields/${this.enc(fieldPath)}`,
      body,
      opts,
    );
  }
  submitAttestedEntry(
    tokenId: string,
    fieldPath: string,
    body: ReqBody<'submitRwaAttestedEntry'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitRwaAttestedEntry'>(
      `/rwa/tokens/${this.enc(tokenId)}/fields/${this.enc(fieldPath)}/attested-entry`,
      body,
      opts,
    );
  }

  capTable(tokenId: string) {
    return this.getJson<'getRwaTokenCapTable'>(`/rwa/tokens/${this.enc(tokenId)}/cap-table`);
  }
  listHolders(tokenId: string, query: Query<'listRwaTokenHolders'> = {} as Query<'listRwaTokenHolders'>) {
    return this.getJson<'listRwaTokenHolders'>(`/rwa/tokens/${this.enc(tokenId)}/holders`, query);
  }
  listInstances(tokenId: string, query: Query<'listRwaTokenInstances'> = {} as Query<'listRwaTokenInstances'>) {
    return this.getJson<'listRwaTokenInstances'>(`/rwa/tokens/${this.enc(tokenId)}/instances`, query);
  }

  createDistribution(
    tokenId: string,
    body: ReqBody<'createRwaTokenDistribution'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createRwaTokenDistribution'>(
      `/rwa/tokens/${this.enc(tokenId)}/distributions`,
      body,
      opts,
    );
  }
  getDistribution(tokenId: string, distId: string) {
    return this.getJson<'getRwaTokenDistribution'>(
      `/rwa/tokens/${this.enc(tokenId)}/distributions/${this.enc(distId)}`,
    );
  }
  executeDistribution(
    tokenId: string,
    distId: string,
    body: ReqBody<'executeRwaTokenDistribution'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'executeRwaTokenDistribution'>(
      `/rwa/tokens/${this.enc(tokenId)}/distributions/${this.enc(distId)}/execute`,
      body,
      opts,
    );
  }

  createCorporateAction(
    tokenId: string,
    body: ReqBody<'createRwaCorporateAction'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'createRwaCorporateAction'>(
      `/rwa/tokens/${this.enc(tokenId)}/corporate-actions`,
      body,
      opts,
    );
  }
  getCorporateAction(tokenId: string, caId: string) {
    return this.getJson<'getRwaCorporateAction'>(
      `/rwa/tokens/${this.enc(tokenId)}/corporate-actions/${this.enc(caId)}`,
    );
  }
  advanceCorporateAction(tokenId: string, caId: string, opts?: XKOVAMutationOptions) {
    return this.postJson<'advanceRwaCorporateAction'>(
      `/rwa/tokens/${this.enc(tokenId)}/corporate-actions/${this.enc(caId)}/advance`,
      undefined,
      opts,
    );
  }

  getDocument(tokenId: string, docId: string, query: Query<'getRwaDocument'> = {}) {
    return this.getJson<'getRwaDocument'>(
      `/rwa/tokens/${this.enc(tokenId)}/documents/${this.enc(docId)}`,
      query,
    );
  }
  presignDocumentUpload(
    tokenId: string,
    body: ReqBody<'presignRwaDocumentUpload'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'presignRwaDocumentUpload'>(
      `/rwa/tokens/${this.enc(tokenId)}/documents/upload-url`,
      body,
      opts,
    );
  }
  confirmDocument(tokenId: string, body: ReqBody<'confirmRwaDocument'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'confirmRwaDocument'>(
      `/rwa/tokens/${this.enc(tokenId)}/documents/confirm`,
      body,
      opts,
    );
  }
  grantDocumentEntitlement(
    tokenId: string,
    body: ReqBody<'grantRwaDocumentEntitlement'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'grantRwaDocumentEntitlement'>(
      `/rwa/tokens/${this.enc(tokenId)}/document-entitlements`,
      body,
      opts,
    );
  }
  revokeDocumentEntitlement(tokenId: string, grantee: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'revokeRwaDocumentEntitlement'>(
      `/rwa/tokens/${this.enc(tokenId)}/document-entitlements/${this.enc(grantee)}`,
      opts,
    );
  }

  holderEligibility(tokenId: string, holderRef: string) {
    return this.getJson<'getRwaHolderEligibility'>(
      `/rwa/tokens/${this.enc(tokenId)}/eligibility/${this.enc(holderRef)}`,
    );
  }
  setHolderEligibility(
    holderRef: string,
    body: ReqBody<'setRwaHolderEligibility'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.putJson<'setRwaHolderEligibility'>(
      `/rwa/holders/${this.enc(holderRef)}/eligibility`,
      body,
      opts,
    );
  }
  setHolderLockup(
    tokenId: string,
    holderRef: string,
    body: ReqBody<'setRwaHolderLockup'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.putJson<'setRwaHolderLockup'>(
      `/rwa/tokens/${this.enc(tokenId)}/lockups/${this.enc(holderRef)}`,
      body,
      opts,
    );
  }

  listAttesters(tokenId: string) {
    return this.getJson<'listRwaAttesters'>(`/rwa/tokens/${this.enc(tokenId)}/attesters`);
  }
  registerAttester(tokenId: string, body: ReqBody<'registerRwaAttester'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'registerRwaAttester'>(`/rwa/tokens/${this.enc(tokenId)}/attesters`, body, opts);
  }
  revokeAttester(tokenId: string, attesterId: string, opts?: XKOVAMutationOptions) {
    return this.deleteJson<'revokeRwaAttester'>(
      `/rwa/tokens/${this.enc(tokenId)}/attesters/${this.enc(attesterId)}`,
      opts,
    );
  }

  verifyProvenance(tokenId: string, query: Query<'verifyTokenProvenance'> = {}) {
    return this.getJson<'verifyTokenProvenance'>(
      `/rwa/tokens/${this.enc(tokenId)}/provenance/verify`,
      query,
    );
  }
  logSth(tokenId: string, query: Query<'getRwaTokenLogSth'> = {}) {
    return this.getJson<'getRwaTokenLogSth'>(`/rwa/tokens/${this.enc(tokenId)}/log/sth`, query);
  }
  logInclusionProof(
    tokenId: string,
    query: Query<'getRwaTokenLogInclusionProof'>,
  ) {
    return this.getJson<'getRwaTokenLogInclusionProof'>(
      `/rwa/tokens/${this.enc(tokenId)}/log/proof/inclusion`,
      query as Record<string, string | number>,
    );
  }
  logConsistencyProof(
    tokenId: string,
    query: Query<'getRwaTokenLogConsistencyProof'>,
  ) {
    return this.getJson<'getRwaTokenLogConsistencyProof'>(
      `/rwa/tokens/${this.enc(tokenId)}/log/proof/consistency`,
      query as Record<string, string | number>,
    );
  }
  registerWitness(tokenId: string, body: ReqBody<'registerRwaWitness'>, opts?: XKOVAMutationOptions) {
    return this.postJson<'registerRwaWitness'>(`/rwa/tokens/${this.enc(tokenId)}/witnesses`, body, opts);
  }
  submitWitnessCoSignature(
    tokenId: string,
    body: ReqBody<'submitRwaWitnessCoSignature'>,
    opts?: XKOVAMutationOptions,
  ) {
    return this.postJson<'submitRwaWitnessCoSignature'>(
      `/rwa/tokens/${this.enc(tokenId)}/log/witness`,
      body,
      opts,
    );
  }

  listRelationships(tokenId: string, query: Query<'listRwaTokenRelationships'> = {} as Query<'listRwaTokenRelationships'>) {
    return this.getJson<'listRwaTokenRelationships'>(`/rwa/tokens/${this.enc(tokenId)}/relationships`, query);
  }
  metadata(tokenId: string, query: Query<'getRwaTokenMetadata'> = {}) {
    return this.getJson<'getRwaTokenMetadata'>(`/rwa/tokens/${this.enc(tokenId)}/metadata`, query);
  }
  instanceMetadata(
    tokenId: string,
    instanceTokenId: string,
    query: Query<'getRwaTokenInstanceMetadata'> = {},
  ) {
    return this.getJson<'getRwaTokenInstanceMetadata'>(
      `/rwa/tokens/${this.enc(tokenId)}/metadata/${this.enc(instanceTokenId)}`,
      query,
    );
  }
  placeholder(tokenId: string, query: Query<'getRwaTokenPlaceholder'> = {}) {
    return this.getText<'getRwaTokenPlaceholder'>(
      `/rwa/tokens/${this.enc(tokenId)}/placeholder`,
      query,
      {},
      'image/svg+xml',
    );
  }
  contractMetadata(contractId: string, query: Query<'getRwaContractMetadata'> = {}) {
    return this.getJson<'getRwaContractMetadata'>(
      `/rwa/contracts/${this.enc(contractId)}/contract-metadata`,
      query,
    );
  }
}
